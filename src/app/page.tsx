"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import {
  BUDGET_RISK,
  bookingOn,
  bookingsForEquipment,
  bookingsForMember,
  conflictsFor,
  isActive,
  isDeliverableOverdue,
  portfolioFinancials,
  projectFinancials,
  projectProgress,
  projectsNeedingAttention,
  upcomingConflicts,
} from "@/lib/calc";
import { addDays, formatMoney, formatPercent, formatShortDate, relativeDue, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { DELIVERABLE_STATUSES, type DeliverableStatus } from "@/lib/types";
import { DueDate, Icon, Kpi, PageHeader, Pill, ProgressBar, ProjectStatusPill } from "@/components/ui";
import { DeliverableThumb, ProjectCell, ProjectThumb } from "@/components/production";

const HORIZON_DAYS = 14;

const PIPELINE_TINT: Record<DeliverableStatus, string> = {
  "Not started": "grey",
  "In progress": "blue",
  "Client review": "amber",
  Delivered: "green",
};

function SectionTitle({ id, title, sub }: { id: string; title: string; sub?: string }) {
  return (
    <div className="section-title">
      <h2 id={id}><span className="section-marker" aria-hidden="true" />{title}</h2>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}

export default function OverviewPage() {
  const { db } = useStore();
  const { project, member, equipment } = useLookups();
  const router = useRouter();

  const attention = projectsNeedingAttention(db);
  const active = db.projects.filter(isActive).sort((a, b) => a.deadline.localeCompare(b.deadline));

  // One scope for every financial figure on this screen: all projects, delivered ones included.
  const totals = portfolioFinancials(db.projects, db.expenses);
  const budgets = db.projects
    .map((p) => ({ p, f: projectFinancials(p, db.expenses) }))
    .sort((a, b) => b.f.budgetUsed - a.f.budgetUsed);
  const overBudget = budgets.filter((row) => row.f.actual > row.f.estimated).length;

  // Overdue first, then everything due inside the horizon.
  const horizon = addDays(TODAY, HORIZON_DAYS);
  const upcoming = db.deliverables
    .filter((d) => d.status !== "Delivered" && d.dueDate <= horizon)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const shoots = db.bookings
    .filter((b) => b.kind === "Shoot" && b.end >= TODAY && b.start <= horizon)
    .sort((a, b) => a.start.localeCompare(b.start));

  const activeIds = new Set(active.map((p) => p.id));
  const activeDeliverables = db.deliverables.filter((d) => activeIds.has(d.projectId));
  const awaitingApproval = activeDeliverables.filter((d) => d.approval === "Pending").length;
  const changesRequested = activeDeliverables.filter((d) => d.approval === "Changes requested").length;

  const people = db.members.map((m) => ({ member: m, today: bookingOn(bookingsForMember(m.id, db.bookings)) }));
  const kit = db.equipment.map((q) => ({ item: q, today: bookingOn(bookingsForEquipment(q.id, db.bookings)) }));
  const bookedToday = db.bookings.filter((b) => b.start <= TODAY && TODAY <= b.end);
  const conflicts = upcomingConflicts(db.bookings, HORIZON_DAYS);

  return (
    <div className="page">
      <PageHeader
        title="Studio Overview"
        subtitle="Your studio at a glance. Projects, people, production and profitability."
        actions={
          <Link href="/projects/new" className="button primary">
            <Icon name="plus" size={16} /> New project
          </Link>
        }
      />

      {/* ---------- 1. Production at a glance ---------- */}
      <section className="section-block" aria-labelledby="production">
        <SectionTitle id="production" title="Production at a glance" sub={`${active.length} active projects`} />

        <div className="grid-3">
          <section className="card">
            <div className="card-header">
              <h2>Needs attention</h2>
              <span className="muted small">{attention.length} of {db.projects.length} projects</span>
            </div>
            {attention.length === 0 ? (
              <p className="empty">No project needs attention. Deadlines, budgets and bookings are on track.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Why</th>
                      <th>Deadline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attention.map(({ project: p, reasons }) => (
                      <tr key={p.id} className="clickable" onClick={() => router.push(`/projects/${p.id}`)}>
                        <td>
                          <Link href={`/projects/${p.id}`} onClick={(e) => e.stopPropagation()}>
                            <ProjectCell project={p} sub={p.client.name} />
                          </Link>
                        </td>
                        <td>
                          <div className="chip-group">
                            {reasons.map((r) => (
                              <Pill key={r.label} tone={r.severity === "high" ? "red" : "amber"}>{r.label}</Pill>
                            ))}
                          </div>
                        </td>
                        <td><DueDate day={p.deadline} done={p.status === "Delivered"} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Upcoming deliverables</h2>
              <span className="muted small">Overdue and next {HORIZON_DAYS} days</span>
            </div>
            {upcoming.length === 0 ? (
              <p className="empty">No deliverables are due in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list">
                {upcoming.map((d) => (
                  <li key={d.id}>
                    <div className="project-cell">
                      <DeliverableThumb d={d} />
                      <div style={{ minWidth: 0 }}>
                        <Link href={`/projects/${d.projectId}?tab=deliverables`} className="cell-title">{d.name}</Link>
                        <div className="cell-sub">{project(d.projectId)?.client.name} · {d.status}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="num">{formatShortDate(d.dueDate)}</div>
                      <div className={`cell-sub due ${isDeliverableOverdue(d) ? "overdue" : "soon"}`}>{relativeDue(d.dueDate)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid-3">
          <section className="card">
            <div className="card-header">
              <h2>Active projects</h2>
              <Link href="/projects" className="small">View all</Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Stage</th>
                    <th>Deadline</th>
                    <th>Deliverables</th>
                  </tr>
                </thead>
                <tbody>
                  {active.map((p) => {
                    const prog = projectProgress(p.id, db.deliverables);
                    return (
                      <tr key={p.id} className="clickable" onClick={() => router.push(`/projects/${p.id}`)}>
                        <td>
                          <Link href={`/projects/${p.id}`} onClick={(e) => e.stopPropagation()}>
                            <ProjectCell project={p} />
                          </Link>
                        </td>
                        <td><ProjectStatusPill status={p.status} /></td>
                        <td><DueDate day={p.deadline} /></td>
                        <td><ProgressBar ratio={prog.ratio} label={`${prog.delivered}/${prog.total}`} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {active.length === 0 && <p className="empty">No active projects. Create a project to start.</p>}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Upcoming shoots</h2>
              <Link href="/schedule" className="small">Open schedule</Link>
            </div>
            {shoots.length === 0 ? (
              <p className="empty">No shoots in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list">
                {shoots.map((b) => {
                  const p = project(b.projectId);
                  const clash = conflictsFor(b, db.bookings).length > 0;
                  return (
                    <li key={b.id}>
                      <div className="project-cell">
                        <span className="thumb shoot-mark" style={{ width: 36, height: 36 }} aria-hidden="true">
                          <Camera size={17} strokeWidth={1.75} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <Link href={`/projects/${b.projectId}?tab=schedule`} className="cell-title">{b.title}</Link>
                          <div className="cell-sub">
                            {p?.client.name} · {b.memberIds.length} crew · {b.equipmentIds.length} kit
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="num">{formatShortDate(b.start)}{b.end !== b.start && ` – ${formatShortDate(b.end)}`}</div>
                        {clash && <Pill tone="red">Conflict</Pill>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <section className="card pipeline" aria-label="Deliverable progress">
          <div className="card-header">
            <h2>Deliverable progress</h2>
            <Link href="/deliverables" className="small">Open deliverables</Link>
          </div>
          <div className="card-body">
            <div className="pipeline-bar" aria-hidden="true">
              {DELIVERABLE_STATUSES.map((s) => {
                const count = activeDeliverables.filter((d) => d.status === s).length;
                return count > 0 ? <span key={s} className={`tint-${PIPELINE_TINT[s]}`} style={{ flex: count }} /> : null;
              })}
            </div>
            <div className="pipeline-counts">
              {DELIVERABLE_STATUSES.map((s) => (
                <div key={s}>
                  <span className={`swatch tone-${PIPELINE_TINT[s]}`} />
                  <span className="muted">{s}</span>
                  <strong className="num">{activeDeliverables.filter((d) => d.status === s).length}</strong>
                </div>
              ))}
            </div>
            <p className="muted small" style={{ marginTop: "0.75rem" }}>
              {activeDeliverables.length} deliverables across {active.length} active projects · {awaitingApproval} awaiting client approval · {changesRequested} with changes requested
            </p>
          </div>
        </section>
      </section>

      {/* ---------- 2. Studio operations ---------- */}
      <section className="section-block" aria-labelledby="operations">
        <SectionTitle id="operations" title="Studio operations" sub="Crew, equipment and scheduling" />
        <div className="grid-2">
          <section className="card">
            <div className="card-header">
              <h2>Available today</h2>
              <Link href="/resources" className="small">Open resources</Link>
            </div>
            <div className="card-body">
              <dl className="details">
                <dt>Team</dt>
                <dd>{people.filter((p) => p.member.kind === "Team" && !p.today).length} of {people.filter((p) => p.member.kind === "Team").length}</dd>
                <dt>Freelancers</dt>
                <dd>{people.filter((p) => p.member.kind === "Freelancer" && !p.today).length} of {people.filter((p) => p.member.kind === "Freelancer").length}</dd>
                <dt>Equipment</dt>
                <dd>
                  {kit.filter((k) => !k.today && !k.item.inMaintenance).length} of {kit.length}
                  {kit.some((k) => k.item.inMaintenance) && <span className="muted"> · {kit.filter((k) => k.item.inMaintenance).length} in maintenance</span>}
                </dd>
              </dl>
              <p className="muted small" style={{ marginTop: "0.75rem" }}>
                {bookedToday.length === 0
                  ? "No bookings today."
                  : `Booked today: ${bookedToday.map((b) => `${b.title} (${project(b.projectId)?.client.name})`).join(", ")}.`}
              </p>
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Upcoming conflicts</h2>
              <span className="muted small">Next {HORIZON_DAYS} days</span>
            </div>
            {conflicts.length === 0 ? (
              <p className="empty">No double bookings ahead.</p>
            ) : (
              <ul className="list">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    <div style={{ minWidth: 0 }}>
                      <Link href="/schedule" className="cell-title">
                        {c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name}
                      </Link>
                      <div className="cell-sub">
                        {c.first.title} ({project(c.first.projectId)?.client.name}) and {c.second.title} ({project(c.second.projectId)?.client.name})
                      </div>
                    </div>
                    <Pill tone="red">{formatShortDate(c.from)}{c.to !== c.from && ` – ${formatShortDate(c.to)}`}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>

      {/* ---------- 3. Business performance ---------- */}
      <section className="section-block" aria-labelledby="business">
        <SectionTitle id="business" title="Business performance" sub={`All ${db.projects.length} projects, delivered ones included`} />
        <div className="kpis">
          <Kpi
            label="Total contracted revenue"
            value={formatMoney(totals.contract)}
            sub={`${formatMoney(totals.recognized)} recognized on delivered projects`}
          />
          <Kpi label="Total actual expenses" value={formatMoney(totals.actual)} sub={`Forecast ${formatMoney(totals.forecastExpenses)} at completion`} />
          <Kpi
            label="Forecast project profit"
            value={formatMoney(totals.forecastProfit)}
            tone={totals.forecastProfit < 0 ? "negative" : "positive"}
            sub={`${formatPercent(totals.forecastMargin)} forecast margin`}
          />
          <Kpi
            label="Current profit before overheads"
            value={formatMoney(totals.profit)}
            sub={`${formatPercent(totals.margin)} weighted project margin`}
          />
          <Kpi
            label="Budget utilization"
            value={formatPercent(totals.budgetUsed)}
            tone={totals.budgetUsed > 1 ? "negative" : undefined}
            sub={
              <>
                Actual ÷ {formatMoney(totals.estimated)} estimated
                {overBudget > 0 && <span className="negative"> · {overBudget} over budget</span>}
              </>
            }
          />
        </div>
        <p className="muted small">
          Revenue is recognized when a project is delivered, so open projects show a forecast. Current profit = contracted revenue − actual
          expenses, and rises until open projects spend their budgets. Margin = profit ÷ contracted revenue, weighted by contract value.{" "}
          <Link href="/financials">How the figures are calculated</Link>
        </p>

        <section className="card">
          <div className="card-header">
            <h2>Project budgets</h2>
            <Link href="/financials" className="small">Open financials</Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th className="right">Contract value</th>
                  <th className="right">Actual expenses</th>
                  <th>Budget utilization</th>
                  <th className="right">Current profit</th>
                </tr>
              </thead>
              <tbody>
                {budgets.map(({ p, f }) => (
                  <tr key={p.id} className="clickable" onClick={() => router.push(`/projects/${p.id}?tab=expenses`)}>
                    <td>
                      <div className="project-cell">
                        <ProjectThumb project={p} size={28} />
                        <div>
                          <div className="cell-title">{p.name}</div>
                          <div className="cell-sub">{p.client.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="right num">{formatMoney(f.contract)}</td>
                    <td className="right num">{formatMoney(f.actual)}</td>
                    <td>
                      <ProgressBar
                        ratio={f.budgetUsed}
                        tone={f.budgetUsed > 1 ? "over" : f.budgetUsed >= BUDGET_RISK && p.status !== "Delivered" ? "risk" : undefined}
                      />
                      {f.overrun > 0 && <div className="cell-sub negative">Over by {formatMoney(f.overrun)}</div>}
                    </td>
                    <td className={`right num ${f.profit < 0 ? "negative" : ""}`}>
                      {formatMoney(f.profit)} <span className="cell-sub">({formatPercent(f.margin)})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>All projects</td>
                  <td className="right num">{formatMoney(totals.contract)}</td>
                  <td className="right num">{formatMoney(totals.actual)}</td>
                  <td><ProgressBar ratio={totals.budgetUsed} /></td>
                  <td className="right num">{formatMoney(totals.profit)} <span className="cell-sub">({formatPercent(totals.margin)})</span></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </section>
    </div>
  );
}
