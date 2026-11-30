import { query } from "./_generated/server";
import { requireUserId } from "./authHelpers";

const FEED_LIMIT = 20;
/** Safety cap while totaling career record for a single user. */
const SUMMARY_SCAN_LIMIT = 5000;

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const rows = await ctx.db
      .query("matchResults")
      .withIndex("by_userId_and_finishedAt", (q) => q.eq("userId", userId))
      .order("desc")
      .take(SUMMARY_SCAN_LIMIT);

    let wins = 0;
    let losses = 0;
    let draws = 0;
    for (const row of rows) {
      if (row.result === "win") wins += 1;
      else if (row.result === "loss") losses += 1;
      else draws += 1;
    }

    const feed = rows.slice(0, FEED_LIMIT);
    return {
      summary: { wins, losses, draws, total: rows.length },
      entries: feed.map((row) => ({
        id: row._id,
        opponentName: row.opponentName,
        result: row.result,
        yourScore: row.yourScore,
        opponentScore: row.opponentScore,
        finishedAt: row.finishedAt,
        endedBy: row.endedBy,
      })),
    };
  },
});
