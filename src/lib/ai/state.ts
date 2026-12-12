import { capabilityFor, type Capability, type Role } from "../roles";
import type { AiState, Effect, LogEntry, Memory, Proposal, Rule, RuleSpec, Run } from "./types";

/** Old runs are dropped past this many, so browser storage cannot fill up. The log keeps more. */
const MAX_RUNS = 60;
const MAX_LOG = 500;

export type AiAction =
  | { type: "ran"; run: Run; proposals: Proposal[]; memories: Memory[]; log: LogEntry[] }
  | { type: "decided"; proposal: Proposal; memory: Memory; log: LogEntry }
  | { type: "link"; id: string; verdict: "confirmed" | "rejected" | null; log: LogEntry }
  | { type: "forget"; id: string; log: LogEntry }
  | { type: "remember"; memory: Memory; log: LogEntry }
  | { type: "replace"; state: AiState };

function adopt(rules: Rule[], spec: RuleSpec, at: string, by: Role): Rule[] {
  return [...rules.filter((r) => r.id !== spec.id), { ...spec, adoptedAt: at, adoptedBy: by }];
}

/** Pure: ids and times arrive with the action. Data changes go through the studio reducer, not here. */
export function aiReducer(state: AiState, action: AiAction): AiState {
  switch (action.type) {
    case "ran":
      return {
        ...state,
        runs: [action.run, ...state.runs].slice(0, MAX_RUNS),
        proposals: [...action.proposals, ...state.proposals],
        memories: [...action.memories, ...state.memories],
        log: [...action.log, ...state.log].slice(0, MAX_LOG),
      };

    case "decided": {
      const p = action.proposal;
      const known = state.proposals.some((x) => x.id === p.id);
      const proposals = known ? state.proposals.map((x) => (x.id === p.id ? p : x)) : [p, ...state.proposals];
      let rules = state.rules;
      if (p.status === "approved" && p.decidedAt && p.decidedBy) {
        if (p.effect.type === "rule") rules = adopt(rules, p.effect.rule, p.decidedAt, p.decidedBy);
        if (p.effect.type === "retireRule") {
          const { ruleId } = p.effect;
          rules = rules.filter((r) => r.id !== ruleId);
        }
      }
      return { ...state, proposals, rules, memories: [action.memory, ...state.memories], log: [action.log, ...state.log].slice(0, MAX_LOG) };
    }

    case "link": {
      const links = { ...state.links };
      if (action.verdict) links[action.id] = action.verdict;
      else delete links[action.id];
      return { ...state, links, log: [action.log, ...state.log].slice(0, MAX_LOG) };
    }

    case "forget":
      return { ...state, memories: state.memories.filter((m) => m.id !== action.id), log: [action.log, ...state.log].slice(0, MAX_LOG) };

    case "remember":
      return { ...state, memories: [action.memory, ...state.memories], log: [action.log, ...state.log].slice(0, MAX_LOG) };

    case "replace":
      return action.state;
  }
}

export function capabilityOf(effect: Effect): Capability {
  switch (effect.type) {
    case "change":
      return capabilityFor(effect.change.type);
    case "message":
      return "message.send";
    case "rule":
    case "retireRule":
      return "rules.manage";
  }
}

/** Rupee signs or money words mark text that roles without finance access must not read. */
export function mentionsMoney(text: string): boolean {
  return /₹|\brs\.?\b|\b(budget|profit|margin|contract value|rupees?|lakhs?|invoice|fees?|rates?|paid|payments?|spend|spent|costs?)\b/i.test(text);
}

/** Agent state for a role that cannot see money: anything with a figure in it is left out. */
export function visibleAi(state: AiState, seesMoney: boolean): AiState {
  if (seesMoney) return state;
  return {
    ...state,
    runs: state.runs.filter((r) => !r.finance),
    proposals: state.proposals.filter((p) => !p.finance),
    memories: state.memories.filter((m) => !m.finance),
    log: state.log.filter((l) => !l.finance),
  };
}
