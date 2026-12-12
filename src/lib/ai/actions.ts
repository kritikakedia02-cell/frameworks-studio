import { conflictsFor, isDeliverableOverdue, upcomingConflicts, type Conflict } from "../calc";
import { addDays, daysBetween, formatDate, formatShortDate, parseDay, TODAY } from "../format";
import type { Booking, Db, Deliverable, IsoDate, Member, Project } from "../types";
import type { Draft, Effect } from "./types";

/* Building blocks shared by the briefing and the command engine: checks, date search and message drafts. */

export function isWeekend(day: IsoDate): boolean {
  return [0, 6].includes(parseDay(day).getUTCDay());
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });

/** "Sat 12 Dec". */
export function dayLabel(day: IsoDate): string {
  return `${WEEKDAY.format(parseDay(day))} ${formatShortDate(day)}`;
}

export function spanLabel(start: IsoDate, end: IsoDate): string {
  return start === end ? dayLabel(start) : `${dayLabel(start)} to ${dayLabel(end)}`;
}

/** "Kabir Singh and Sony FX6 camera kit". */
export function resourceNames(conflicts: Conflict[], db: Db): string {
  const names = [...new Set(conflicts.map((c) => (c.resourceType === "member" ? db.members : db.equipment).find((x) => x.id === c.resourceId)?.name ?? "A resource"))];
  return listOf(names);
}

export function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * The closest start day to the one wanted on which everyone and everything in `booking` is free.
 * Weekdays first; weekends only when no weekday works. Never today or earlier.
 */
export function findFreeStart(booking: Booking, db: Db, until: IsoDate, today: IsoDate = TODAY): IsoDate | null {
  const length = daysBetween(booking.start, booking.end);
  const last = addDays(until, -length);
  const free: IsoDate[] = [];
  for (let day = addDays(today, 1); day <= last; day = addDays(day, 1)) {
    if (conflictsFor({ ...booking, start: day, end: addDays(day, length) }, db.bookings).length === 0) free.push(day);
  }
  const distance = (day: IsoDate) => Math.abs(daysBetween(booking.start, day));
  const nearest = (days: IsoDate[]) => [...days].sort((a, b) => distance(a) - distance(b) || a.localeCompare(b))[0];
  const touchesWeekend = (day: IsoDate) => Array.from({ length: length + 1 }, (_, i) => addDays(day, i)).some(isWeekend);
  return nearest(free.filter((d) => !touchesWeekend(d))) ?? nearest(free) ?? null;
}

/**
 * Whether an effect still makes sense against the records as they are now. Checked when a proposal is
 * made and again when it is approved, because the schedule may have changed in between.
 */
export function problemWith(effect: Effect, db: Db, today: IsoDate = TODAY): string | null {
  if (effect.type !== "change") return null;
  const c = effect.change;
  switch (c.type) {
    case "updateBooking": {
      const before = db.bookings.find((b) => b.id === c.id);
      if (!before) return "That booking no longer exists.";
      const after = { ...before, ...c.patch };
      if (after.start <= today && after.start !== before.start) return `${formatDate(after.start)} is not in the future.`;
      const clashes = conflictsFor(after, db.bookings);
      return clashes.length > 0 ? `${resourceNames(clashes, db)} would be double-booked on ${dayLabel(clashes[0].from)}.` : null;
    }
    case "addBooking": {
      if (!db.projects.some((p) => p.id === c.booking.projectId)) return "That project no longer exists.";
      if (c.booking.start < today) return `${formatDate(c.booking.start)} is in the past.`;
      const down = db.equipment.find((q) => q.inMaintenance && c.booking.equipmentIds.includes(q.id));
      if (down) return `${down.name} is in maintenance.`;
      const clashes = conflictsFor(c.booking, db.bookings);
      return clashes.length > 0 ? `${resourceNames(clashes, db)} would be double-booked on ${dayLabel(clashes[0].from)}.` : null;
    }
    case "assignMember": {
      const project = db.projects.find((p) => p.id === c.projectId);
      if (!project) return "That project no longer exists.";
      const person = db.members.find((m) => m.id === c.memberId);
      return project.team.some((t) => t.memberId === c.memberId) ? `${person?.name ?? "This person"} is already on ${project.name}.` : null;
    }
    case "updateDeliverable": {
      const d = db.deliverables.find((x) => x.id === c.id);
      if (!d) return "That deliverable no longer exists.";
      if (d.status === "Delivered") return `${d.name} is already delivered.`;
      return c.patch.ownerId && c.patch.ownerId === d.ownerId ? "They already own it." : null;
    }
    case "deliverableStep": {
      const d = db.deliverables.find((x) => x.id === c.id);
      if (!d) return "That deliverable no longer exists.";
      if (d.status === "Delivered") return `${d.name} is already delivered.`;
      if (c.step === "send") return d.status === "Client review" ? `${d.name} is already with the client.` : null;
      return d.status === "Client review" ? null : `${d.name} has not been sent for client review yet.`;
    }
    case "setProjectStatus": {
      const p = db.projects.find((x) => x.id === c.projectId);
      if (!p) return "That project no longer exists.";
      return p.status === c.status ? `${p.name} is already in ${c.status}.` : null;
    }
    case "addExpense":
      return db.projects.some((p) => p.id === c.expense.projectId) ? null : "That project no longer exists.";
    default:
      return null;
  }
}

