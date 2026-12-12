import { addDays, daysBetween, formatMoney, formatPercent, formatShortDate, TODAY } from "./format";
import {
  EXPENSE_CATEGORIES,
  type Booking,
  type Db,
  type Deliverable,
  type DeliverableStatus,
  type ExpenseCategory,
  type Expense,
  type IsoDate,
  type Paise,
  type Project,
} from "./types";

/* ---------- Deliverable progress ---------- */

/** How far a deliverable counts toward its project's progress. */
export const STATUS_WEIGHT: Record<DeliverableStatus, number> = {
  "Not started": 0,
  "In progress": 0.4,
  Editing: 0.6,
  "Client review": 0.75,
  Approved: 0.9,
  Delivered: 1,
};

export interface Progress {
  ratio: number;
  delivered: number;
  total: number;
}

export function progressOf(deliverables: Deliverable[]): Progress {
  const total = deliverables.length;
  if (total === 0) return { ratio: 0, delivered: 0, total: 0 };
  const weighted = deliverables.reduce((sum, d) => sum + STATUS_WEIGHT[d.status], 0);
  const delivered = deliverables.filter((d) => d.status === "Delivered").length;
  return { ratio: weighted / total, delivered, total };
}

export interface DeliverableCounts {
  total: number;
  delivered: number;
  /** In progress or in client review: work has started and is not delivered. */
  inProgress: number;
  notStarted: number;
}

/** The one deliverable count every screen shows, so the numbers always agree. */
export function deliverableCounts(deliverables: Deliverable[]): DeliverableCounts {
  const delivered = deliverables.filter((d) => d.status === "Delivered").length;
  const notStarted = deliverables.filter((d) => d.status === "Not started").length;
  return { total: deliverables.length, delivered, inProgress: deliverables.length - delivered - notStarted, notStarted };
}

export function projectProgress(projectId: string, deliverables: Deliverable[]): Progress {
  return progressOf(deliverables.filter((d) => d.projectId === projectId));
}

/* ---------- Project state ---------- */

export function isActive(project: Project): boolean {
  return project.status !== "Delivered" && project.status !== "On hold";
}

export function isOverdue(project: Project, today: IsoDate = TODAY): boolean {
  return project.status !== "Delivered" && project.deadline < today;
}

export function isDeliverableOverdue(d: Deliverable, today: IsoDate = TODAY): boolean {
  return d.status !== "Delivered" && d.dueDate < today;
}

/* ---------- Money ---------- */

/**
 * Revenue is recognized when a project is delivered (completed-contract method). The prototype
 * has no invoices, so delivery is the only reliable signal. Until then, profit is a forecast.
 */
export interface Financials {
  /** Contracted revenue: the signed contract value. */
  contract: Paise;
  /** Recognized revenue: the contract value once the project is delivered, else 0. */
  recognized: Paise;
  /** The estimated budget agreed at creation. */
  estimated: Paise;
  /** Current expenses: everything recorded so far. */
  actual: Paise;
  /** Forecast expenses at completion: delivered projects are final; open ones spend at least their estimate. */
  forecastExpenses: Paise;
  /** Estimated budget minus actual spend. Negative means over budget. */
  remainingBudget: Paise;
  /** Actual spend above the estimate. Zero when within budget. */
  overrun: Paise;
  /** Current expenses ÷ estimated budget. */
  budgetUsed: number;
  /** Current profit before overheads: contracted revenue − current expenses. */
  profit: Paise;
  /** Project margin: current profit ÷ contracted revenue. */
  margin: number;
  /** Forecast project profit: contracted revenue − forecast expenses. */
  forecastProfit: Paise;
  /** Forecast profit ÷ contracted revenue. */
  forecastMargin: number;
  /** Realized profit: recognized revenue − current expenses, on delivered projects only. */
  realizedProfit: Paise;
  /** Realized profit ÷ recognized revenue. */
  realizedMargin: number;
}

