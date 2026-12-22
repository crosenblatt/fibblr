import { v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  emptyBlanks,
  emptyBoard,
  passMove,
  playMove,
  startGame,
  swapMove,
  forfeitMove,
  type GameState,
  type LastMove,
} from "../src/lib/game";
import { placementValidator } from "./schema";
import { requireUserId } from "./authHelpers";

const MAX_ROOMS_PER_USER = 10;
const FINISHED_ROOM_TTL_MS = 60 * 60 * 1000;
const CLEANUP_BATCH_SIZE = 25;
const RECAP_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function asUserId(guestId: string): Id<"users"> {
  return guestId as Id<"users">;
}

function toState(room: Doc<"rooms">): GameState {
  return {
    board: room.board,
    blanks: room.blanks ?? emptyBlanks(),
    bag: room.bag,
    players: room.players,
    turnGuestId: room.turnGuestId,
    consecutivePasses: room.consecutivePasses,
    lastSwapGuestId: room.lastSwapGuestId ?? null,
    status: room.status,
    winnerGuestId: room.winnerGuestId,
    lastMove: room.lastMove,
  };
}

function fromState(state: GameState) {
  return {
    board: state.board,
    blanks: state.blanks,
    bag: state.bag,
    players: state.players,
    turnGuestId: state.turnGuestId,
    consecutivePasses: state.consecutivePasses,
    lastSwapGuestId: state.lastSwapGuestId,
    status: state.status,
    winnerGuestId: state.winnerGuestId,
    lastMove: state.lastMove,
  };
}

function redact(room: Doc<"rooms">, guestId: string) {
  const ownerId = room.ownerId ?? room.players[0]?.guestId;
  return {
    viewerId: guestId,
    code: room.code,
    createdAt: room.createdAt,
    isOwner: ownerId === guestId,
    status: room.status,
    board: room.board,
    blanks: room.blanks ?? emptyBlanks(),
    bagCount: room.bag.length,
    turnGuestId: room.turnGuestId,
    consecutivePasses: room.consecutivePasses,
    lastSwapGuestId: room.lastSwapGuestId ?? null,
    winnerGuestId: room.winnerGuestId,
    lastMove: room.lastMove,
    history: room.history ?? [],
    previousGame: room.previousGame ?? null,
    recapGameId: room.status === "finished" ? (room.gameId ?? null) : null,
    you: room.players.find((p) => p.guestId === guestId) ?? null,
    players: room.players.map((p) => ({
      guestId: p.guestId,
      name: p.name,
      score: p.score,
      rackCount: p.rack.length,
      rack: p.guestId === guestId ? p.rack : [],
      isYou: p.guestId === guestId,
    })),
  };
}

function appendHistory(room: Doc<"rooms">, move: LastMove | null) {
  if (!move) return room.history ?? [];
  const name = room.players.find((p) => p.guestId === move.guestId)?.name ?? "Player";
  return [...(room.history ?? []), { ...move, name, at: Date.now() }].slice(-80);
}

function trimName(name: string): string {
  const next = name.trim().slice(0, 24);
  if (!next) throw new Error("Enter a name.");
  return next;
}

async function deleteRoomAndScheduleCleanup(ctx: MutationCtx, room: Doc<"rooms">) {
  const members = await ctx.db
    .query("roomMembers")
    .withIndex("by_roomId_and_userId", (q) => q.eq("roomId", room._id))
    .take(MAX_ROOMS_PER_USER);
  for (const member of members) {
    await ctx.db.delete(member._id);
  }
  await ctx.db.delete(room._id);
  // A finished game's recap outlives its room; an unfinished one has no recap.
  if (room.status !== "finished" && room.gameId) {
    await ctx.scheduler.runAfter(0, internal.recaps.deleteGame, {
      gameId: room.gameId,
    });
  }
  await ctx.scheduler.runAfter(0, internal.rooms.deleteMessagesBatch, {
    code: room.code,
  });
}

