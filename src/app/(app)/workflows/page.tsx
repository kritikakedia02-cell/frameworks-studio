"use client";

import { PAGE, SUB, TABLE, THEAD } from "@/components/ds";
import { ProposalCard } from "@/components/ai/proposal-card";
import { PageHeader } from "@/components/ui";
import { lessonKey, lessonsFrom, openLessons, type Lesson } from "@/lib/ai/learning";
import { useAi } from "@/lib/ai/store";
import type { Draft, Rule } from "@/lib/ai/types";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";

const toDraft = (l: Lesson): Draft => ({
  key: lessonKey(l),
  kind: "A studio rule",
  agent: "workflow",
  projectId: null,
  title: l.rule.title,
  why: l.effect,
  effect: { type: "rule", rule: l.rule },
});

/** What the studio has learned, what it now does differently, and how its people decide. */
export default function WorkflowsPage() {
  const { db } = useStore();
  const { ai } = useAi();
  const { can } = useSession();
  const seesMoney = can("finance.view");
  const lessons = lessonsFrom(db, ai).filter((l) => !l.finance || seesMoney);
  const open = openLessons(lessons, ai);
  const rules = seesMoney ? ai.rules : ai.rules.filter((r) => lessons.some((l) => l.rule.id === r.id));

  const kinds = [...new Set(ai.proposals.filter((p) => p.status !== "pending").map((p) => p.kind))].map((kind) => {
    const own = ai.proposals.filter((p) => p.kind === kind);
    return { kind, yes: own.filter((p) => p.status === "approved").length, no: own.filter((p) => p.status === "declined").length };
  });

  return (
    <div className={PAGE}>
      <PageHeader title="How the studio improves" subtitle="Patterns from finished work, client changes and your own decisions. A rule starts only when you approve it." />

      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="improvements">
          <h2 id="improvements" className="text-xl font-light tracking-tight">{open.length === 0 ? "No new improvements" : "Worth changing"}</h2>
          {open.length === 0 && <p className="mt-3 text-base-content/70">The agents look again whenever a project is delivered or a client asks for changes.</p>}
          <ul className="mt-2 divide-y divide-base-content/10">
            {open.map((l) => (
              <li key={l.rule.id} className="py-6">
                <h3 className="text-lg">{l.finding}</h3>
                <p className="mb-4 mt-1 text-base-content/70">{l.evidence} Based on {l.basis}.</p>
                <ProposalCard item={toDraft(l)} />
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-14">
          <section aria-labelledby="rules">
            <h2 id="rules" className="text-xl font-light tracking-tight">Rules in use</h2>
            {rules.length === 0 ? (
              <p className="mt-3 text-base-content/70">None yet. Approve an improvement and it appears here.</p>
            ) : (
              <ul className="mt-2 divide-y divide-base-content/10">
                {rules.map((r) => <RuleRow key={r.id} rule={r} now={lessons.find((l) => l.rule.id === r.id)?.measure} />)}
              </ul>
            )}
          </section>

          <section aria-labelledby="decisions">
            <h2 id="decisions" className="text-xl font-light tracking-tight">Your decisions</h2>
            {kinds.length === 0 ? (
              <p className="mt-3 text-base-content/70">Approvals and refusals are counted here. Suggestions you keep declining can be switched off.</p>
            ) : (
              <table className={`${TABLE} mt-3`}>
                <thead className={THEAD}><tr><th>Suggestion</th><th className="text-right">Approved</th><th className="text-right">Declined</th></tr></thead>
                <tbody>
                  {kinds.map((k) => <tr key={k.kind}><td>{k.kind}</td><td className="text-right tabular-nums">{k.yes}</td><td className="text-right tabular-nums">{k.no}</td></tr>)}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function RuleRow({ rule, now }: { rule: Rule; now?: string }) {
  const { approve } = useAi();
  const { can } = useSession();
  return (
    <li className="flex items-start justify-between gap-4 py-4">
      <div>
        <p>{rule.title}</p>
        <p className={SUB}>Approved by {rule.adoptedBy}, {formatDateTime(rule.adoptedAt)}</p>
        {rule.baseline && <p className={`${SUB} mt-1.5`}>Then: {rule.baseline}. Now: {now ?? "no longer happening"}.</p>}
      </div>
      {can("rules.manage") && (
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          aria-label={`Remove rule: ${rule.title}`}
          onClick={() =>
            approve({ key: `retire:${rule.id}:${rule.adoptedAt}`, kind: "Removing a rule", agent: "workflow", projectId: null, title: `Remove rule: ${rule.title}`, why: "You removed it from the Workflows screen.", effect: { type: "retireRule", ruleId: rule.id, title: rule.title } })
          }
        >
          Remove
        </button>
      )}
    </li>
  );
}