function ratio(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

export function sumExpenses(expenses: Expense[]): Paise {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

/** Fills in the ratios. The money fields must already be totals. */
function withRatios(f: Omit<Financials, "budgetUsed" | "margin" | "forecastMargin" | "remainingBudget" | "realizedMargin">): Financials {
  return {
    ...f,
    remainingBudget: f.estimated - f.actual,
    budgetUsed: ratio(f.actual, f.estimated),
    margin: ratio(f.profit, f.contract),
    forecastMargin: ratio(f.forecastProfit, f.contract),
    realizedMargin: ratio(f.realizedProfit, f.recognized),
  };
}

export function projectFinancials(project: Project, expenses: Expense[]): Financials {
  const actual = sumExpenses(expenses.filter((e) => e.projectId === project.id));
  const delivered = project.status === "Delivered";
  const forecastExpenses = delivered ? actual : Math.max(project.estimatedBudget, actual);
  return withRatios({
    contract: project.contractValue,
    recognized: delivered ? project.contractValue : 0,
    estimated: project.estimatedBudget,
    actual,
    forecastExpenses,
    overrun: Math.max(0, actual - project.estimatedBudget),
    profit: project.contractValue - actual,
    forecastProfit: project.contractValue - forecastExpenses,
    realizedProfit: delivered ? project.contractValue - actual : 0,
  });
}

/**
 * Totals over a set of projects: the sum of each project's own figures, so every total
 * reconciles with the project rows. Margins are weighted by contract value.
 */
export function portfolioFinancials(projects: Project[], expenses: Expense[]): Financials {
  const rows = projects.map((p) => projectFinancials(p, expenses));
  const sum = (key: "contract" | "recognized" | "estimated" | "actual" | "forecastExpenses" | "overrun" | "profit" | "forecastProfit" | "realizedProfit") =>
    rows.reduce((total, f) => total + f[key], 0);
  return withRatios({
    contract: sum("contract"),
    recognized: sum("recognized"),
    estimated: sum("estimated"),
    actual: sum("actual"),
    forecastExpenses: sum("forecastExpenses"),
    overrun: sum("overrun"),
    profit: sum("profit"),
    forecastProfit: sum("forecastProfit"),
    realizedProfit: sum("realizedProfit"),
  });
}

export interface BreakdownRow {
  category: ExpenseCategory;
  amount: Paise;
  share: number;
}

/** Spend per category, largest first. Categories with no spend are left out. */
export function expenseBreakdown(expenses: Expense[]): BreakdownRow[] {
  const total = sumExpenses(expenses);
  return EXPENSE_CATEGORIES.map((category) => {
    const amount = sumExpenses(expenses.filter((e) => e.category === category));
    return { category, amount, share: ratio(amount, total) };
  })
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

export interface ComparedRow extends BreakdownRow {
  /** The same category's share of spend in the comparison set. */
  otherShare: number;
  /** share − otherShare. A large positive gap points at a likely cause of an overrun. */
  gap: number;
}

/** Each category's share of `selected` spend against its share of `others` spend. */
export function compareBreakdown(selected: Expense[], others: Expense[]): ComparedRow[] {
  const otherTotal = sumExpenses(others);
  return expenseBreakdown(selected).map((row) => {
    const otherShare = ratio(sumExpenses(others.filter((e) => e.category === row.category)), otherTotal);
    return { ...row, otherShare, gap: row.share - otherShare };
  });
}

/* ---------- Schedule and resources ---------- */

export function covers(booking: Pick<Booking, "start" | "end">, day: IsoDate): boolean {
  return booking.start <= day && day <= booking.end;
}

function overlaps(a: Pick<Booking, "start" | "end">, b: Pick<Booking, "start" | "end">): boolean {
  return a.start <= b.end && b.start <= a.end;
}

export interface Conflict {
  resourceType: "member" | "equipment";
  resourceId: string;
  first: Booking;
  second: Booking;
  from: IsoDate;
  to: IsoDate;
}

function conflictBetween(a: Booking, b: Booking): Conflict[] {
  if (!overlaps(a, b)) return [];
  const from = a.start > b.start ? a.start : b.start;
  const to = a.end < b.end ? a.end : b.end;
  const found: Conflict[] = [];
  for (const id of a.memberIds) {
    if (b.memberIds.includes(id)) found.push({ resourceType: "member", resourceId: id, first: a, second: b, from, to });
  }
  for (const id of a.equipmentIds) {
    if (b.equipmentIds.includes(id)) found.push({ resourceType: "equipment", resourceId: id, first: a, second: b, from, to });
  }
  return found;
}

/** Every pair of bookings that holds the same person or kit on an overlapping day. */
export function findConflicts(bookings: Booking[]): Conflict[] {
  const found: Conflict[] = [];
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      found.push(...conflictBetween(bookings[i], bookings[j]));
    }
  }
  return found;
}

/** Conflicts a booking would create if it were saved. Used to warn while the form is open. */
export function conflictsFor(draft: Booking, bookings: Booking[]): Conflict[] {
  return bookings.filter((b) => b.id !== draft.id).flatMap((b) => conflictBetween(draft, b));
}

export function bookingsForMember(memberId: string, bookings: Booking[]): Booking[] {
  return bookings.filter((b) => b.memberIds.includes(memberId));
}

export function bookingsForEquipment(equipmentId: string, bookings: Booking[]): Booking[] {
  return bookings.filter((b) => b.equipmentIds.includes(equipmentId));
}

/** The booking holding a resource on `day`, if any. */
export function bookingOn(resourceBookings: Booking[], day: IsoDate = TODAY): Booking | undefined {
  return resourceBookings.find((b) => covers(b, day));
}

/** The next booking that has not ended yet, by start date. */
export function nextBooking(resourceBookings: Booking[], today: IsoDate = TODAY): Booking | undefined {
  return resourceBookings
    .filter((b) => b.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
}

/** Conflicts that have not ended yet and start within `days` of today. */
export function upcomingConflicts(bookings: Booking[], days: number, today: IsoDate = TODAY): Conflict[] {
  const horizon = addDays(today, days);
  return findConflicts(bookings)
    .filter((c) => c.to >= today && c.from <= horizon)
    .sort((a, b) => a.from.localeCompare(b.from));
}

/* ---------- Needs attention ---------- */

/** Spend at or above this share of the estimate puts a project at risk. */
export const BUDGET_RISK = 0.9;
/** A deadline this close, with work still open, needs attention. */
export const DEADLINE_RISK_DAYS = 7;

export type AttentionCategory = "Production" | "Delivery" | "Financial";

export interface AttentionReason {
  label: string;
  severity: "high" | "medium";
  category: AttentionCategory;
  /** For a resource conflict: the clashes it refers to, so the screen can link to each. */
  conflicts?: Conflict[];
}

/** Why a project needs the owner today. Empty when it does not. High severity first. */
export function attentionFor(project: Project, db: Db, today: IsoDate = TODAY): AttentionReason[] {
  const reasons: AttentionReason[] = [];
  const f = projectFinancials(project, db.expenses);
  const own = db.deliverables.filter((d) => d.projectId === project.id);
  const open = project.status !== "Delivered";

  if (isOverdue(project, today)) reasons.push({ label: "Past deadline", severity: "high", category: "Delivery" });
  if (f.actual > f.estimated) {
    reasons.push({ label: `Over budget by ${formatMoney(f.actual - f.estimated)}`, severity: "high", category: "Financial" });
  } else if (open && f.budgetUsed >= BUDGET_RISK) {
    reasons.push({ label: `${formatPercent(f.budgetUsed)} of budget used`, severity: "medium", category: "Financial" });
  }

  const late = own.filter((d) => isDeliverableOverdue(d, today)).length;
  if (late > 0) reasons.push({ label: `${late} ${late === 1 ? "deliverable" : "deliverables"} overdue`, severity: "high", category: "Delivery" });

  const ownBookings = db.bookings.filter((b) => b.projectId === project.id);
  const clashes = upcomingConflicts(db.bookings, 14, today).filter((c) => ownBookings.some((b) => b.id === c.first.id || b.id === c.second.id));
  if (clashes.length > 0) reasons.push({ label: `Resource conflict on ${formatShortDate(clashes[0].from)}`, severity: "high", category: "Production", conflicts: clashes });

  const daysLeft = daysBetween(today, project.deadline);
  const progress = progressOf(own);
  if (open && !isOverdue(project, today) && daysLeft <= DEADLINE_RISK_DAYS && progress.ratio < 1) {
    reasons.push({ label: `Due in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}, ${formatPercent(progress.ratio)} done`, severity: "medium", category: "Delivery" });
  }

  const changes = own.filter((d) => d.approval === "Changes requested").length;
  if (open && changes > 0) reasons.push({ label: `Client changes on ${changes} ${changes === 1 ? "deliverable" : "deliverables"}`, severity: "medium", category: "Delivery" });

  return reasons.sort((a, b) => Number(b.severity === "high") - Number(a.severity === "high"));
}

/** Projects that need attention, the most urgent first. */
export function projectsNeedingAttention(db: Db, today: IsoDate = TODAY) {
  return db.projects
    .map((project) => ({ project, reasons: attentionFor(project, db, today) }))
    .filter((row) => row.reasons.length > 0)
    .sort(
      (a, b) =>
        b.reasons.filter((r) => r.severity === "high").length - a.reasons.filter((r) => r.severity === "high").length ||
        // Open projects can still be acted on, so they rank above delivered ones.
        Number(a.project.status === "Delivered") - Number(b.project.status === "Delivered") ||
        a.project.deadline.localeCompare(b.project.deadline),
    );
}