function roomLastActivityAt(room: Doc<"rooms">): number {
  const historyAt = room.history?.at(-1)?.at ?? 0;
  const finishedAt = typeof room.finishedAt === "number" ? room.finishedAt : 0;
  return Math.max(
    room.lastActivityAt ?? 0,
    finishedAt,
    historyAt,
    room.createdAt,
  );
}

function previousGameFromRoom(room: Doc<"rooms">) {
  return {
    finishedAt: room.finishedAt ?? Date.now(),
    winnerGuestId: room.winnerGuestId,
    endedBy: room.lastMove?.kind ?? ("play" as const),
    players: room.players.map((player) => ({
      guestId: player.guestId,
      name: player.name,
      score: player.score,
    })),
  };
}

function gamePatch(room: Doc<"rooms">, state: GameState) {
  return {
    ...fromState(state),
    history: appendHistory(room, state.lastMove),
    lastActivityAt: Date.now(),
  };
}

async function recordMatchResults(
  ctx: MutationCtx,
  room: Doc<"rooms">,
  state: GameState,
  finishedAt: number,
) {
  if (state.players.length < 2) return;
  const endedBy = state.lastMove?.kind ?? "play";
  for (const player of state.players) {
    const opponent = state.players.find((p) => p.guestId !== player.guestId);
    if (!opponent) continue;
    const result =
      state.winnerGuestId === null
        ? ("draw" as const)
        : state.winnerGuestId === player.guestId
          ? ("win" as const)
          : ("loss" as const);
    await ctx.db.insert("matchResults", {
      userId: asUserId(player.guestId),
      opponentUserId: asUserId(opponent.guestId),
      opponentName: opponent.name,
      result,
      yourScore: player.score,
      opponentScore: opponent.score,
      finishedAt,
      endedBy,
      roomCode: room.code,
      gameId: room.gameId,
    });
  }
}

/** Fields that give a new game its own turn log. */
function newGameLog() {
  return { gameId: crypto.randomUUID(), turnCount: 0 };
}

/** Log the move with the rack the player held before making it. */
async function recordTurn(
  ctx: MutationCtx,
  room: Doc<"rooms">,
  state: GameState,
  swapped: number[],
) {
  const move = state.lastMove;
  // Games that started before turn logging have no gameId and get no recap.
  if (!room.gameId || !move) return;
  const rack = room.players.find((p) => p.guestId === move.guestId)?.rack ?? [];
  await ctx.db.insert("gameTurns", {
    gameId: room.gameId,
    turn: room.turnCount ?? 0,
    guestId: move.guestId,
    kind: move.kind,
    rack,
    placements: move.placements,
    swapped,
    score: move.score,
  });
}

async function createRecap(
  ctx: MutationCtx,
  room: Doc<"rooms">,
  state: GameState,
  finishedAt: number,
) {
  if (!room.gameId || state.players.length < 2) return;
  await ctx.db.insert("gameRecaps", {
    gameId: room.gameId,
    players: state.players.map((p) => ({
      guestId: p.guestId,
      name: p.name,
      score: p.score,
      finalRack: p.rack,
    })),
    winnerGuestId: state.winnerGuestId,
    finishedAt,
  });
  await ctx.scheduler.runAfter(RECAP_TTL_MS, internal.recaps.deleteGame, {
    gameId: room.gameId,
  });
}

async function persistGameState(
  ctx: MutationCtx,
  room: Doc<"rooms">,
  state: GameState,
  swapped: number[] = [],
) {
  await recordTurn(ctx, room, state, swapped);
  const base = {
    ...gamePatch(room, state),
    ...(room.gameId ? { turnCount: (room.turnCount ?? 0) + 1 } : {}),
  };
  if (state.status === "finished" && room.status !== "finished") {
    const finishedAt = Date.now();
    const expiresAt = finishedAt + FINISHED_ROOM_TTL_MS;
    await recordMatchResults(ctx, room, state, finishedAt);
    await createRecap(ctx, room, state, finishedAt);
    await ctx.db.patch(room._id, {
      ...base,
      finishedAt,
      expiresAt,
    });
    await ctx.scheduler.runAfter(
      FINISHED_ROOM_TTL_MS,
      internal.rooms.deleteFinishedRoom,
      { roomId: room._id },
    );
    return;
  }
  await ctx.db.patch(room._id, base);
}

