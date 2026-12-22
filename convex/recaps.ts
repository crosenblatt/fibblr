import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireUserId } from "./authHelpers";

/** Far above any real game; a full bag runs out in well under this. */
const MAX_TURNS = 500;
const DELETE_BATCH_SIZE = 200;

/** A finished game's turns, visible only to the two people who played it. */
export const get = query({
  args: { gameId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    // The recap row is only written when a game ends, so racks stay hidden
    // while it is still being played.
    const recap = await ctx.db
      .query("gameRecaps")
      .withIndex("by_gameId", (q) => q.eq("gameId", args.gameId))
      .unique();
    if (!recap || !recap.players.some((p) => p.guestId === userId)) return null;

    const turns = await ctx.db
      .query("gameTurns")
      .withIndex("by_gameId_and_turn", (q) => q.eq("gameId", args.gameId))
      .take(MAX_TURNS);

    return {
      viewerId: userId as string,
      finishedAt: recap.finishedAt,
      winnerGuestId: recap.winnerGuestId,
      players: recap.players,
      turns: turns.map((t) => ({
        guestId: t.guestId,
        kind: t.kind,
        rack: t.rack,
        placements: t.placements,
        swapped: t.swapped,
        score: t.score,
      })),
    };
  },
});

/** Remove a game's recap and turn log, on expiry or when its room is deleted. */
export const deleteGame = internalMutation({
  args: { gameId: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const recap = await ctx.db
      .query("gameRecaps")
      .withIndex("by_gameId", (q) => q.eq("gameId", args.gameId))
      .unique();
    if (recap) await ctx.db.delete(recap._id);

    const turns = await ctx.db
      .query("gameTurns")
      .withIndex("by_gameId_and_turn", (q) => q.eq("gameId", args.gameId))
      .take(DELETE_BATCH_SIZE);
    for (const turn of turns) {
      await ctx.db.delete(turn._id);
    }
    if (turns.length === DELETE_BATCH_SIZE) {
      await ctx.scheduler.runAfter(0, internal.recaps.deleteGame, args);
    }
    return null;
  },
});
