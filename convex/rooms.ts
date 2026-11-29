import { v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import {
  ROOM_TTL_MS,
  FINISHED_TTL_MS,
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

function toState(room: Doc<"rooms">): GameState {
  return {
    board: room.board,
    blanks: room.blanks ?? emptyBlanks(),
    bag: room.bag,
    players: room.players,
    turnGuestId: room.turnGuestId,
    consecutivePasses: room.consecutivePasses,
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
    status: state.status,
    winnerGuestId: state.winnerGuestId,
    lastMove: state.lastMove,
  };
}

function redact(room: Doc<"rooms">, guestId: string) {
  return {
    viewerId: guestId,
    code: room.code,
    createdAt: room.createdAt,
    expiresAt: room.expiresAt,
    status: room.status,
    board: room.board,
    blanks: room.blanks ?? emptyBlanks(),
    bagCount: room.bag.length,
    turnGuestId: room.turnGuestId,
    consecutivePasses: room.consecutivePasses,
    winnerGuestId: room.winnerGuestId,
    lastMove: room.lastMove,
    history: room.history ?? [],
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

async function deleteRoomWithMessages(ctx: MutationCtx, room: Doc<"rooms">) {
  const messages = await ctx.db
    .query("messages")
    .withIndex("by_code", (q) => q.eq("code", room.code))
    .take(200);
  for (const message of messages) {
    await ctx.db.delete(message._id);
  }
  await ctx.db.delete(room._id);
}

function gamePatch(room: Doc<"rooms">, state: GameState) {
  return {
    ...fromState(state),
    history: appendHistory(room, state.lastMove),
    ...(state.status === "finished"
      ? { expiresAt: Date.now() + FINISHED_TTL_MS }
      : {}),
  };
}

export const getRoom = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) return null;
    if (Date.now() > room.expiresAt) {
      return { ...redact(room, guestId), status: "expired" as const };
    }
    return redact(room, guestId);
  },
});

export const createRoom = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const name = trimName(args.name);
    const now = Date.now();
    const code = crypto.randomUUID();
    await ctx.db.insert("rooms", {
      code,
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS,
      status: "lobby",
      board: emptyBoard(),
      blanks: emptyBlanks(),
      bag: [],
      players: [{ guestId, name, score: 0, rack: [] }],
      turnGuestId: guestId,
      consecutivePasses: 0,
      winnerGuestId: null,
      lastMove: null,
    });
    return { code };
  },
});

export const joinRoom = mutation({
  args: { code: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const name = trimName(args.name);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) throw new Error("Room not found.");
    if (Date.now() > room.expiresAt) throw new Error("This room has expired.");
    if (room.status === "finished") throw new Error("This game is over.");

    const existing = room.players.find((p) => p.guestId === guestId);
    if (existing) {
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

    const players = [
      ...room.players,
      { guestId, name, score: 0, rack: [] },
    ];
    const started = startGame(players);
    await ctx.db.patch(room._id, fromState(started));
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
    if (Date.now() > room.expiresAt) throw new Error("This room has expired.");
    const result = playMove(toState(room), guestId, args.placements);
    if (!result.ok) throw new Error(result.error);
    await ctx.db.patch(room._id, gamePatch(room, result.state));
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
    if (Date.now() > room.expiresAt) throw new Error("This room has expired.");
    const result = passMove(toState(room), guestId);
    if (!result.ok) throw new Error(result.error);
    await ctx.db.patch(room._id, gamePatch(room, result.state));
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
    if (Date.now() > room.expiresAt) throw new Error("This room has expired.");
    const result = swapMove(toState(room), guestId, args.digits);
    if (!result.ok) throw new Error(result.error);
    await ctx.db.patch(room._id, gamePatch(room, result.state));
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
    if (Date.now() > room.expiresAt) throw new Error("This room has expired.");
    const result = forfeitMove(toState(room), guestId);
    if (!result.ok) throw new Error(result.error);
    await ctx.db.patch(room._id, gamePatch(room, result.state));
  },
});

export const closeRoom = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const guestId = await requireUserId(ctx);
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!room) return;
    if (!room.players.some((p) => p.guestId === guestId)) {
      throw new Error("You are not in this game.");
    }
    if (room.status !== "finished") {
      throw new Error("The game is still in progress.");
    }
    await deleteRoomWithMessages(ctx, room);
  },
});

export const expireRooms = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const expired = await ctx.db
      .query("rooms")
      .withIndex("by_expiresAt", (q) => q.lt("expiresAt", now))
      .take(50);
    for (const room of expired) {
      await deleteRoomWithMessages(ctx, room);
    }
  },
});

