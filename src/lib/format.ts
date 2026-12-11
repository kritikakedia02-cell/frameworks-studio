import type { IsoDate, Paise } from "./types";

/**
 * The demo is pinned to one day so that seeded deadlines, "overdue" flags and the
 * schedule stay coherent whenever the prototype is shown.
 */
export const TODAY: IsoDate = "2026-12-11";

const RUPEES = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const SHORT_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** "₹2,00,000". Rounds to whole rupees. */
export function formatMoney(paise: Paise): string {
  return RUPEES.format(Math.round(paise / 100));
}

export function rupeesToPaise(rupees: number): Paise {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: Paise): number {
  return Math.round(paise / 100);
}

/** "20 Dec 2026". */
export function formatDate(day: IsoDate): string {
  return DATE.format(parseDay(day));
}

/** "20 Dec". */
export function formatShortDate(day: IsoDate): string {
  return SHORT_DATE.format(parseDay(day));
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

export function parseDay(day: IsoDate): Date {
  return new Date(`${day}T00:00:00Z`);
}

export function toDay(at: Date): IsoDate {
  return at.toISOString().slice(0, 10);
}

export function addDays(day: IsoDate, days: number): IsoDate {
  const at = parseDay(day);
  at.setUTCDate(at.getUTCDate() + days);
  return toDay(at);
}

/** Whole days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);
}

/** "in 9 days", "today", "3 days overdue". */
export function relativeDue(day: IsoDate, today: IsoDate = TODAY): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff > 0) return `In ${diff} days`;
  return `${-diff} ${diff === -1 ? "day" : "days"} overdue`;
}

const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** "11 Dec, 7:30 pm" in Asia/Kolkata, for activity timestamps. */
export function formatDateTime(at: string): string {
  return DATE_TIME.format(new Date(at));
}
