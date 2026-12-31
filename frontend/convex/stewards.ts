import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";

const roleValidator = v.union(v.literal("maintainer"), v.literal("steward"));

/**
 * Load the active steward row for the calling identity, or throw.
 * Shared authorization gate for every write mutation: authentication alone
 * is never sufficient — the caller's WorkOS subject must be bound to an
 * active steward row seeded by a maintainer.
 */
export async function requireSteward(ctx: MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("steward authentication required");
  }
  const steward = await ctx.db
    .query("stewards")
    .withIndex("by_workosUserId", (q) => q.eq("workosUserId", identity.subject))
    .unique();
  if (!steward || !steward.active) {
    throw new Error("authenticated user is not an active steward");
  }
  return steward;
}

/** Public diagnostic: what does the backend see for this caller's token? */
export const whoami = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { authenticated: false as const };
    }
    return {
      authenticated: true as const,
      subject: identity.subject,
      email: identity.email ?? null,
      name: identity.name ?? null,
      issuer: identity.issuer,
    };
  },
});

/** Public: the caller's steward seat, if one is bound and active. */
export const getMySteward = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const steward = await ctx.db
      .query("stewards")
      .withIndex("by_workosUserId", (q) => q.eq("workosUserId", identity.subject))
      .unique();
    if (!steward || !steward.active) {
      return null;
    }
    return {
      displayLabel: steward.displayLabel,
      role: steward.role,
    };
  },
});

/**
 * Maintainer-only steward seat management, callable from the CLI/dashboard.
 * Upserts by WorkOS user id. The typical flow: a maintainer signs in once,
 * reads their subject from `whoami`, then seeds their own row here.
 */
export const upsertSteward = internalMutation({
  args: {
    workosUserId: v.string(),
    email: v.string(),
    displayLabel: v.string(),
    role: roleValidator,
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase();
    const forSubject = await ctx.db
      .query("stewards")
      .withIndex("by_workosUserId", (q) => q.eq("workosUserId", args.workosUserId))
      .unique();
    const emailRows = await ctx.db
      .query("stewards")
      .withIndex("by_email", (q) => q.eq("email", email))
      .collect();
    const unboundInvites = emailRows.filter((row) => row.workosUserId === "");
    // A first operational binding may happen before the email-claim path is
    // fixed. If that leaves both an unbound invite and a subject-bound row,
    // keep the subject-bound row: review history can already reference its
    // steward id. Unbound invites are operational scaffolding, not history.
    if (forSubject) {
      for (const invite of unboundInvites) {
        await ctx.db.delete(invite._id);
      }
    }
    const conflictingBoundRow = emailRows.find(
      (row) => row.workosUserId && row.workosUserId !== args.workosUserId,
    );
    if (!forSubject && conflictingBoundRow) {
      throw new Error("steward email is already bound to a different WorkOS user");
    }
    let inviteToBind: (typeof unboundInvites)[number] | null = null;
    if (!forSubject && unboundInvites.length) {
      inviteToBind = unboundInvites[0] ?? null;
      for (const duplicate of unboundInvites.slice(1)) {
        await ctx.db.delete(duplicate._id);
      }
    }
    const existing = forSubject ?? inviteToBind;
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        workosUserId: args.workosUserId,
        email,
        displayLabel: args.displayLabel,
        role: args.role,
        active: args.active,
        updatedAt: now,
      });
      return { updated: true as const, stewardId: existing._id };
    }
    const stewardId = await ctx.db.insert("stewards", {
      workosUserId: args.workosUserId,
      email,
      displayLabel: args.displayLabel,
      role: args.role,
      active: args.active,
      createdAt: now,
      updatedAt: now,
    });
    return { updated: false as const, stewardId };
  },
});

/**
 * Self-service seat activation for allowlisted emails. A signed-in user whose
 * identity email matches a maintainer-seeded invite row (email match, no
 * workosUserId bound yet) claims the seat by binding their subject. Rows
 * already bound to another subject are never transferable through this path.
 */
export const claimStewardSeat = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("steward authentication required");
    }
    const existing = await ctx.db
      .query("stewards")
      .withIndex("by_workosUserId", (q) => q.eq("workosUserId", identity.subject))
      .unique();
    if (existing) {
      return {
        claimed: false as const,
        alreadyBound: true as const,
        active: existing.active,
        displayLabel: existing.displayLabel,
      };
    }
    const email = identity.email;
    if (!email) {
      return { claimed: false as const, alreadyBound: false as const, active: false as const };
    }
    const invite = await ctx.db
      .query("stewards")
      .withIndex("by_email", (q) => q.eq("email", email.toLowerCase()))
      .unique();
    if (!invite || invite.workosUserId !== "") {
      return { claimed: false as const, alreadyBound: false as const, active: false as const };
    }
    await ctx.db.patch(invite._id, {
      workosUserId: identity.subject,
      updatedAt: Date.now(),
    });
    return {
      claimed: true as const,
      alreadyBound: false as const,
      active: invite.active,
      displayLabel: invite.displayLabel,
    };
  },
});

/** Maintainer-only: seed an email invite row for later claiming. */
export const seedStewardInvite = internalMutation({
  args: {
    email: v.string(),
    displayLabel: v.string(),
    role: roleValidator,
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase();
    const existing = await ctx.db
      .query("stewards")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        displayLabel: args.displayLabel,
        role: args.role,
        active: args.active,
        updatedAt: now,
      });
      return { updated: true as const, stewardId: existing._id };
    }
    const stewardId = await ctx.db.insert("stewards", {
      workosUserId: "",
      email,
      displayLabel: args.displayLabel,
      role: args.role,
      active: args.active,
      createdAt: now,
      updatedAt: now,
    });
    return { updated: false as const, stewardId };
  },
});
