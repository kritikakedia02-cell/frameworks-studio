import { formatMoney } from "./format";
import type {
  Booking,
  Client,
  Db,
  Deliverable,
  DeliverableStatus,
  Expense,
  IsoDate,
  Paise,
  Project,
  ProjectStatus,
} from "./types";

export interface NewProject {
  id: string;
  name: string;
  type: string;
  client: Client;
  scope: string;
  contractValue: Paise;
  estimatedBudget: Paise;
  startDate: IsoDate;
  deadline: IsoDate;
  deliverables: { id: string; name: string; dueDate: IsoDate; ownerId: string | null }[];
}

export type DeliverableStep = "send" | "changes" | "approve";

/**
 * Every action carries its own ids and timestamp, so the reducer stays pure.
 * React may call a reducer twice in development, and it must give the same result.
 */
export type Action =
  | { type: "createProject"; at: string; project: NewProject }
  | { type: "setProjectStatus"; at: string; projectId: string; status: ProjectStatus }
  | { type: "addDeliverable"; at: string; deliverable: Omit<Deliverable, "status" | "approval" | "revisions"> }
  | { type: "updateDeliverable"; at: string; id: string; patch: Partial<Pick<Deliverable, "ownerId" | "dueDate" | "status">> }
  | { type: "deliverableStep"; at: string; id: string; step: DeliverableStep }
  | { type: "assignMember"; at: string; projectId: string; memberId: string; role: string }
  | { type: "unassignMember"; at: string; projectId: string; memberId: string }
  | { type: "addBooking"; at: string; booking: Booking }
  | { type: "updateBooking"; at: string; id: string; patch: Partial<Pick<Booking, "start" | "end" | "memberIds" | "equipmentIds">> }
  | { type: "removeBooking"; at: string; id: string }
  | { type: "addExpense"; at: string; expense: Expense }
  | { type: "removeExpense"; at: string; id: string }
  | { type: "toggleMaintenance"; equipmentId: string }
  | { type: "replace"; db: Db };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** A data change without its timestamp: what a screen or an approved agent proposal asks the store to do. */
export type Change = DistributiveOmit<Action, "at">;

function nextCode(projects: Project[]): string {
  const highest = projects.reduce((max, p) => Math.max(max, Number(p.code.replace(/\D/g, "")) || 0), 100);
  return `FW-${highest + 1}`;
}

function log(db: Db, projectId: string, at: string, text: string): Db {
  const entry = { id: `act-${at}-${db.activity.length}`, projectId, at, text };
  return { ...db, activity: [entry, ...db.activity] };
}

function memberName(db: Db, id: string | null): string {
  return db.members.find((m) => m.id === id)?.name ?? "Unassigned";
}

function stepDeliverable(d: Deliverable, step: DeliverableStep): Deliverable {
  switch (step) {
    case "send":
      return { ...d, status: "Client review", approval: "Pending" };
    case "changes":
      return { ...d, status: "In progress", approval: "Changes requested", revisions: d.revisions + 1 };
    case "approve":
      return { ...d, status: "Delivered", approval: "Approved" };
  }
}

const STEP_LOG: Record<DeliverableStep, string> = {
  send: "sent for client review",
  changes: "client requested changes",
  approve: "approved by client and delivered",
};

