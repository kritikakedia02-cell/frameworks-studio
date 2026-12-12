"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { deliverableCounts, projectFinancials, projectProgress } from "@/lib/calc";
import { formatDate, formatDateTime, formatMoney, formatPercent, formatShortDate } from "@/lib/format";
import { can } from "@/lib/roles";
import { useLookups, useStore } from "@/lib/store";
import { PROJECT_STATUSES, type Activity, type ProjectStatus } from "@/lib/types";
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
  const { db, viewer, setProjectStatus } = useStore();
  const showProfit = can(viewer.role, "seeProfit");
  const { member } = useLookups();
  const router = useRouter();
  // The tab lives in the URL, so other screens can link straight to it.
  const params = useSearchParams();
  const tab = tabFrom(params.get("tab"));
  const justCreated = params.has("created");

  const project = db.projects.find((p) => p.id === id);
  if (!project) {
    return (
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5">
        <PageHeader title="Project not found" subtitle="This project does not exist, or the demo data was reset." />
        <p><Link href="/projects" className="link">Go to all projects</Link></p>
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
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5">
      <PageHeader
        breadcrumb={<><Link href="/projects" className="link-hover">Projects</Link> / <span className="font-mono text-[0.92em] tracking-wide">{project.code}</span></>}
        eyebrow={<>{project.type} · {project.client.name}</>}
        title={<span className="flex min-w-0 items-center gap-3"><ProjectThumb project={project} size={40} />{project.name}</span>}
        subtitle={<>{formatDate(project.startDate)} to {formatDate(project.deadline)}</>}
        actions={
          <>
            <Countdown day={project.deadline} done={project.status === "Delivered"} />
            <select className="select select-sm w-full" aria-label="Project status" value={project.status} onChange={(e) => setProjectStatus(project.id, e.target.value as ProjectStatus)}>
              {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </>
        }
      />

      <StageRail status={project.status} />

      {justCreated && (
        <div className="alert alert-success alert-soft border border-success/40">
          <span>
            <strong>{project.name}</strong> is created with {progress.total} deliverables. Next: assign the team, then schedule the shoot.
          </span>
          <span className="flex-1" />
          <button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("team")}>Assign team</button>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTab(tab)}>Dismiss</button>
        </div>
      )}

      {allDelivered && project.status !== "Delivered" && (
        <div className="alert alert-success alert-soft border border-success/40">
          <span>All {progress.total} deliverables are delivered and approved.</span>
          <span className="flex-1" />
          <button type="button" className="btn btn-primary btn-xs" onClick={() => setProjectStatus(project.id, "Delivered")}>Mark project as delivered</button>
        </div>
      )}

      <section className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4">
        <div className="card overflow-hidden border border-base-300 bg-base-200 kpi stat rounded-box border border-base-300 bg-base-200 px-4 py-3">
          <div className="stat-title text-xs font-medium text-base-content/60">Deliverable progress</div>
          <div className="kpi-value stat-value text-2xl font-semibold tabular-nums">{formatPercent(progress.ratio)}</div>
          <div className="stat-desc whitespace-normal text-xs text-base-content/60"><DeliverableSummary ratio={progress.ratio} counts={counts} /></div>
        </div>
        <Kpi label="Contract value" value={formatMoney(f.contract)} sub={`Estimated budget ${formatMoney(f.estimated)}`} />
        <Kpi
          label="Current expenses"
          value={formatMoney(f.actual)}
          tone={f.budgetUsed > 1 ? "negative" : undefined}
          sub={`${formatPercent(f.budgetUsed)} budget utilization · ${f.remainingBudget >= 0 ? `${formatMoney(f.remainingBudget)} left` : `${formatMoney(-f.remainingBudget)} over`}`}
        />
        {showProfit && (
          <Kpi
            label="Current profit before overheads"
            value={formatMoney(f.profit)}
            tone={f.profit < 0 ? "negative" : "positive"}
            sub={`${formatPercent(f.margin)} project margin · forecast ${formatMoney(f.forecastProfit)} (${formatPercent(f.forecastMargin)})`}
          />
        )}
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
          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
                <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><Clapperboard size={16} strokeWidth={1.75} />Production</h2>
                <button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("schedule")}>Schedule production</button>
              </div>
              <div className="flex flex-col gap-4 p-4">
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-[max-content_1fr] [&>dt]:text-base-content/60">
                  <dt>Production type</dt>
                  <dd>{project.type}</dd>
                  <dt>Stage</dt>
                  <dd><ProjectStatusPill status={project.status} /></dd>
                  <dt>Dates</dt>
                  <dd className="tabular-nums">{formatDate(project.startDate)} to {formatDate(project.deadline)}</dd>
                  <dt>Shoot days</dt>
                  <dd>
                    {shoots.length === 0 ? (
                      <span className="text-base-content/60">No shoot scheduled</span>
                    ) : (
                      shoots.map((b) => (
                        <div key={b.id} className="tabular-nums">
                          <span className="text-primary">●</span> {formatShortDate(b.start)}{b.end !== b.start && ` – ${formatShortDate(b.end)}`} · {b.title}
                        </div>
                      ))
                    )}
                  </dd>
                </dl>
                <ProductionTimeline project={project} bookings={bookings} deliverables={deliverables} />
              </div>
            </section>

            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><FileText size={16} strokeWidth={1.75} />Client brief</h2></div>
              <div className="p-4">
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-[max-content_1fr] [&>dt]:text-base-content/60">
                  <dt>Client</dt>
                  <dd>{project.client.name}</dd>
                  <dt>Contact</dt>
                  <dd>{project.client.contactName || "—"}</dd>
                  <dt>Email</dt>
                  <dd>{project.client.email ? <a href={`mailto:${project.client.email}`} className="link">{project.client.email}</a> : "—"}</dd>
                  <dt>Phone</dt>
                  <dd>{project.client.phone || "—"}</dd>
                  <dt>Deadline</dt>
                  <dd><DueDate day={project.deadline} done={project.status === "Delivered"} /></dd>
                </dl>
                <h3 className="mb-1 mt-4 text-[13px] font-semibold">Scope of work</h3>
                <p>{project.scope || <span className="text-base-content/60">No scope written yet.</span>}</p>
              </div>
            </section>
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><Wallet size={16} strokeWidth={1.75} />Project finances</h2><button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("expenses")}>Record expense</button></div>
              <div className="p-4">
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-[max-content_1fr] [&>dt]:text-base-content/60 tabular-nums">
                  <dt>Contracted revenue</dt>
                  <dd>{formatMoney(f.contract)}</dd>
                  {showProfit && <dt>Recognized revenue</dt>}
                  {showProfit && <dd>{project.status === "Delivered" ? formatMoney(f.recognized) : <span className="text-base-content/60">₹0 until delivered</span>}</dd>}
                  <dt>Estimated budget</dt>
                  <dd>{formatMoney(f.estimated)}</dd>
                  <dt>Current expenses</dt>
                  <dd className={f.overrun > 0 ? "negative" : ""}>{formatMoney(f.actual)}{f.overrun > 0 && ` (over by ${formatMoney(f.overrun)})`}</dd>
                  <dt>Forecast expenses</dt>
                  <dd>{formatMoney(f.forecastExpenses)}</dd>
                  {showProfit && (
                    <>
                      <dt>Current profit before overheads</dt>
                      <dd className={f.profit < 0 ? "negative" : "positive"}><strong>{formatMoney(f.profit)} ({formatPercent(f.margin)} margin)</strong></dd>
                      <dt>{project.status === "Delivered" ? "Final project profit" : "Forecast project profit"}</dt>
                      <dd>{formatMoney(f.forecastProfit)} ({formatPercent(f.forecastMargin)})</dd>
                    </>
                  )}
                </dl>
                {showProfit && <p className="mt-2 text-xs text-base-content/60">Margin = profit ÷ contracted revenue.</p>}
                <h3 className="mb-1 mt-4 text-[13px] font-semibold">Budget utilization</h3>
                <ProgressBar ratio={f.budgetUsed} tone={f.budgetUsed > 1 ? "over" : undefined} />
              </div>
            </section>

            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
                <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><Users size={16} strokeWidth={1.75} />Team</h2>
                <button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("team")}>Assign</button>
              </div>
              {project.team.length === 0 ? (
                <p className="p-4 text-base-content/60">No one is assigned yet.</p>
              ) : (
                <ul className="list">
                  {project.team.map((t) => {
                    const m = member(t.memberId);
                    return (
                      <li key={t.memberId} className="list-row items-center rounded-none border-b border-base-300 last:border-b-0">
                        <div className="list-col-grow">
                          <div className="font-semibold">{m?.name}</div>
                          <div className="text-xs text-base-content/60">{t.role}</div>
                        </div>
                        <span className="text-base-content/60 text-xs">{m?.kind}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><ListChecks size={16} strokeWidth={1.75} />Deliverables</h2><button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("deliverables")}>Open</button></div>
              <ul className="list">
                {deliverables.map((d) => (
                  <li key={d.id} className="list-row items-center rounded-none border-b border-base-300 last:border-b-0">
                    <div className="list-col-grow flex min-w-0 items-center gap-3">
                      <DeliverableThumb d={d} />
                      <span>{d.name}</span>
                    </div>
                    <StageTrack d={d} />
                  </li>
                ))}
                {deliverables.length === 0 && <li className="text-base-content/60">No deliverables yet.</li>}
              </ul>
            </section>

            <section className="card overflow-hidden border border-base-300 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="inline-flex items-center gap-2 text-[15px] font-semibold [&>svg]:text-base-content/60"><History size={16} strokeWidth={1.75} />Recent activity</h2><button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("activity")}>Open</button></div>
              <ActivityList items={activity.slice(0, 5)} />
            </section>
          </div>
        </>
      )}

      {tab === "deliverables" && (
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
            <h2 className="text-[15px] font-semibold">Deliverables</h2>
            <span className="text-base-content/60 text-xs">Status changes update the project progress.</span>
          </div>
          <AddDeliverable projectId={project.id} deadline={project.deadline} />
          <DeliverablesTable deliverables={deliverables} />
        </section>
      )}

      {tab === "team" && <TeamTab project={project} bookings={bookings} onSchedule={() => setTab("schedule")} />}
      {tab === "schedule" && <ScheduleTab project={project} bookings={bookings} />}
      {tab === "expenses" && <ExpensesTab project={project} expenses={expenses} />}

      {tab === "activity" && (
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="text-[15px] font-semibold">Activity</h2><span className="text-base-content/60 text-xs">{activity.length} entries</span></div>
          <ActivityList items={activity} />
        </section>
      )}
    </div>
  );
}

/** Each entry says what changed, who changed it in which role, and why when a reason was given. */
function ActivityList({ items }: { items: Activity[] }) {
  const { member } = useLookups();
  if (items.length === 0) return <p className="p-4 text-base-content/60">No activity yet.</p>;
  return (
    <ul className="list">
      {items.map((a) => (
        <li key={a.id} className="list-row grid-cols-1 gap-1 rounded-none border-b border-base-300 last:border-b-0 sm:grid-cols-[140px_1fr]">
          <span className="text-xs tabular-nums text-base-content/60">{formatDateTime(a.at)}</span>
          <div className="flex flex-col gap-0.5">
            <span>{a.text}</span>
            {a.actorId && (
              <span className="text-xs text-base-content/60">
                {member(a.actorId)?.name ?? "Unknown"} · {a.role}
              </span>
            )}
            {a.reason && <span className="text-xs text-warning">Reason: {a.reason}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