export interface ConflictPlan {
  /** Bookings that clash, and the resources they share. */
  first: Booking;
  second: Booking;
  conflicts: Conflict[];
  draft: Draft | null;
  /** Why no safe move was found, when `draft` is null. */
  stuck: string | null;
}

/** One plan per pair of clashing bookings: move the shorter one to the nearest day that clears every clash. */
export function planConflicts(db: Db, today: IsoDate = TODAY): ConflictPlan[] {
  const pairs = new Map<string, Conflict[]>();
  for (const c of upcomingConflicts(db.bookings, 30, today)) {
    const key = [c.first.id, c.second.id].sort().join("+");
    pairs.set(key, [...(pairs.get(key) ?? []), c]);
  }

  return [...pairs.entries()].map(([key, conflicts]) => {
    const { first, second } = conflicts[0];
    const byLength = [first, second].sort((a, b) => daysBetween(a.start, a.end) - daysBetween(b.start, b.end));
    const names = resourceNames(conflicts, db);

    for (const booking of byLength) {
      if (booking.start <= today) continue;
      const project = db.projects.find((p) => p.id === booking.projectId);
      if (!project) continue;
      const until = addDays(project.deadline, -1);
      const start = findFreeStart(booking, db, until, today);
      if (!start) continue;
      const end = addDays(start, daysBetween(booking.start, booking.end));
      const other = booking === first ? second : first;
      return {
        first,
        second,
        conflicts,
        stuck: null,
        draft: {
          key: `move:${key}:${booking.id}:${start}`,
          kind: "Moving a booking",
          agent: "production",
          projectId: project.id,
          title: `Move "${booking.title}" to ${spanLabel(start, end)}`,
          why:
            `${names} ${conflicts.length > 1 ? "are" : "is"} also needed for "${other.title}". Everyone on this booking is free on the new date, ` +
            `and it stays ahead of the ${formatShortDate(project.deadline)} deadline.${isWeekend(start) ? " No weekday works, so this falls on a weekend." : ""}`,
          effect: { type: "change", change: { type: "updateBooking", id: booking.id, patch: { start, end } } },
        },
      };
    }
    return { first, second, conflicts, draft: null, stuck: "No date before the deadline has everyone free. Change the crew or kit on one of the bookings." };
  });
}

const openWork = (m: Member, db: Db) => db.deliverables.filter((x) => x.ownerId === m.id && x.status !== "Delivered").length;

/** Says plainly when there was no real choice, so a busy person's load is not hidden. */
export function ownerReason(m: Member, db: Db): string {
  const load = `${openWork(m, db)} open ${openWork(m, db) === 1 ? "deliverable" : "deliverables"}`;
  const role = m.role.toLowerCase();
  return db.members.filter((x) => x.role === m.role).length === 1 ? `${m.name} is your only ${role}, with ${load} already.` : `${m.name} is the ${role} with the least on: ${load}.`;
}

/** A team member who can take work on: same role, then the fewest open deliverables. */
export function suggestOwner(d: Deliverable, db: Db): Member | undefined {
  const stills = /still|photo|image/i.test(d.name);
  return db.members.filter((m) => (stills ? /cinemat|photo/i : /editor/i).test(m.role)).sort((a, b) => openWork(a, db) - openWork(b, db))[0];
}

/** A message for the client, written from the records. It is only a draft: the app never sends anything. */
export function draftClientMessage(project: Project, db: Db, today: IsoDate = TODAY): Draft {
  const own = db.deliverables.filter((d) => d.projectId === project.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = own.filter((d) => d.status === "Delivered");
  const waiting = own.filter((d) => d.status === "Client review");
  const open = own.filter((d) => d.status === "In progress" || d.status === "Not started");
  const shoot = db.bookings.filter((b) => b.projectId === project.id && b.kind === "Shoot" && b.start >= today).sort((a, b) => a.start.localeCompare(b.start))[0];

  const body = [
    `Hello ${project.client.contactName || project.client.name},`,
    "",
    `Here is where ${project.name} stands.`,
    ...(done.length > 0 ? ["", `Delivered: ${done.map((d) => d.name).join("; ")}.`] : []),
    ...(waiting.length > 0 ? ["", `Waiting for your review: ${waiting.map((d) => `${d.name} (due ${formatShortDate(d.dueDate)})`).join("; ")}. Please send your approval or changes.`] : []),
    ...(open.length > 0 ? ["", `In progress: ${open.map((d) => `${d.name} (due ${formatShortDate(d.dueDate)}${isDeliverableOverdue(d, today) ? ", running late" : ""})`).join("; ")}.`] : []),
    ...(shoot ? ["", `Next shoot: ${spanLabel(shoot.start, shoot.end)}, ${shoot.location}.`] : []),
    "",
    "Thank you,",
  ].join("\n");

  return {
    key: `message:${project.id}:${today}:${own.map((d) => `${d.status}${d.approval}`).join("")}`,
    kind: "Messaging a client",
    agent: "production",
    projectId: project.id,
    title: waiting.length > 0 ? `Ask ${project.client.name} for a review` : `Send ${project.client.name} a progress update`,
    why: waiting.length > 0 ? `${listOf(waiting.map((d) => d.name))} cannot move until they reply.` : `It covers ${own.length} deliverables and the next shoot.`,
    effect: { type: "message", to: project.client.email, subject: `${project.name}: ${waiting.length > 0 ? "your review needed" : "progress update"}`, body },
  };
}
