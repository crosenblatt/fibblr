// @vitest-environment edge-runtime
/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { bestPlay } from "../src/lib/game";

// Sign-in is handled by the auth component; here the identity is the user id.
vi.mock("./authHelpers", () => ({
  requireUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in required.");
    return identity.subject;
  },
}));

const modules = import.meta.glob(["./**/*.ts", "./_generated/*.js", "!./**/*.test.ts"]);
const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const [a, b, c] = await t.run(async (ctx) =>
    Promise.all(
      ["a", "b", "c"].map((name) =>
        ctx.db.insert("users", { name, createdAt: 0, lastSignInAt: 0 }),
      ),
    ),
  );
  const as = (id: string) => t.withIdentity({ subject: id });
  const alice = as(a!);
  const bob = as(b!);
  const { code } = await alice.mutation(api.rooms.createRoom, { name: "Alice" });
  await bob.mutation(api.rooms.joinRoom, { code, name: "Bob" });
  const count = () =>
    t.run(async (ctx) => ({
      turns: (await ctx.db.query("gameTurns").collect()).length,
      recaps: (await ctx.db.query("gameRecaps").collect()).length,
    }));
  return { t, alice, bob, stranger: as(c!), code, count };
}

type Game = Awaited<ReturnType<typeof setup>>;

/** Alice opens with her best play, Bob swaps one tile, Alice forfeits. */
async function playShortGame({ alice, bob, code }: Game) {
  const opening = (await alice.query(api.rooms.getRoom, { code }))!;
  const best = bestPlay(opening.board, opening.you!.rack, opening.blanks)!;
  await alice.mutation(api.rooms.submitMove, { code, placements: best.placements });
  const reply = (await bob.query(api.rooms.getRoom, { code }))!;
  await bob.mutation(api.rooms.swapTiles, { code, digits: [reply.you!.rack[0]!] });
  await alice.mutation(api.rooms.forfeit, { code });
  const done = (await alice.query(api.rooms.getRoom, { code }))!;
  return { gameId: done.recapGameId!, opening: opening.you!.rack, swapped: reply.you!.rack[0]! };
}

describe("game recaps", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("logs each turn with the rack held before it", async () => {
    const game = await setup();
    const { gameId, opening, swapped } = await playShortGame(game);
    const recap = (await game.bob.query(api.recaps.get, { gameId }))!;
    expect(recap.turns.map((turn) => turn.kind)).toEqual(["play", "swap", "forfeit"]);
    expect(recap.turns[0]!.rack).toEqual(opening);
    expect(recap.turns[1]!.swapped).toEqual([swapped]);
    expect(recap.players.map((p) => p.finalRack.length)).toEqual([7, 7]);

    const feed = await game.alice.query(api.matchResults.listMine, {});
    expect(feed.entries[0]!.recapGameId).toBe(gameId);
  });

  it("stays hidden during play and from people outside the game", async () => {
    const game = await setup();
    const { alice, code, t } = game;
    await alice.mutation(api.rooms.pass, { code });
    const room = (await alice.query(api.rooms.getRoom, { code }))!;
    expect(room.recapGameId).toBeNull();
    const gameId = await t.run(async (ctx) => (await ctx.db.query("rooms").first())!.gameId!);
    expect(await alice.query(api.recaps.get, { gameId })).toBeNull();

    await alice.mutation(api.rooms.forfeit, { code });
    expect(await alice.query(api.recaps.get, { gameId })).not.toBeNull();
    expect(await game.stranger.query(api.recaps.get, { gameId })).toBeNull();
    await expect(t.query(api.recaps.get, { gameId })).rejects.toThrow("Sign in required.");
  });

  it("gives a rematch its own recap", async () => {
    const game = await setup();
    const first = await playShortGame(game);
    await game.alice.mutation(api.rooms.rematch, { code: game.code });
    const second = await playShortGame(game);
    expect(second.gameId).not.toBe(first.gameId);
    for (const { gameId } of [first, second]) {
      const recap = await game.alice.query(api.recaps.get, { gameId });
      expect(recap!.turns).toHaveLength(3);
    }
  });

  it("survives room cleanup, then expires after 30 days", async () => {
    const game = await setup();
    const { gameId } = await playShortGame(game);

    // The expiry job is booked 30 days out. It is checked and run by hand
    // because JavaScript timers, which the test scheduler uses, stop at 24.8 days.
    const jobs = await game.t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    const expiry = jobs.find((job) => job.name.includes("recaps"))!;
    expect(expiry.args).toEqual([{ gameId }]);
    const { finishedAt } = (await game.alice.query(api.recaps.get, { gameId }))!;
    expect(Math.abs(expiry.scheduledTime - finishedAt - 30 * DAY)).toBeLessThan(1000);

    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
    await game.t.mutation(internal.rooms.cleanupFinishedRooms, {});
    expect(await game.alice.query(api.rooms.getRoom, { code: game.code })).toBeNull();
    expect(await game.count()).toEqual({ turns: 3, recaps: 1 });

    await game.t.mutation(internal.recaps.deleteGame, { gameId });
    expect(await game.count()).toEqual({ turns: 0, recaps: 0 });
    expect(await game.alice.query(api.recaps.get, { gameId })).toBeNull();
    const feed = await game.alice.query(api.matchResults.listMine, {});
    expect(feed.entries[0]).toMatchObject({ recapGameId: null });
    expect(feed.summary.total).toBe(1);
  });

  it("drops the turn log when an unfinished game's room is deleted", async () => {
    const game = await setup();
    await game.alice.mutation(api.rooms.pass, { code: game.code });
    expect((await game.count()).turns).toBe(1);
    await game.alice.mutation(api.rooms.deleteRoom, { code: game.code });
    await game.t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await game.count()).turns).toBe(0);
  });

  it("still plays a game that started before turn logging", async () => {
    const game = await setup();
    await game.t.run(async (ctx) => {
      const room = (await ctx.db.query("rooms").first())!;
      await ctx.db.patch(room._id, { gameId: undefined, turnCount: undefined });
    });
    await game.alice.mutation(api.rooms.forfeit, { code: game.code });
    const room = (await game.alice.query(api.rooms.getRoom, { code: game.code }))!;
    expect(room).toMatchObject({ status: "finished", recapGameId: null });
    expect(await game.count()).toEqual({ turns: 0, recaps: 0 });
  });
});
