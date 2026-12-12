import type { Action } from "./reducer";
import type { Db } from "./types";

/*
 * Who may do what. One rule covers people and agents alike: an agent's proposal needs the same
 * permission as doing the change by hand, so approving can never give someone extra power.
 */

export const ROLES = ["Owner", "Producer", "Crew"] as const;
export type Role = (typeof ROLES)[number];

export type Capability = "finance.view" | "finance.write" | "ops.write" | "message.send" | "rules.manage";

const GRANTS: Record<Role, readonly Capability[]> = {
  Owner: ["finance.view", "finance.write", "ops.write", "message.send", "rules.manage"],
  Producer: ["finance.view", "ops.write", "message.send"],
  Crew: [],
};

export function can(role: Role, capability: Capability): boolean {
  return GRANTS[role].includes(capability);
}

/** "the Owner" or "the Owner or a Producer", for messages that say who to ask. */
export function whoCan(capability: Capability): string {
  return can("Producer", capability) ? "the Owner or a Producer" : "the Owner";
}

/** The permission a data change needs. */
export function capabilityFor(type: Action["type"]): Capability {
  switch (type) {
    case "addExpense":
    case "removeExpense":
      return "finance.write";
    case "replace":
      return "rules.manage";
    default:
      return "ops.write";
  }
}

/**
 * The data a role may read. Money is removed here, before any screen or agent sees it,
 * so a screen that forgets to hide a column shows nothing rather than leaking a figure.
 */
export function visibleDb(db: Db, role: Role): Db {
  if (can(role, "finance.view")) return db;
  return {
    ...db,
    projects: db.projects.map((p) => ({ ...p, contractValue: 0, estimatedBudget: 0 })),
    members: db.members.map((m) => ({ ...m, dayRate: null })),
    expenses: [],
    activity: db.activity.filter((a) => !a.text.includes("₹")),
  };
}
