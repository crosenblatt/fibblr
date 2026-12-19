import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const colorModeValidator = v.union(
  v.literal("default"),
  v.literal("dark"),
  v.literal("high-contrast"),
  v.literal("deuteranopia"),
  v.literal("tritanopia"),
);

export const userSettingsValidator = v.object({
  autoSortTiles: v.boolean(),
  colorMode: colorModeValidator,
});

export const playerValidator = v.object({
  guestId: v.string(),
  name: v.string(),
  score: v.number(),
  rack: v.array(v.number()),
});

export const placementValidator = v.object({
  row: v.number(),
  col: v.number(),
  digit: v.number(),
  blank: v.optional(v.boolean()),
});

export const lastMoveValidator = v.object({
  guestId: v.string(),
  kind: v.union(v.literal("play"), v.literal("pass"), v.literal("swap"), v.literal("forfeit")),
  placements: v.array(placementValidator),
  score: v.number(),
});

export const historyEntryValidator = lastMoveValidator.extend({
  name: v.string(),
  at: v.number(),
});

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.optional(v.string()),
    picture: v.optional(v.string()),
    createdAt: v.number(),
    lastSignInAt: v.number(),
    settings: v.optional(userSettingsValidator),
  }),
  rooms: defineTable({
    code: v.string(),
    createdAt: v.number(),
    ownerId: v.optional(v.id("users")),
    expiresAt: v.optional(v.union(v.number(), v.null())),
    finishedAt: v.optional(v.union(v.number(), v.null())),
    status: v.union(
      v.literal("lobby"),
      v.literal("active"),
      v.literal("finished"),
      v.literal("expired"),
    ),
    board: v.array(v.union(v.number(), v.null())),
    blanks: v.optional(v.array(v.boolean())),
    bag: v.array(v.number()),
    players: v.array(playerValidator),
    turnGuestId: v.union(v.string(), v.null()),
    consecutivePasses: v.number(),
    lastSwapGuestId: v.optional(v.union(v.string(), v.null())),
    winnerGuestId: v.union(v.string(), v.null()),
    lastMove: v.union(lastMoveValidator, v.null()),
    history: v.optional(v.array(historyEntryValidator)),
    lastActivityAt: v.optional(v.number()),
    previousGame: v.optional(
      v.union(
        v.null(),
        v.object({
          finishedAt: v.number(),
          winnerGuestId: v.union(v.string(), v.null()),
          endedBy: v.union(
            v.literal("play"),
            v.literal("pass"),
            v.literal("swap"),
            v.literal("forfeit"),
          ),
          players: v.array(
            v.object({
              guestId: v.string(),
              name: v.string(),
              score: v.number(),
            }),
          ),
        }),
      ),
    ),
  })
    .index("by_code", ["code"])
    .index("by_status_and_expiresAt", ["status", "expiresAt"]),
  roomMembers: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("users"),
    joinedAt: v.number(),
  })
    .index("by_userId_and_joinedAt", ["userId", "joinedAt"])
    .index("by_roomId_and_userId", ["roomId", "userId"]),
  matchResults: defineTable({
    userId: v.id("users"),
    opponentUserId: v.optional(v.id("users")),
    opponentName: v.string(),
    result: v.union(v.literal("win"), v.literal("loss"), v.literal("draw")),
    yourScore: v.number(),
    opponentScore: v.number(),
    finishedAt: v.number(),
    endedBy: v.union(
      v.literal("play"),
      v.literal("pass"),
      v.literal("swap"),
      v.literal("forfeit"),
    ),
    roomCode: v.string(),
  }).index("by_userId_and_finishedAt", ["userId", "finishedAt"]),
  messages: defineTable({
    code: v.string(),
    guestId: v.string(),
    name: v.string(),
    text: v.string(),
  }).index("by_code", ["code"]),
});