async function assertRoomCapacity(ctx: MutationCtx, userId: Id<"users">) {
  const memberships = await ctx.db
    .query("roomMembers")
    .withIndex("by_userId_and_joinedAt", (q) => q.eq("userId", userId))
    .take(MAX_ROOMS_PER_USER);
  if (memberships.length >= MAX_ROOMS_PER_USER) {
    throw new Error(`You can belong to at most ${MAX_ROOMS_PER_USER} rooms.`);
  }
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_userId_and_joinedAt", (q) => q.eq("userId", userId))
      .order("desc")
      .take(MAX_ROOMS_PER_USER);

    const rooms = await Promise.all(
      memberships.map(async (membership) => {
        const room = await ctx.db.get("rooms", membership.roomId);
        if (!room) return null;
        const ownerId = room.ownerId ?? room.players[0]?.guestId;
        return {
          code: room.code,
          status: room.status,
          createdAt: room.createdAt,
          joinedAt: membership.joinedAt,
          lastActivityAt: roomLastActivityAt(room),
          expiresAt: room.expiresAt ?? null,
          isOwner: ownerId === userId,
          yourTurn:
            room.status === "active" && room.turnGuestId === userId,
          turnPlayerName:
            room.status === "active" && room.turnGuestId
              ? (room.players.find((player) => player.guestId === room.turnGuestId)
                  ?.name ?? null)
              : null,
          players: room.players.map((player) => player.name),
        };
      }),
    );

    return rooms.filter((room) => room !== null);
  },
});

export const getRoom = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) return null;
    return redact(room, guestId);
  },
});

export const createRoom = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await assertRoomCapacity(ctx, userId);
    const guestId = userId;
    const name = trimName(args.name);
    const now = Date.now();
    const code = crypto.randomUUID();
    const roomId = await ctx.db.insert("rooms", {
      code,
      createdAt: now,
      ownerId: userId,
      status: "lobby",
      board: emptyBoard(),
      blanks: emptyBlanks(),
      bag: [],
      players: [{ guestId, name, score: 0, rack: [] }],
      turnGuestId: guestId,
      consecutivePasses: 0,
      lastSwapGuestId: null,
      winnerGuestId: null,
      lastMove: null,
      lastActivityAt: now,
    });
    await ctx.db.insert("roomMembers", {
      roomId,
      userId,
      joinedAt: now,
    });
    return { code };
  },
});

export const joinRoom = mutation({
  args: { code: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const guestId = userId;
    const name = trimName(args.name);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    if (room.status === "finished") throw new Error("This game is over.");

    const existing = room.players.find((p) => p.guestId === guestId);
    if (existing) {
      const membership = await ctx.db
        .query("roomMembers")
        .withIndex("by_roomId_and_userId", (q) =>
          q.eq("roomId", room._id).eq("userId", userId),
        )
        .unique();
      if (!membership) {
        await assertRoomCapacity(ctx, userId);
        await ctx.db.insert("roomMembers", {
          roomId: room._id,
          userId,
          joinedAt: Date.now(),
        });
      }
      await ctx.db.patch(room._id, {
        players: room.players.map((p) =>
          p.guestId === guestId ? { ...p, name } : p,
        ),
      });
      return { ok: true as const };
    }
    if (room.players.length >= 2) {
      throw new Error("This room is full.");
    }
    if (room.status !== "lobby") {
      throw new Error("This room is full.");
    }

    await assertRoomCapacity(ctx, userId);
    const players = [
      ...room.players,
      { guestId, name, score: 0, rack: [] },
    ];
    const started = startGame(players);
    await ctx.db.patch(room._id, {
      ...fromState(started),
      ...newGameLog(),
      lastActivityAt: Date.now(),
    });
    await ctx.db.insert("roomMembers", {
      roomId: room._id,
      userId,
      joinedAt: Date.now(),
    });
    return { ok: true as const };
  },
});

