import { BUDGET_RISK, compareBreakdown, isActive, projectFinancials, projectProgress } from "../calc";
import { formatPercent } from "../format";
import type { Db } from "../types";
import type { AiState, RuleSpec } from "./types";

/*
 * What the studio can learn from its own history. Every lesson states how much history is behind it,
 * and nothing changes until a person adopts it as a rule. Lessons are recomputed from the records,
 * so a newly finished project changes them without anyone asking.
 */

export interface Lesson {
  rule: RuleSpec;
  /** The pattern in the records. */
  finding: string;
  evidence: string;
  /** What adopting the rule changes in the app. */
  effect: string;
  /** How many records support it, in words. */
  basis: string;
  /** The same measurement today, compared with Rule.baseline once adopted. */
  measure: string;
  finance: boolean;
}

export const RULE = { budgetBuffer: "budget-buffer", budgetWarning: "budget-warning", reviewLead: "review-lead" } as const;

/** A command asked this many times is worth a shortcut. */
const REPEATS = 3;
/** Declining one kind of suggestion this many times, and never approving it, means it is not wanted. */
const DECLINES = 2;

export const normalise = (command: string) => command.trim().toLowerCase().replace(/[?.!\s]+$/, "").replace(/\s+/g, " ");

export function ruleValue(ai: Pick<AiState, "rules">, id: string): number | undefined {
  return ai.rules.find((r) => r.id === id)?.value;
}

export function isMuted(ai: Pick<AiState, "rules">, kind: string): boolean {
  return ai.rules.some((r) => r.id === `mute:${kind}`);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function lessonsFrom(db: Db, ai: AiState): Lesson[] {
  const lessons: Lesson[] = [];

  /* Delivered projects that cost more than their estimate */
  const delivered = db.projects.filter((p) => p.status === "Delivered" && p.estimatedBudget > 0);
  const over = delivered.map((p) => ({ p, f: projectFinancials(p, db.expenses) })).filter(({ f }) => f.overrun > 0);
  if (over.length > 0) {
    const average = over.reduce((sum, { f }) => sum + f.overrun / f.estimated, 0) / over.length;
    const buffer = Math.ceil(average * 100);
    const ids = new Set(over.map(({ p }) => p.id));
    const driver = compareBreakdown(db.expenses.filter((e) => ids.has(e.projectId)), db.expenses.filter((e) => !ids.has(e.projectId))).sort((a, b) => b.gap - a.gap)[0];
    const measure = `${over.length} of ${delivered.length} delivered over budget`;
    lessons.push({
      rule: { id: RULE.budgetBuffer, title: `Add a ${buffer}% buffer to new project budgets`, value: buffer, baseline: measure },
      finding: `Finished projects run over their estimate by ${formatPercent(average)}.`,
      evidence: driver && driver.gap > 0 ? `${driver.category} was ${formatPercent(driver.share)} of spend on those projects, against ${formatPercent(driver.otherShare)} elsewhere.` : `${over.map(({ p }) => p.name).join(", ")}.`,
      effect: "The New project form suggests the budget with this buffer added.",
      basis: plural(delivered.length, "delivered project"),
      measure,
      finance: true,
    });
  }

  /* Open projects that have nearly spent the budget with work left */
  const ahead = db.projects.filter(isActive).filter((p) => projectFinancials(p, db.expenses).budgetUsed >= BUDGET_RISK && projectProgress(p.id, db.deliverables).ratio < 0.8);
  if (ahead.length > 0) {
    const measure = `${plural(ahead.length, "open project")} at ${formatPercent(BUDGET_RISK)} with work left`;
    lessons.push({
      rule: { id: RULE.budgetWarning, title: "Warn at 75% of budget, not 90%", value: 75, baseline: measure },
      finding: "Budget warnings arrive when most of the money is gone.",
      evidence: ahead.map((p) => `${p.client.name}: ${formatPercent(projectFinancials(p, db.expenses).budgetUsed)} spent, ${formatPercent(projectProgress(p.id, db.deliverables).ratio)} done`).join(". ") + ".",
      effect: "The Finance agent raises a project in your briefing from 75% spent.",
      basis: plural(ahead.length, "open project"),
      measure,
      finance: true,
    });
  }

  /* How often clients ask for changes */
  const sent = db.deliverables.filter((d) => d.approval !== "Not sent");
  const revised = sent.filter((d) => d.revisions > 0);
  if (sent.length >= 4 && revised.length / sent.length >= 0.4) {
    const rounds = sent.reduce((sum, d) => sum + d.revisions, 0) / sent.length;
    // Two days for each round a client usually asks for, and one to send it.
    const lead = Math.max(2, Math.ceil(rounds * 2) + 1);
    const measure = `${formatPercent(revised.length / sent.length)} of reviewed videos needed changes`;
    lessons.push({
      rule: { id: RULE.reviewLead, title: `Send work for review ${lead} days before it is due`, value: lead, baseline: measure },
      finding: "Most work needs at least one round of client changes.",
      evidence: `${revised.length} of ${sent.length} reviewed deliverables came back, ${rounds.toFixed(1)} rounds each on average.`,
      effect: `The Production agent flags work that has not been sent ${lead} days before its due date.`,
      basis: plural(sent.length, "reviewed deliverable"),
      measure,
      finance: false,
    });
  }

  /* Requests people type again and again */
  const asked = new Map<string, { command: string; count: number; finance: boolean }>();
  for (const run of ai.runs) {
    const key = normalise(run.command);
    const entry = asked.get(key) ?? { command: run.command, count: 0, finance: false };
    entry.count++;
    entry.finance ||= run.finance;
    asked.set(key, entry);
  }
  for (const [key, { command, count, finance }] of asked) {
    if (count < REPEATS) continue;
    lessons.push({
      rule: { id: `shortcut:${key}`, title: `Save "${command}" as a shortcut`, command },
      finding: "You ask for the same thing often.",
      evidence: `"${command}" was asked ${count} times.`,
      effect: "It appears under the command box, one click away.",
      basis: plural(count, "request"),
      measure: "",
      finance,
    });
  }

  /* Suggestions people keep turning down */
  const kinds = new Map<string, { yes: number; no: number }>();
  for (const p of ai.proposals) {
    if (p.status === "pending") continue;
    const entry = kinds.get(p.kind) ?? { yes: 0, no: 0 };
    if (p.status === "approved") entry.yes++;
    else entry.no++;
    kinds.set(p.kind, entry);
  }
  for (const [kind, { yes, no }] of kinds) {
    if (no < DECLINES || yes > 0) continue;
    lessons.push({
      rule: { id: `mute:${kind}`, title: `Stop suggesting: ${kind.toLowerCase()}`, kind },
      finding: "You turn down this kind of suggestion.",
      evidence: `Declined ${no} times, approved never.`,
      effect: "Agents stop putting it in your briefing. You can still ask for it.",
      basis: plural(no, "decision"),
      measure: "",
      finance: false,
    });
  }

  return lessons;
}

/** Lessons worth showing: not adopted yet, or adopted with a value the records no longer support. */
export function openLessons(lessons: Lesson[], ai: AiState): Lesson[] {
  return lessons.filter((l) => {
    const adopted = ai.rules.find((r) => r.id === l.rule.id);
    if (adopted) return adopted.value !== l.rule.value;
    return !ai.proposals.some((p) => p.key === lessonKey(l) && p.status === "declined");
  });
}

/** Includes the value, so a declined lesson comes back only when the evidence changes it. */
export function lessonKey(l: Lesson): string {
  return `rule:${l.rule.id}:${l.rule.value ?? ""}`;
}
