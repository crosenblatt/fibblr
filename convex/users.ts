import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { requireUserId } from "./authHelpers";
import schema, { userSettingsValidator } from "./schema";

const googleMethod = v.object({
  name: v.literal("google"),
  profile: vGoogleProfile,
});

function displayName(profile: {
  name?: string;
  email?: string;
}): string {
  return (
    profile.name?.trim().slice(0, 24) ||
    profile.email?.split("@")[0]?.slice(0, 24) ||
    "Player"
  );
}

export const createGoogleUser = internalMutation({
  args: { method: googleMethod },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const now = Date.now();
    return await ctx.db.insert("users", {
      name: displayName(method.profile),
      email: method.profile.email,
      picture: method.profile.picture,
      createdAt: now,
      lastSignInAt: now,
    });
  },
});

export const updateGoogleUser = internalMutation({
  args: {
    method: googleMethod,
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    await ctx.db.patch(userId, {
      name: displayName(method.profile),
      email: method.profile.email,
      picture: method.profile.picture,
      lastSignInAt: Date.now(),
    });
    return null;
  },
});

export const current = query({
  args: {},
  returns: v.union(schema.doc("users"), v.null()),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    return await ctx.db.get("users", userId);
  },
});

export const updateSettings = mutation({
  args: userSettingsValidator.fields,
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch(userId, { settings: args });
    return null;
  },
});