export const submitMove = mutation({
  args: {
    code: v.string(),
    placements: v.array(placementValidator),
  },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    const result = playMove(toState(room), guestId, args.placements);
    if (!result.ok) throw new Error(result.error);
    await persistGameState(ctx, room, result.state);
    return { score: result.score };
  },
});

export const pass = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    const result = passMove(toState(room), guestId);
    if (!result.ok) throw new Error(result.error);
    await persistGameState(ctx, room, result.state);
  },
});

export const swapTiles = mutation({
  args: {
    code: v.string(),
    digits: v.array(v.number()),
  },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    const result = swapMove(toState(room), guestId, args.digits);
    if (!result.ok) throw new Error(result.error);
    await persistGameState(ctx, room, result.state, args.digits);
  },
});

export const forfeit = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    const result = forfeitMove(toState(room), guestId);
    if (!result.ok) throw new Error(result.error);
    await persistGameState(ctx, room, result.state);
  },
});

export const rematch = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    if (room.status !== "finished") {
      throw new Error("Rematch is only available after a game ends.");
    }
    if (!room.players.some((player) => player.guestId === userId)) {
      throw new Error("Only players in this room can start a rematch.");
    }
    if (room.players.length < 2) {
      throw new Error("Need both players to rematch.");
    }

    const players = room.players.map((player) => ({
      guestId: player.guestId,
      name: player.name,
      score: 0,
      rack: [] as number[],
    }));
    const started = startGame(players);
    await ctx.db.patch(room._id, {
      ...fromState(started),
      ...newGameLog(),
      finishedAt: null,
      expiresAt: null,
      history: [],
      lastActivityAt: Date.now(),
      previousGame: previousGameFromRoom(room),
    });
  },
});

export const deleteRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) return;
    const ownerId = room.ownerId ?? room.players[0]?.guestId;
    if (ownerId !== userId) {
      throw new Error("Only the room creator can delete this room.");
    }
    await deleteRoomAndScheduleCleanup(ctx, room);
  },
});

export const deleteMessagesBatch = internalMutation({
  args: { code: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .take(100);
    for (const message of messages) {
      await ctx.db.delete(message._id);
    }
    if (messages.length === 100) {
      await ctx.scheduler.runAfter(0, internal.rooms.deleteMessagesBatch, args);
    }
    return null;
  },
});

export const deleteFinishedRoom = internalMutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, args): Promise<null> => {
    const room = await ctx.db.get("rooms", args.roomId);
    if (!room) return null;
    // Rematch clears finished status / expiry; skip deletion in that case.
    if (room.status !== "finished") return null;
    if (room.expiresAt == null) return null;
    if (room.expiresAt > Date.now()) return null;
    await deleteRoomAndScheduleCleanup(ctx, room);
    return null;
  },
});

export const cleanupFinishedRooms = internalMutation({
  args: {},
  handler: async (ctx): Promise<null> => {
    const now = Date.now();
    const rooms = await ctx.db
      .query("rooms")
      .withIndex("by_status_and_expiresAt", (q) =>
        q.eq("status", "finished").lt("expiresAt", now),
      )
      .take(CLEANUP_BATCH_SIZE);
    for (const room of rooms) {
      await deleteRoomAndScheduleCleanup(ctx, room);
    }
    if (rooms.length === CLEANUP_BATCH_SIZE) {
      await ctx.scheduler.runAfter(0, internal.rooms.cleanupFinishedRooms, {});
    }
    return null;
  },
});

