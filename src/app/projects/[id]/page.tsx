"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { deliverableCounts, projectFinancials, projectProgress } from "@/lib/calc";
import { formatDate, formatDateTime, formatMoney, formatPercent, formatShortDate } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";
import { Clapperboard, FileText, History, ListChecks, Users, Wallet } from "lucide-react";
import { DeliverablesTable } from "@/components/deliverables-table";
import { Countdown, DeliverableSummary, DeliverableThumb, ProjectThumb, StageRail, StageTrack } from "@/components/production";
import { ProductionTimeline } from "@/components/timeline";
import { DueDate, Kpi, PageHeader, ProgressBar, ProjectStatusPill, Tabs } from "@/components/ui";
import { AddDeliverable } from "./add-deliverable";
import { ExpensesTab } from "./expenses-tab";
import { ScheduleTab } from "./schedule-tab";
import { TeamTab } from "./team-tab";

const TAB_IDS = ["overview", "deliverables", "team", "schedule", "expenses", "activity"] as const;
type TabId = (typeof TAB_IDS)[number];

function tabFrom(value: string | null): TabId {
  return (TAB_IDS as readonly string[]).includes(value ?? "") ? (value as TabId) : "overview";
}

export default function ProjectWorkspace() {
  const { id } = useParams<{ id: string }>();
  const { db, setProjectStatus } = useStore();
  const { member } = useLookups();
  const router = useRouter();
  // The tab lives in the URL, so other screens can link straight to it.
  const params = useSearchParams();
  const tab = tabFrom(params.get("tab"));
  const justCreated = params.has("created");

  const project = db.projects.find((p) => p.id === id);
  if (!project) {
    return (
      <div className="page">
        <PageHeader title="Project not found" subtitle="This project does not exist, or the demo data was reset." />
        <p><Link href="/projects">Go to all projects</Link></p>
      </div>
    );
  }

  function setTab(next: TabId) {
    router.replace(`/projects/${id}?tab=${next}`, { scroll: false });
  }

  const deliverables = db.deliverables.filter((d) => d.projectId === project.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const bookings = db.bookings.filter((b) => b.projectId === project.id);
  const shoots = bookings.filter((b) => b.kind === "Shoot").sort((a, b) => a.start.localeCompare(b.start));
  const expenses = db.expenses.filter((e) => e.projectId === project.id);
  const activity = db.activity.filter((a) => a.projectId === project.id);
  const progress = projectProgress(project.id, db.deliverables);
  const counts = deliverableCounts(deliverables);
  const f = projectFinancials(project, db.expenses);
  const allDelivered = progress.total > 0 && progress.delivered === progress.total;

  return (
    <div className="page">
      <PageHeader
        breadcrumb={<><Link href="/projects">Projects</Link> / <span className="code">{project.code}</span></>}
        eyebrow={<>{project.type} · {project.client.name}</>}
        title={<span className="project-cell"><ProjectThumb project={project} size={40} />{project.name}</span>}
        subtitle={<>{formatDate(project.startDate)} to {formatDate(project.deadline)}</>}
        actions={
          <>
            <Countdown day={project.deadline} done={project.status === "Delivered"} />
            <select aria-label="Project status" value={project.status} onChange={(e) => setProjectStatus(project.id, e.target.value as ProjectStatus)}>
              {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </>
        }
      />

      <StageRail status={project.status} />

      {justCreated && (
        <div className="banner success">
          <span>
            <strong>{project.name}</strong> is created with {progress.total} deliverables. Next: assign the team, then schedule the shoot.
          </span>
          <span className="spacer" />
          <button type="button" className="small" onClick={() => setTab("team")}>Assign team</button>
          <button type="button" className="small ghost" onClick={() => setTab(tab)}>Dismiss</button>
        </div>
      )}

      {allDelivered && project.status !== "Delivered" && (
        <div className="banner success">
          <span>All {progress.total} deliverables are delivered and approved.</span>
          <span className="spacer" />
          <button type="button" className="small primary" onClick={() => setProjectStatus(project.id, "Delivered")}>Mark project as delivered</button>
        </div>
      )}

      <section className="kpis">
        <div className="card kpi">
          <div className="kpi-label">Deliverable progress</div>
          <div className="kpi-value">{formatPercent(progress.ratio)}</div>
          <div className="kpi-sub"><DeliverableSummary ratio={progress.ratio} counts={counts} /></div>
        </div>
        <Kpi label="Contract value" value={formatMoney(f.contract)} sub={`Estimated budget ${formatMoney(f.estimated)}`} />
        <Kpi
          label="Current expenses"
          value={formatMoney(f.actual)}
          tone={f.budgetUsed > 1 ? "negative" : undefined}
          sub={`${formatPercent(f.budgetUsed)} budget utilization · ${f.remainingBudget >= 0 ? `${formatMoney(f.remainingBudget)} left` : `${formatMoney(-f.remainingBudget)} over`}`}
        />
        <Kpi
          label="Current profit before overheads"
          value={formatMoney(f.profit)}
          tone={f.profit < 0 ? "negative" : "positive"}
          sub={`${formatPercent(f.margin)} project margin · forecast ${formatMoney(f.forecastProfit)} (${formatPercent(f.forecastMargin)})`}
        />
      </section>

      <Tabs
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "deliverables", label: "Deliverables", count: deliverables.length },
          { id: "team", label: "Team & resources", count: project.team.length },
          { id: "schedule", label: "Schedule", count: bookings.length },
          { id: "expenses", label: "Expenses", count: expenses.length },
          { id: "activity", label: "Activity" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "overview" && (
        <>
          <div className="grid-3">
            <section className="card">
              <div className="card-header">
                <h2 className="panel-title"><Clapperboard size={16} strokeWidth={1.75} />Production</h2>
                <button type="button" className="small" onClick={() => setTab("schedule")}>Schedule production</button>
              </div>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <dl className="details">
                  <dt>Production type</dt>
                  <dd>{project.type}</dd>
                  <dt>Stage</dt>
                  <dd><ProjectStatusPill status={project.status} /></dd>
                  <dt>Dates</dt>
                  <dd className="num">{formatDate(project.startDate)} to {formatDate(project.deadline)}</dd>
                  <dt>Shoot days</dt>
                  <dd>
                    {shoots.length === 0 ? (
                      <span className="muted">No shoot scheduled</span>
                    ) : (
                      shoots.map((b) => (
                        <div key={b.id} className="num">
                          <span className="tone-lime">●</span> {formatShortDate(b.start)}{b.end !== b.start && ` – ${formatShortDate(b.end)}`} · {b.title}
                        </div>
                      ))
                    )}
                  </dd>
                </dl>
                <ProductionTimeline project={project} bookings={bookings} deliverables={deliverables} />
              </div>
            </section>

            <section className="card">
              <div className="card-header"><h2 className="panel-title"><FileText size={16} strokeWidth={1.75} />Client brief</h2></div>
              <div className="card-body">
                <dl className="details">
                  <dt>Client</dt>
                  <dd>{project.client.name}</dd>
                  <dt>Contact</dt>
                  <dd>{project.client.contactName || "—"}</dd>
                  <dt>Email</dt>
                  <dd>{project.client.email ? <a href={`mailto:${project.client.email}`}>{project.client.email}</a> : "—"}</dd>
                  <dt>Phone</dt>
                  <dd>{project.client.phone || "—"}</dd>
                  <dt>Deadline</dt>
                  <dd><DueDate day={project.deadline} done={project.status === "Delivered"} /></dd>
                </dl>
                <h3 style={{ margin: "1rem 0 0.25rem" }}>Scope of work</h3>
                <p>{project.scope || <span className="muted">No scope written yet.</span>}</p>
              </div>
            </section>
          </div>

          <div className="grid-3">
            <section className="card">
              <div className="card-header"><h2 className="panel-title"><Wallet size={16} strokeWidth={1.75} />Project finances</h2><button type="button" className="small" onClick={() => setTab("expenses")}>Record expense</button></div>
              <div className="card-body">
                <dl className="details num">
                  <dt>Contracted revenue</dt>
                  <dd>{formatMoney(f.contract)}</dd>
                  <dt>Recognized revenue</dt>
                  <dd>{project.status === "Delivered" ? formatMoney(f.recognized) : <span className="muted">₹0 until delivered</span>}</dd>
                  <dt>Estimated budget</dt>
                  <dd>{formatMoney(f.estimated)}</dd>
                  <dt>Current expenses</dt>
                  <dd className={f.overrun > 0 ? "negative" : ""}>{formatMoney(f.actual)}{f.overrun > 0 && ` (over by ${formatMoney(f.overrun)})`}</dd>
                  <dt>Forecast expenses</dt>
                  <dd>{formatMoney(f.forecastExpenses)}</dd>
                  <dt>Current profit before overheads</dt>
                  <dd className={f.profit < 0 ? "negative" : "positive"}><strong>{formatMoney(f.profit)} ({formatPercent(f.margin)} margin)</strong></dd>
                  <dt>{project.status === "Delivered" ? "Final project profit" : "Forecast project profit"}</dt>
                  <dd>{formatMoney(f.forecastProfit)} ({formatPercent(f.forecastMargin)})</dd>
                </dl>
                <p className="muted small" style={{ marginTop: "0.5rem" }}>Margin = profit ÷ contracted revenue.</p>
                <h3 style={{ margin: "1rem 0 0.25rem" }}>Budget utilization</h3>
                <ProgressBar ratio={f.budgetUsed} tone={f.budgetUsed > 1 ? "over" : undefined} />
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="panel-title"><Users size={16} strokeWidth={1.75} />Team</h2>
                <button type="button" className="small" onClick={() => setTab("team")}>Assign</button>
              </div>
              {project.team.length === 0 ? (
                <p className="empty">No one is assigned yet.</p>
              ) : (
                <ul className="list">
                  {project.team.map((t) => {
                    const m = member(t.memberId);
                    return (
                      <li key={t.memberId}>
                        <div>
                          <div className="cell-title">{m?.name}</div>
                          <div className="cell-sub">{t.role}</div>
                        </div>
                        <span className="muted small">{m?.kind}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="grid-2">
            <section className="card">
              <div className="card-header"><h2 className="panel-title"><ListChecks size={16} strokeWidth={1.75} />Deliverables</h2><button type="button" className="small" onClick={() => setTab("deliverables")}>Open</button></div>
              <ul className="list">
                {deliverables.map((d) => (
                  <li key={d.id}>
                    <div className="project-cell">
                      <DeliverableThumb d={d} />
                      <span>{d.name}</span>
                    </div>
                    <StageTrack d={d} />
                  </li>
                ))}
                {deliverables.length === 0 && <li className="muted">No deliverables yet.</li>}
              </ul>
            </section>

            <section className="card">
              <div className="card-header"><h2 className="panel-title"><History size={16} strokeWidth={1.75} />Recent activity</h2><button type="button" className="small" onClick={() => setTab("activity")}>Open</button></div>
              <ActivityList items={activity.slice(0, 5)} />
            </section>
          </div>
        </>
      )}

      {tab === "deliverables" && (
        <section className="card">
          <div className="card-header">
            <h2>Deliverables</h2>
            <span className="muted small">Status changes update the project progress.</span>
          </div>
          <AddDeliverable projectId={project.id} deadline={project.deadline} />
          <DeliverablesTable deliverables={deliverables} />
        </section>
      )}

      {tab === "team" && <TeamTab project={project} bookings={bookings} onSchedule={() => setTab("schedule")} />}
      {tab === "schedule" && <ScheduleTab project={project} bookings={bookings} />}
      {tab === "expenses" && <ExpensesTab project={project} expenses={expenses} />}

      {tab === "activity" && (
        <section className="card">
          <div className="card-header"><h2>Activity</h2><span className="muted small">{activity.length} entries</span></div>
          <ActivityList items={activity} />
        </section>
      )}
    </div>
  );
}

function ActivityList({ items }: { items: { id: string; at: string; text: string }[] }) {
  if (items.length === 0) return <p className="empty">No activity yet.</p>;
  return (
    <ul className="timeline">
      {items.map((a) => (
        <li key={a.id}>
          <span className="muted small num">{formatDateTime(a.at)}</span>
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}
