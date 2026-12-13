"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compareBreakdown, expenseBreakdown, isActive, portfolioFinancials, projectFinancials } from "@/lib/calc";
import { formatDate, formatMoney, formatPercent } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Project } from "@/lib/types";
import { Kpi, PageHeader, Pill, ProgressBar, ProjectStatusPill } from "@/components/ui";
import { ProjectThumb } from "@/components/production";
import { CARD, CARD_HEAD, CARD_TITLE, EMPTY, PAGE, ROW_LINK, SUB, TABLE, THEAD } from "@/components/ds";

/** A category this many points above its share elsewhere is a likely cause of an overrun. */
const NOTABLE_GAP_POINTS = 5;

/** Percentage points between two shares, from the rounded values shown, so the sum the reader does matches. */
function points(share: number, other: number): number {
  return Math.round(share * 100) - Math.round(other * 100);
}

export default function FinancialsPage() {
  const { db } = useStore();
  const { project } = useLookups();
  const router = useRouter();
  const [scope, setScope] = useState("all");

  const overBudgetIds = new Set(db.projects.filter((p) => projectFinancials(p, db.expenses).overrun > 0).map((p) => p.id));
  const inScope = (p: Project) =>
    scope === "all" ? true : scope === "active" ? isActive(p) : scope === "over" ? overBudgetIds.has(p.id) : p.id === scope;

  const projects = db.projects.filter(inScope);
  const rows = projects
    .map((p) => ({ p, f: projectFinancials(p, db.expenses) }))
    .sort((a, b) => b.f.budgetUsed - a.f.budgetUsed);
  const ids = new Set(projects.map((p) => p.id));
  const expenses = db.expenses.filter((e) => ids.has(e.projectId));
  const others = db.expenses.filter((e) => !ids.has(e.projectId));
  const totals = portfolioFinancials(projects, db.expenses);
  const delivered = projects.filter((p) => p.status === "Delivered").length;
  // Comparing against the rest of the studio only means something when the selection is a subset.
  const compared = others.length > 0 ? compareBreakdown(expenses, others) : null;
  const breakdown = compared ?? expenseBreakdown(expenses).map((row) => ({ ...row, otherShare: 0, gap: 0 }));
  const recent = [...expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  const overruns = db.projects
    .filter((p) => overBudgetIds.has(p.id))
    .map((p) => {
      const f = projectFinancials(p, db.expenses);
      const own = db.expenses.filter((e) => e.projectId === p.id);
      const cause = compareBreakdown(own, db.expenses.filter((e) => e.projectId !== p.id)).sort((a, b) => b.gap - a.gap)[0];
      return { p, f, cause };
    });

  return (
    <div className={PAGE}>
      <PageHeader
        title="Financials"
        actions={
          <select className="select select-sm w-auto max-w-64" aria-label="Show figures for" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">All projects</option>
            <option value="active">Active projects</option>
            <option value="over" disabled={overBudgetIds.size === 0}>Over-budget projects ({overBudgetIds.size})</option>
            <optgroup label="One project">
              {db.projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>)}
            </optgroup>
          </select>
        }
      />

      {overruns.length > 0 && (
        <div className="alert alert-error alert-soft items-start border border-error/40" role="status">
          <div>
            <strong>
              {overruns.length} {overruns.length === 1 ? "project is" : "projects are"} over the estimated budget.
            </strong>
            <ul className="ml-5 mt-1 list-disc">
              {overruns.map(({ p, f, cause }) => (
                <li key={p.id}>
                  <button type="button" className="link font-semibold text-base-content" onClick={() => setScope(p.id)}>{p.name}</button> ({p.client.name}) is over by{" "}
                  {formatMoney(f.overrun)}: {formatPercent(f.budgetUsed)} of {formatMoney(f.estimated)}.
                  {cause && cause.gap > 0 && (
                    <> {cause.category} is {formatPercent(cause.share)} of its spend, against {formatPercent(cause.otherShare)} on other projects.</>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-3">
        {[
          { label: "Signed", value: totals.contract },
          { label: "Spent so far", value: totals.actual },
          { label: "Expected profit", value: totals.forecastProfit },
        ].map((x) => (
          <div key={x.label}>
            <dt className="text-base-content/70">{x.label}</dt>
            <dd className={`mt-1 text-[40px] font-light leading-none tracking-[-0.03em] tabular-nums ${x.value < 0 ? "text-error" : ""}`}>{formatMoney(x.value)}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="budgets">
        <h2 id="budgets" className="text-2xl font-medium tracking-tight">Budget used</h2>
        <ul className="mt-3 divide-y divide-base-content/10">
          {rows.map(({ p, f }) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}?tab=expenses`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-2 py-4 hover:text-primary sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_3.5rem]">
                <span className="font-medium">{p.name}</span>
                <span className="order-last col-span-2 h-1.5 overflow-hidden rounded-full bg-base-300 sm:order-none sm:col-span-1" aria-hidden="true">
                  <span className={`block h-full rounded-full ${f.overrun > 0 ? "bg-error" : "bg-base-content"}`} style={{ width: `${Math.min(100, f.budgetUsed * 100)}%` }} />
                </span>
                <span className={`text-right tabular-nums ${f.overrun > 0 ? "text-error" : ""}`}>{formatPercent(f.budgetUsed)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <p className={EMPTY}>No projects in this selection.</p>}
      </section>

      <details>
        <summary className="cursor-pointer text-base-content/70 hover:text-base-content">All figures</summary>
        <div className="mt-6 flex flex-col gap-8">
      <section className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4">
        <Kpi label="Contracted revenue" value={formatMoney(totals.contract)} sub={`Signed value of ${projects.length} ${projects.length === 1 ? "project" : "projects"}`} />
        <Kpi
          label="Recognized revenue"
          value={formatMoney(totals.recognized)}
          sub={`${delivered} delivered ${delivered === 1 ? "project" : "projects"}`}
        />
        <Kpi
          label="Current expenses"
          value={formatMoney(totals.actual)}
          tone={totals.budgetUsed > 1 ? "negative" : undefined}
          sub={`${formatPercent(totals.budgetUsed)} of ${formatMoney(totals.estimated)} estimated`}
        />
        <Kpi label="Forecast expenses" value={formatMoney(totals.forecastExpenses)} sub="Expected total at completion" />
        <Kpi
          label="Realized profit"
          value={formatMoney(totals.realizedProfit)}
          tone={totals.realizedProfit < 0 ? "negative" : undefined}
          sub={`${formatPercent(totals.realizedMargin)} margin on recognized revenue`}
        />
        <div className="[&>.kpi]:border-t-2 [&>.kpi]:border-t-primary [&_.stat-value]:text-primary">
          <Kpi
            label="Forecast project profit"
            value={formatMoney(totals.forecastProfit)}
            tone={totals.forecastProfit < 0 ? "negative" : undefined}
            sub={`${formatPercent(totals.forecastMargin)} forecast margin`}
          />
        </div>
      </section>

      <details className="collapse collapse-arrow rounded-box border border-base-300 bg-base-200">
        <summary className="collapse-title text-sm font-semibold">How these figures are calculated</summary>
        <dl className="collapse-content grid gap-x-5 gap-y-2 text-sm sm:grid-cols-[max-content_1fr] [&>dt]:text-base-content/70">
          <dt>Contracted revenue</dt>
          <dd>The signed contract value. It is owed, not yet earned.</dd>
          <dt>Recognized revenue</dt>
          <dd>Contract value of delivered projects only. The prototype has no invoices, so delivery is when revenue counts as earned.</dd>
          <dt>Current expenses</dt>
          <dd>Every expense recorded against a project so far: actual spend to date.</dd>
          <dt>Forecast expenses</dt>
          <dd>Delivered projects: current expenses, which are final. Open projects: the estimated budget, or current expenses if they are already higher.</dd>
          <dt>Current profit before overheads</dt>
          <dd>Contracted revenue − current expenses. It excludes studio rent, salaries and other overheads. On open projects it falls as the remaining budget is spent.</dd>
          <dt>Realized profit</dt>
          <dd>Recognized revenue − current expenses, on delivered projects only. This is profit the studio has earned, before overheads.</dd>
          <dt>Forecast project profit</dt>
          <dd>Contracted revenue − forecast expenses. Use it for any project whose revenue is not yet recognized.</dd>
          <dt>Project margin</dt>
          <dd>Profit ÷ contracted revenue. Totals add up the profit and the revenue first, then divide, so a large contract counts for more than a small one.</dd>
          <dt>Budget utilization</dt>
          <dd>Current expenses ÷ estimated budget. Above 100% means over budget.</dd>
        </dl>
      </details>

      <section className={CARD}>
        <div className={CARD_HEAD}>
          <h2 className={CARD_TITLE}>Project profitability</h2>
          <span className={SUB}>Highest budget utilization first</span>
        </div>
        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th>Project</th>
                <th>Stage</th>
                <th className="text-right">Contract value</th>
                <th className="text-right">Estimated budget</th>
                <th className="text-right">Current expenses</th>
                <th>Budget utilization</th>
                <th className="text-right" title="Contract value − current expenses, before overheads">Current profit</th>
                <th className="text-right">Forecast profit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, f }) => (
                <tr key={p.id} className={ROW_LINK} onClick={() => router.push(`/projects/${p.id}?tab=expenses`)}>
                  <td>
                    <div className="flex items-center gap-3">
                      <ProjectThumb project={p} size={28} />
                      <div>
                        <div className="font-semibold">{p.name}</div>
                        <div className={SUB}>{p.client.name}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <ProjectStatusPill status={p.status} />
                    {f.overrun > 0 && <div className="mt-1"><Pill tone="red">Over budget</Pill></div>}
                  </td>
                  <td className="text-right tabular-nums">{formatMoney(f.contract)}</td>
                  <td className="text-right tabular-nums">{formatMoney(f.estimated)}</td>
                  <td className={`text-right tabular-nums ${f.overrun > 0 ? "text-error" : ""}`}>
                    {formatMoney(f.actual)}
                    {f.overrun > 0 && <div className="text-xs text-error">+{formatMoney(f.overrun)}</div>}
                  </td>
                  <td><ProgressBar ratio={f.budgetUsed} tone={f.budgetUsed > 1 ? "over" : undefined} /></td>
                  <td className={`text-right tabular-nums ${f.profit < 0 ? "text-error" : ""}`}>
                    {formatMoney(f.profit)} <span className={SUB}>({formatPercent(f.margin)})</span>
                  </td>
                  <td className={`text-right tabular-nums ${f.forecastProfit < 0 ? "text-error" : ""}`}>
                    {formatMoney(f.forecastProfit)} <span className={SUB}>({formatPercent(f.forecastMargin)})</span>
                    <div className={SUB}>{p.status === "Delivered" ? "Final" : "Forecast"}</div>
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 1 && (
              <tfoot>
                <tr>
                  <td colSpan={2}>Total</td>
                  <td className="text-right tabular-nums">{formatMoney(totals.contract)}</td>
                  <td className="text-right tabular-nums">{formatMoney(totals.estimated)}</td>
                  <td className="text-right tabular-nums">{formatMoney(totals.actual)}</td>
                  <td><ProgressBar ratio={totals.budgetUsed} /></td>
                  <td className="text-right tabular-nums">{formatMoney(totals.profit)} <span className={SUB}>({formatPercent(totals.margin)})</span></td>
                  <td className="text-right tabular-nums">{formatMoney(totals.forecastProfit)} <span className={SUB}>({formatPercent(totals.forecastMargin)})</span></td>
                </tr>
              </tfoot>
            )}
          </table>
          {rows.length === 0 && <p className={EMPTY}>No projects in this selection.</p>}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className={CARD}>
          <div className={CARD_HEAD}>
            <h2 className={CARD_TITLE}>Expense breakdown</h2>
            <span className={`${SUB} tabular-nums`}>{formatMoney(totals.actual)} actual</span>
          </div>
          {breakdown.length === 0 ? (
            <p className={EMPTY}>No expenses recorded for this selection.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={TABLE}>
                <thead className={THEAD}>
                  <tr>
                    <th>Category</th>
                    <th className="text-right">Amount</th>
                    <th>Share of spend</th>
                    {compared && <th className="text-right">Other projects</th>}
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((row) => {
                    const gap = points(row.share, row.otherShare);
                    return (
                      <tr key={row.category}>
                        <td>{row.category}</td>
                        <td className="text-right tabular-nums">{formatMoney(row.amount)}</td>
                        <td style={{ width: "35%" }}><ProgressBar ratio={row.share} /></td>
                        {compared && (
                          <td className="text-right tabular-nums">
                            {formatPercent(row.otherShare)}
                            {gap >= NOTABLE_GAP_POINTS ? (
                              <div className="text-xs text-error">+{gap} pts here</div>
                            ) : (
                              <div className={SUB}>{gap > 0 ? `+${gap}` : gap} pts</div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className={`${SUB} px-4 py-3`}>
                {compared
                  ? `Share of spend in this selection against the same category on all other projects. Red marks a category ${NOTABLE_GAP_POINTS}+ points higher here: a likely cause of overspend.`
                  : "Select one project or Over-budget projects to compare categories against the rest of the studio."}
              </p>
            </div>
          )}
        </section>

        <section className={CARD}>
          <div className={CARD_HEAD}><h2 className={CARD_TITLE}>Recent expenses</h2></div>
          {recent.length === 0 ? (
            <p className={EMPTY}>No expenses yet. Record them from a project&apos;s Expenses tab.</p>
          ) : (
            <ul className="list">
              {recent.map((x) => (
                <li key={x.id} className="list-row items-center rounded-none border-b border-base-300 last:border-b-0">
                  <div className="list-col-grow">
                    <div className="font-semibold">{x.description}</div>
                    <div className={SUB}>
                      {formatDate(x.date)} · {x.category} · <Link href={`/projects/${x.projectId}?tab=expenses`} className="link-hover">{project(x.projectId)?.name}</Link>
                    </div>
                  </div>
                  <span className="tabular-nums">{formatMoney(x.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
        </div>
      </details>
    </div>
  );
}
