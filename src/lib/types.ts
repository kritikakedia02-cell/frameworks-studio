/** Money is always integer paise. Convert to rupees only at the display edge. */
export type Paise = number;

/** A calendar day in Asia/Kolkata, written YYYY-MM-DD. */
export type IsoDate = string;

export const PROJECT_STATUSES = [
  "Planning",
  "Pre-production",
  "Production",
  "Post-production",
  "Delivered",
  "On hold",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const DELIVERABLE_STATUSES = ["Not started", "In progress", "Editing", "Client review", "Approved", "Delivered"] as const;
export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number];

/**
 * Statuses the team sets by hand while the work is in-house. Client review, Approved and Delivered
 * are reached only through the review steps, so client approval cannot be skipped.
 */
export const WORK_STATUSES = ["Not started", "In progress", "Editing"] as const satisfies readonly DeliverableStatus[];

export function isWorkStatus(status: DeliverableStatus): boolean {
  return (WORK_STATUSES as readonly DeliverableStatus[]).includes(status);
}

export const APPROVALS = ["Not sent", "Pending", "Changes requested", "Approved"] as const;
export type Approval = (typeof APPROVALS)[number];

export const BOOKING_KINDS = ["Shoot", "Recce", "Edit", "Voice-over", "Review"] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];

export const EXPENSE_CATEGORIES = [
  "Crew & freelancers",
  "Equipment rental",
  "Location",
  "Travel & food",
  "Post-production",
  "Props & set",
  "Miscellaneous",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Client {
  name: string;
  contactName: string;
  email: string;
  phone: string;
}

export interface TeamAssignment {
  memberId: string;
  role: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  type: string;
  client: Client;
  scope: string;
  contractValue: Paise;
  estimatedBudget: Paise;
  startDate: IsoDate;
  deadline: IsoDate;
  status: ProjectStatus;
  team: TeamAssignment[];
  createdAt: string;
}

export interface Deliverable {
  id: string;
  projectId: string;
  name: string;
  ownerId: string | null;
  dueDate: IsoDate;
  status: DeliverableStatus;
  approval: Approval;
  revisions: number;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  kind: "Team" | "Freelancer";
  dayRate: Paise | null;
  phone: string;
}

export interface Equipment {
  id: string;
  name: string;
  category: string;
  inMaintenance: boolean;
}

export interface Booking {
  id: string;
  projectId: string;
  title: string;
  kind: BookingKind;
  start: IsoDate;
  end: IsoDate;
  location: string;
  memberIds: string[];
  equipmentIds: string[];
}

export interface Expense {
  id: string;
  projectId: string;
  date: IsoDate;
  category: ExpenseCategory;
  description: string;
  paidTo: string;
  amount: Paise;
}

/** Who is using the demo. Roles decide what each person may see (owner, producer, crew). */
export const ROLES = ["Owner", "Producer", "Crew"] as const;
export type Role = (typeof ROLES)[number];

/** The person behind a change: a team member acting in a role. */
export interface Actor {
  memberId: string;
  role: Role;
}

export interface Activity {
  id: string;
  projectId: string;
  at: string;
  text: string;
  /** Who made the change. Missing only in data saved before decision history existed. */
  actorId?: string;
  role?: Role;
  /** Why, when the change was a judgment call (for example, booking a clash anyway). */
  reason?: string;
}

export interface Db {
  projects: Project[];
  deliverables: Deliverable[];
  members: Member[];
  equipment: Equipment[];
  bookings: Booking[];
  expenses: Expense[];
  activity: Activity[];
}
