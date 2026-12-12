import type { Change } from "../reducer";
import type { Capability, Role } from "../roles";

/* ---------- Agents ---------- */

/** The central orchestrator and its five specialists. Every workspace (project) also has its own agent. */
export const AGENTS = {
  orchestrator: { name: "Orchestrator", job: "Reads each request and decides which agents work on it" },
  production: { name: "Production", job: "Projects, deliverables, deadlines and client reviews" },
  people: { name: "People", job: "Crew availability, assignments and workload" },
  equipment: { name: "Equipment", job: "Kit availability, maintenance and suppliers" },
  finance: { name: "Finance", job: "Budgets, spend, margins and payments made" },
  workflow: { name: "Workflow", job: "Bottlenecks, lessons from past work and studio rules" },
} as const;
export type AgentId = keyof typeof AGENTS;

/* ---------- What agents may ask for ---------- */

export interface RuleSpec {
  /** One rule per id. Adopting a new value for the same id replaces the old one. */
  id: string;
  title: string;
  /** The number the rule applies: a percentage or a count of days. */
  value?: number;
  /** For saved shortcuts: the command to run. */
  command?: string;
  /** For muted suggestions: the kind of suggestion to stop making. */
  kind?: string;
  /** What was measured when the rule was adopted, so the Workflows screen can show before and after. */
  baseline?: string;
}

export interface Rule extends RuleSpec {
  adoptedAt: string;
  adoptedBy: Role;
}

export type Effect =
  | { type: "change"; change: Change }
  | { type: "message"; to: string; subject: string; body: string }
  | { type: "rule"; rule: RuleSpec }
  | { type: "retireRule"; ruleId: string; title: string };

/** Something an agent wants to do. Nothing happens until a person approves it. */
export interface Draft {
  /** Stable across re-computation, so a declined suggestion stays declined. */
  key: string;
  kind: string;
  agent: AgentId;
  projectId: string | null;
  title: string;
  why: string;
  effect: Effect;
}

export interface Proposal extends Draft {
  id: string;
  at: string;
  status: "pending" | "approved" | "declined";
  decidedAt?: string;
  decidedBy?: Role;
  finance: boolean;
}

/** A draft from the briefing has no decision yet; a proposal has been recorded. */
export function isProposal(item: Draft | Proposal): item is Proposal {
  return "status" in item;
}

/* ---------- Runs, memory and the log ---------- */

export interface Step {
  agent: AgentId;
  did: string;
  why: string;
}

export interface Line {
  text: string;
  sub?: string;
  href?: string;
  tone?: "good" | "warn" | "bad";
}

/** One request and everything the agents did with it. */
export interface Run {
  id: string;
  at: string;
  command: string;
  scope: string | null;
  engine: "demo" | "model";
  steps: Step[];
  answer: string;
  lines: Line[];
  proposalIds: string[];
  /** Other requests that would make sense next, or the choices when the agent needs an answer. */
  next: string[];
  /** Projects the run was about, so "it" in the next request can be understood. */
  projectId: string | null;
  /** True when money appears in it. Roles that cannot see money do not see the run. */
  finance: boolean;
}

export interface Memory {
  id: string;
  at: string;
  /** null = the whole organisation. */
  projectId: string | null;
  text: string;
  source: "told" | "decision";
  finance: boolean;
}

/** Append-only. One entry for everything an agent did or a person decided. */
export interface LogEntry {
  id: string;
  at: string;
  agent: AgentId;
  by: Role;
  kind: "request" | "proposal" | "decision" | "memory" | "connection" | "rule";
  title: string;
  why: string;
  projectId: string | null;
  finance: boolean;
  /** For requests: the run that answered it, with every step the agents took. */
  runId?: string;
}

export interface AiState {
  runs: Run[];
  proposals: Proposal[];
  memories: Memory[];
  /** What people said about inferred connections. */
  links: Record<string, "confirmed" | "rejected">;
  rules: Rule[];
  log: LogEntry[];
}

export const EMPTY_AI: AiState = { runs: [], proposals: [], memories: [], links: {}, rules: [], log: [] };

/** The permission a proposal needs: the same one as doing it by hand. */
export type { Capability };
