import type { Actor, Booking, Deliverable, Role } from "./types";

/*
 * What each demo role may open and see. Screens ask here instead of checking roles themselves,
 * so the rules live in one place. This is presentation only: the demo has no server to enforce it.
 */

export type Permission =
  | "seeProfit" // profit, margins, recognized revenue
  | "seeDayRates"
  | "seeBudget" // contract value, estimated budget, spend, budget used
  | "addExpense"
  | "removeExpense"
  | "clientSteps" // approve, request changes, mark delivered
  | "book"; // schedule shoots and edits

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  Owner: ["seeProfit", "seeDayRates", "seeBudget", "addExpense", "removeExpense", "clientSteps", "book"],
  Producer: ["seeBudget", "addExpense", "clientSteps", "book"],
  Crew: [],
};

export function can(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role].includes(permission);
}

/** Screens each role may open, by path prefix. The owner opens everything. */
const SCREENS: Record<Role, readonly string[] | "all"> = {
  Owner: "all",
  Producer: ["/studio", "/projects", "/deliverables", "/schedule", "/resources"],
  Crew: ["/deliverables", "/schedule"],
};

export function canOpen(role: Role, pathname: string): boolean {
  const allowed = SCREENS[role];
  return allowed === "all" || allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Where a role starts: the first screen it may open. */
export function landingFor(role: Role): string {
  const allowed = SCREENS[role];
  return allowed === "all" ? "/studio" : allowed[0];
}

/** Crew see their own work only; everyone else sees every deliverable. */
export function visibleDeliverables(deliverables: Deliverable[], viewer: Actor): Deliverable[] {
  return viewer.role === "Crew" ? deliverables.filter((d) => d.ownerId === viewer.memberId) : deliverables;
}

/** Crew see the bookings they are on; everyone else sees every booking. */
export function visibleBookings(bookings: Booking[], viewer: Actor): Booking[] {
  return viewer.role === "Crew" ? bookings.filter((b) => b.memberIds.includes(viewer.memberId)) : bookings;
}