export function reducer(db: Db, action: Action): Db {
  switch (action.type) {
    case "createProject": {
      const p = action.project;
      const project: Project = {
        id: p.id,
        code: nextCode(db.projects),
        name: p.name,
        type: p.type,
        client: p.client,
        scope: p.scope,
        contractValue: p.contractValue,
        estimatedBudget: p.estimatedBudget,
        startDate: p.startDate,
        deadline: p.deadline,
        status: "Planning",
        team: [],
        createdAt: action.at,
      };
      const deliverables: Deliverable[] = p.deliverables.map((d) => ({
        ...d,
        projectId: p.id,
        status: "Not started",
        approval: "Not sent",
        revisions: 0,
      }));
      const next = { ...db, projects: [project, ...db.projects], deliverables: [...db.deliverables, ...deliverables] };
      return log(
        next,
        p.id,
        action.at,
        `Project created for ${p.client.name}: ${formatMoney(p.contractValue)} contract, ${deliverables.length} deliverables`,
      );
    }

    case "setProjectStatus": {
      const projects = db.projects.map((p) => (p.id === action.projectId ? { ...p, status: action.status } : p));
      return log({ ...db, projects }, action.projectId, action.at, `Project status changed to ${action.status}`);
    }

    case "addDeliverable": {
      const d: Deliverable = { ...action.deliverable, status: "Not started", approval: "Not sent", revisions: 0 };
      return log({ ...db, deliverables: [...db.deliverables, d] }, d.projectId, action.at, `Deliverable added: ${d.name}`);
    }

    case "updateDeliverable": {
      const before = db.deliverables.find((d) => d.id === action.id);
      if (!before) return db;
      const after: Deliverable = { ...before, ...action.patch };
      const deliverables = db.deliverables.map((d) => (d.id === action.id ? after : d));
      const changes: string[] = [];
      if (action.patch.status !== undefined && action.patch.status !== before.status) {
        changes.push(`status ${before.status} → ${action.patch.status as DeliverableStatus}`);
      }
      if (action.patch.ownerId !== undefined && action.patch.ownerId !== before.ownerId) {
        changes.push(`owner ${memberName(db, action.patch.ownerId)}`);
      }
      if (action.patch.dueDate !== undefined && action.patch.dueDate !== before.dueDate) {
        changes.push(`due date ${action.patch.dueDate}`);
      }
      if (changes.length === 0) return { ...db, deliverables };
      return log({ ...db, deliverables }, before.projectId, action.at, `${before.name}: ${changes.join(", ")}`);
    }

    case "deliverableStep": {
      const before = db.deliverables.find((d) => d.id === action.id);
      if (!before) return db;
      const deliverables = db.deliverables.map((d) => (d.id === action.id ? stepDeliverable(d, action.step) : d));
      return log({ ...db, deliverables }, before.projectId, action.at, `${before.name}: ${STEP_LOG[action.step]}`);
    }

    case "assignMember": {
      const project = db.projects.find((p) => p.id === action.projectId);
      if (!project || project.team.some((t) => t.memberId === action.memberId)) return db;
      const projects = db.projects.map((p) =>
        p.id === action.projectId ? { ...p, team: [...p.team, { memberId: action.memberId, role: action.role }] } : p,
      );
      return log(
        { ...db, projects },
        action.projectId,
        action.at,
        `${memberName(db, action.memberId)} assigned as ${action.role}`,
      );
    }

    case "unassignMember": {
      const projects = db.projects.map((p) =>
        p.id === action.projectId ? { ...p, team: p.team.filter((t) => t.memberId !== action.memberId) } : p,
      );
      return log({ ...db, projects }, action.projectId, action.at, `${memberName(db, action.memberId)} removed from the team`);
    }

    case "addBooking": {
      const b = action.booking;
      const span = b.start === b.end ? b.start : `${b.start} to ${b.end}`;
      return log({ ...db, bookings: [...db.bookings, b] }, b.projectId, action.at, `${b.kind} scheduled: ${b.title} (${span})`);
    }

    case "updateBooking": {
      const before = db.bookings.find((x) => x.id === action.id);
      if (!before) return db;
      const after: Booking = { ...before, ...action.patch };
      const bookings = db.bookings.map((x) => (x.id === action.id ? after : x));
      const span = after.start === after.end ? after.start : `${after.start} to ${after.end}`;
      const moved = after.start !== before.start || after.end !== before.end;
      return log({ ...db, bookings }, before.projectId, action.at, moved ? `Booking moved: ${before.title} (${span})` : `Booking updated: ${before.title}`);
    }

    case "removeBooking": {
      const b = db.bookings.find((x) => x.id === action.id);
      if (!b) return db;
      return log({ ...db, bookings: db.bookings.filter((x) => x.id !== action.id) }, b.projectId, action.at, `Booking removed: ${b.title}`);
    }

    case "addExpense": {
      const e = action.expense;
      return log(
        { ...db, expenses: [...db.expenses, e] },
        e.projectId,
        action.at,
        `Expense recorded: ${formatMoney(e.amount)} for ${e.category} (${e.description})`,
      );
    }

    case "removeExpense": {
      const e = db.expenses.find((x) => x.id === action.id);
      if (!e) return db;
      return log(
        { ...db, expenses: db.expenses.filter((x) => x.id !== action.id) },
        e.projectId,
        action.at,
        `Expense removed: ${formatMoney(e.amount)} (${e.description})`,
      );
    }

    case "toggleMaintenance":
      return {
        ...db,
        equipment: db.equipment.map((q) => (q.id === action.equipmentId ? { ...q, inMaintenance: !q.inMaintenance } : q)),
      };

    case "replace":
      return action.db;
  }
}
