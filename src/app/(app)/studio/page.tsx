"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, Camera, CheckCircle2, ListChecks, MapPin, Package, Users, Wallet } from "lucide-react";
import {
  BUDGET_RISK,
  bookingOn,
  bookingsForEquipment,
  bookingsForMember,
  deliverableCounts,
  isActive,
  isDeliverableOverdue,
  portfolioFinancials,
  projectFinancials,
  projectProgress,
  projectsNeedingAttention,
  upcomingConflicts,
  type Conflict,
} from "@/lib/calc";
import { addDays, formatDate, formatMoney, formatPercent, formatShortDate, parseDay, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { DueDate, Icon, Kpi, PageHeader, Pill, ProgressBar, ProjectStatusPill, SectionHead, StatusStrip } from "@/components/ui";
import { Countdown, DeliverableSummary, DeliverableThumb, KitIcon, ProjectCell, ProjectThumb, StageTrack } from "@/components/production";
import { can } from "@/lib/roles";
import { CARD, CARD_HEAD, CARD_TITLE, PAGE, QUIET_LINK, SUB, TABLE, THEAD } from "@/components/ds";

const HORIZON_DAYS = 14;

type Reason = ReturnType<typeof projectsNeedingAttention>[number]["reasons"][number];

const ALERT_GROUPS = [
  { category: "Production", icon: Camera, hint: "Crew and kit" },
  { category: "Delivery", icon: ListChecks, hint: "Deadlines and client changes" },
  { category: "Financial", icon: Wallet, hint: "Budgets" },
] as const;


/** One id per conflict, shared by Upcoming shoots and Upcoming conflicts so they can link to each other. */
function conflictKey(c: Conflict): string {
  return `conflict-${c.resourceId}-${c.first.id}-${c.second.id}`;
}

/** Where each kind of alert takes the owner. */
function AlertLinks({ projectId, reason }: { projectId: string; reason: Reason }) {
  const { member, equipment } = useLookups();
  if (reason.category === "Financial") {
    return <Link href={`/projects/${projectId}?tab=expenses`} className={QUIET_LINK}>View budget</Link>;
  }
  if (reason.category === "Delivery") {
    return <Link href={`/projects/${projectId}?tab=deliverables`} className={QUIET_LINK}>View deliverables</Link>;
  }
  const own = reason.conflicts ?? [];
  return (
    <span className="text-xs text-base-content/80">
      {own.map((c, i) => {
        const shoot = c.first.projectId === projectId ? c.first : c.second;
        const name = c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name;
        return (
          <span key={conflictKey(c)}>
            {i > 0 && " · "}
            <Link href={`/resources?resource=${c.resourceId}`} className="link link-hover">{name}</Link> on{" "}
            <Link href={`/projects/${projectId}?tab=schedule#booking-${shoot.id}`} className="link link-hover">{shoot.title}</Link>
          </span>
        );
      })}
    </span>
  );
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

function initials(name = ""): string {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("");
}

export default function OverviewPage() {
  const { db, viewer } = useStore();
  // Producers see budgets and spend; profit and margins stay with the owner.
  const showProfit = can(viewer.role, "seeProfit");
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
  const deliveredCount = db.projects.filter((p) => p.status === "Delivered").length;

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
  // The same counts as each project row, summed: delivered, in progress (incl. client review), not started.
  const studioCounts = deliverableCounts(activeDeliverables);
  const inReview = activeDeliverables.filter((d) => d.status === "Client review").length;
  const inWork = studioCounts.inProgress - inReview;
  const changesRequested = activeDeliverables.filter((d) => d.approval === "Changes requested").length;

  const people = db.members.map((m) => ({ member: m, today: bookingOn(bookingsForMember(m.id, db.bookings)) }));
  const kit = db.equipment.map((q) => ({ item: q, today: bookingOn(bookingsForEquipment(q.id, db.bookings)) }));
  const bookedToday = db.bookings.filter((b) => b.start <= TODAY && TODAY <= b.end);
  const conflicts = upcomingConflicts(db.bookings, HORIZON_DAYS);
  const week = addDays(TODAY, 7);
  const shootsToday = shoots.filter((b) => b.start <= TODAY && TODAY <= b.end).length;
  const shootsThisWeek = shoots.filter((b) => b.start <= week).length;
  const dueThisWeek = upcoming.filter((d) => d.dueDate <= week).length;
  const alerts = attention.flatMap((a) => a.reasons);
  const critical = alerts.filter((r) => r.severity === "high").length;
  const resourceName = (c: Conflict) => (c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name) ?? "Resource";

  const crewGroups = [
    { label: "Crew", list: people.filter((x) => x.member.kind === "Team") },
    { label: "Freelancers", list: people.filter((x) => x.member.kind === "Freelancer") },
  ];

  return (
    <div className={PAGE}>
      <PageHeader
        eyebrow={<>FrameWorks Studio · {WEEKDAY.format(parseDay(TODAY))} {formatDate(TODAY)} · {active.length} active productions</>}
        title="Studio Overview"
        subtitle="Your studio at a glance. Projects, people, production and profitability."
        actions={
          <>
            <Link href="/schedule" className="btn btn-neutral border-base-300">
              <CalendarRange size={16} strokeWidth={1.75} aria-hidden="true" /> Schedule
            </Link>
            <Link href="/projects/new" className="btn btn-primary">
              <Icon name="plus" size={16} /> New project
            </Link>
          </>
        }
      />

      <StatusStrip
        label="Today in the studio"
        cells={[
          { label: "On set today", value: shootsToday, sub: shootsToday === 1 ? "shoot" : "shoots", tone: shootsToday > 0 ? "lime" : undefined, href: "#shoots" },
          { label: "Shoots · 7 days", value: shootsThisWeek, sub: "scheduled", href: "#shoots" },
          { label: "In production", value: inWork, sub: "deliverables", href: "#deliverables-due" },
          { label: "Awaiting client", value: awaitingApproval, sub: "for approval", tone: awaitingApproval > 0 ? "amber" : undefined, href: "#deliverables-due" },
          { label: "Due · 7 days", value: dueThisWeek, sub: "deliverables", tone: dueThisWeek > 0 ? "amber" : undefined, href: "#deliverables-due" },
          { label: "Conflicts", value: conflicts.length, sub: "double bookings", tone: conflicts.length > 0 ? "red" : "green", href: "#conflicts" },
        ]}
      />

      {/* ---------- 01 Production at a glance ---------- */}
      <section className="flex flex-col gap-4" aria-labelledby="production">
        <SectionHead id="production" num="01" title="Production at a glance" sub={`${active.length} active projects`} />

        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {/* Control centre: three lanes, each alert a tile with a severity edge. */}
          <section className={CARD}>
            <div className={CARD_HEAD}>
              <div>
                <div className="eyebrow text-[10.5px]">Control centre</div>
                <h2 className={CARD_TITLE}>Needs attention</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {critical > 0 && <Pill tone="red">{critical} critical</Pill>}
                {alerts.length - critical > 0 && <Pill tone="amber">{alerts.length - critical} to watch</Pill>}
                <span className={SUB}>{attention.length} of {db.projects.length} projects</span>
              </div>
            </div>
            {attention.length === 0 ? (
              <p className="p-4 text-base-content/60">No project needs attention. Deadlines, budgets and bookings are on track.</p>
            ) : (
              <div className="grid divide-y divide-base-300 md:grid-cols-3 md:divide-x md:divide-y-0">
                {ALERT_GROUPS.map(({ category, icon: GroupIcon, hint }) => {
                  // Most severe first; the project order from projectsNeedingAttention breaks ties.
                  const rows = attention
                    .flatMap(({ project: p, reasons }) => reasons.filter((r) => r.category === category).map((r) => ({ p, r })))
                    .sort((x, y) => Number(y.r.severity === "high") - Number(x.r.severity === "high"));
                  return (
                    <div key={category} className="alert-group min-w-0 p-3">
                      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                        <GroupIcon size={14} strokeWidth={2} aria-hidden="true" /> {category}
                        <span className="badge badge-ghost badge-xs">{rows.length}</span>
                      </h3>
                      <p className="mb-3 mt-0.5 text-xs text-base-content/60">{hint}</p>
                      {rows.length === 0 ? (
                        <p className="flex items-center gap-2 text-sm text-success">
                          <CheckCircle2 size={14} strokeWidth={2} aria-hidden="true" /> All clear
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2">
                          {rows.map(({ p, r }) => (
                            <li
                              key={`${p.id}-${r.label}`}
                              className={`flex flex-col gap-2 rounded-field border-l-[3px] bg-base-300 px-3 py-2 ${r.severity === "high" ? "border-error" : "border-warning"}`}
                            >
                              <div className="flex items-center gap-3">
                                <ProjectThumb project={p} size={24} />
                                <div className="min-w-0">
                                  <Link href={`/projects/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                                  <div className={SUB}>{p.client.name}</div>
                                </div>
                              </div>
                              <div className="alert-detail flex flex-col items-start gap-1 text-left">
                                <Pill tone={r.severity === "high" ? "red" : "amber"}>{r.label}</Pill>
                                <AlertLinks projectId={p.id} reason={r} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Deliverables due: countdowns and stage tracks. */}
          <section className={CARD} id="deliverables-due">
            <div className={CARD_HEAD}>
              <div>
                <div className="eyebrow text-[10.5px]">Overdue and next {HORIZON_DAYS} days</div>
                <h2 className={CARD_TITLE}>Upcoming deliverables</h2>
              </div>
              <Link href="/deliverables" className={QUIET_LINK}>All deliverables</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="p-4 text-base-content/60">No deliverables are due in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list">
                {upcoming.map((d) => (
                  <li key={d.id} className="list-row items-center rounded-none border-b border-base-300 last:border-b-0">
                    <DeliverableThumb d={d} />
                    <div className="min-w-0">
                      <Link href={`/projects/${d.projectId}?tab=deliverables`} className="font-semibold hover:underline">{d.name}</Link>
                      <div className={SUB}>{project(d.projectId)?.client.name}</div>
                      <div className="mt-1 max-w-40"><StageTrack d={d} /></div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <Countdown day={d.dueDate} />
                      <span className={`whitespace-nowrap text-xs ${isDeliverableOverdue(d) ? "text-error" : "text-base-content/60"}`}>{formatShortDate(d.dueDate)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className={CARD}>
            <div className={CARD_HEAD}>
              <h2 className={CARD_TITLE}>Active projects</h2>
              <Link href="/projects" className={QUIET_LINK}>View all</Link>
            </div>
            <div className="overflow-x-auto">
              <table className={TABLE}>
                <thead className={THEAD}>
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
                      <tr key={p.id} className="cursor-pointer hover:bg-base-300" onClick={() => router.push(`/projects/${p.id}`)}>
                        <td>
                          <Link href={`/projects/${p.id}`} onClick={(e) => e.stopPropagation()}>
                            <ProjectCell project={p} />
                          </Link>
                        </td>
                        <td><ProjectStatusPill status={p.status} /></td>
                        <td><DueDate day={p.deadline} /></td>
                        <td><DeliverableSummary ratio={prog.ratio} counts={deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id))} compact /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {active.length === 0 && <p className="p-4 text-base-content/60">No active projects. Create a project to start.</p>}
            </div>
          </section>

          {/* Call sheet: slate date blocks, crew avatars, conflict tags. */}
          <section className={CARD} id="shoots">
            <div className={CARD_HEAD}>
              <div>
                <div className="eyebrow text-[10.5px]">Call sheet · next {HORIZON_DAYS} days</div>
                <h2 className={CARD_TITLE}>Upcoming shoots</h2>
              </div>
              <Link href="/schedule" className={QUIET_LINK}>Open schedule</Link>
            </div>
            {shoots.length === 0 ? (
              <p className="p-4 text-base-content/60">No shoots in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list">
                {shoots.map((b) => {
                  const p = project(b.projectId);
                  const clashes = conflicts.filter((c) => c.first.id === b.id || c.second.id === b.id);
                  const crew = b.memberIds.map((id) => member(id));
                  return (
                    <li key={b.id} id={`shoot-${b.id}`} className="list-row items-start rounded-none border-b border-base-300 last:border-b-0">
                      <div
                        className="flex w-14 flex-col items-center rounded-field border border-base-300 border-t-[3px] border-t-primary bg-base-100 py-2 font-mono"
                        aria-label={`${formatShortDate(b.start)}${b.end !== b.start ? ` to ${formatShortDate(b.end)}` : ""}`}
                      >
                        <span className="text-[17px] font-semibold leading-tight">
                          {Number(b.start.slice(8))}{b.end !== b.start && `–${Number(b.end.slice(8))}`}
                        </span>
                        <span className="text-[10.5px] tracking-widest text-base-content/60">{MONTH.format(parseDay(b.start)).toUpperCase()}</span>
                      </div>
                      <div className="min-w-0">
                        <Link href={`/projects/${b.projectId}?tab=schedule#booking-${b.id}`} className="inline-flex items-center gap-1.5 font-semibold hover:underline">
                          <Camera size={13} strokeWidth={2} className="text-primary" aria-hidden="true" /> {b.title}
                        </Link>
                        <div className={SUB}>
                          {p?.client.name}
                          {b.location && <> · <MapPin size={11} strokeWidth={2} className="inline" aria-hidden="true" /> {b.location}</>}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <div className="avatar-group -space-x-2" title={crew.map((m) => m?.name).join(", ")}>
                            {crew.slice(0, 4).map((m) => (
                              <div key={m?.id} className="avatar avatar-placeholder">
                                <div className="w-6 rounded-full bg-base-300 text-[9.5px] font-semibold">{initials(m?.name)}</div>
                              </div>
                            ))}
                            {crew.length > 4 && (
                              <div className="avatar avatar-placeholder">
                                <div className="w-6 rounded-full bg-base-300 text-[9.5px] text-base-content/60">+{crew.length - 4}</div>
                              </div>
                            )}
                          </div>
                          <span className={SUB}><Users size={11} strokeWidth={2} className="inline" aria-hidden="true" /> {crew.length} crew</span>
                          <span className={SUB}><Package size={11} strokeWidth={2} className="inline" aria-hidden="true" /> {b.equipmentIds.length} kit</span>
                        </div>
                        {clashes.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {clashes.map((c) => (
                              <a key={conflictKey(c)} href={`#${conflictKey(c)}`} className="pill badge badge-soft badge-error badge-sm" title="Show this conflict">
                                {resourceName(c)} double-booked
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <section className={CARD} aria-label="Deliverable progress">
          <div className={CARD_HEAD}>
            <h2 className={CARD_TITLE}>Deliverable progress</h2>
            <Link href="/deliverables" className={QUIET_LINK}>Open deliverables</Link>
          </div>
          <div className="p-4">
            <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full" aria-hidden="true">
              {studioCounts.delivered > 0 && <span className="bg-success" style={{ flex: studioCounts.delivered }} />}
              {inWork > 0 && <span className="bg-info" style={{ flex: inWork }} />}
              {inReview > 0 && <span className="bg-warning" style={{ flex: inReview }} />}
              {studioCounts.notStarted > 0 && <span className="bg-base-content/40" style={{ flex: studioCounts.notStarted }} />}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="inline-flex items-center gap-2"><span className="status status-success" /> <span className="text-base-content/60">Delivered</span> <strong className="tabular-nums">{studioCounts.delivered}</strong></span>
              <span className="inline-flex items-center gap-2">
                <span className="status status-info" /> <span className="text-base-content/60">In progress</span> <strong className="tabular-nums">{studioCounts.inProgress}</strong>
                <span className={SUB}>({inWork} in production, <span className="text-warning">{inReview} in client review</span>)</span>
              </span>
              <span className="inline-flex items-center gap-2"><span className="status bg-base-content/40" /> <span className="text-base-content/60">Not started</span> <strong className="tabular-nums">{studioCounts.notStarted}</strong></span>
            </div>
            <p className={`mt-3 ${SUB}`}>
              {activeDeliverables.length} deliverables across {active.length} active projects · {awaitingApproval} awaiting client approval · {changesRequested} with changes requested
            </p>
          </div>
        </section>
      </section>

      {/* ---------- 02 Studio operations ---------- */}
      <section className="flex flex-col gap-4" aria-labelledby="operations">
        <SectionHead id="operations" num="02" title="Studio operations" sub="Crew, equipment and scheduling" />
        <div className="grid gap-4 md:grid-cols-2">
          {/* Crew board: one chip per person and kit item, with a status dot. */}
          <section className={CARD}>
            <div className={CARD_HEAD}>
              <h2 className={CARD_TITLE}>Available today</h2>
              <Link href="/resources" className={QUIET_LINK}>Open resources</Link>
            </div>
            <div className="flex flex-col gap-4 p-4">
              {crewGroups.map(({ label, list }) => (
                <div key={label} className="flex flex-col gap-2">
                  <span className="eyebrow">{label} · {list.filter((x) => !x.today).length} of {list.length} free</span>
                  <div className="flex flex-wrap gap-2">
                    {list.map(({ member: m, today }) => (
                      <Link
                        key={m.id}
                        href={`/resources?resource=${m.id}`}
                        className="badge badge-lg gap-2 border-base-300 bg-base-300 pl-1 font-normal text-base-content hover:border-base-content/30"
                        title={today ? `${m.name}: booked on ${today.title}` : `${m.name}: available`}
                      >
                        <span className={`grid size-5 place-items-center rounded-full bg-base-100 text-[9.5px] font-semibold ring-2 ${today ? "ring-warning" : "ring-success"}`}>
                          {initials(m.name)}
                        </span>
                        {m.name.split(" ")[0]}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex flex-col gap-2">
                <span className="eyebrow">
                  Equipment · {kit.filter((k) => !k.today && !k.item.inMaintenance).length} of {kit.length} free
                  {kit.some((k) => k.item.inMaintenance) && ` · ${kit.filter((k) => k.item.inMaintenance).length} in maintenance`}
                </span>
                <div className="flex flex-wrap gap-2">
                  {kit.map(({ item: q, today }) => (
                    <Link
                      key={q.id}
                      href={`/resources?resource=${q.id}`}
                      className={`badge badge-lg gap-2 border-base-300 bg-base-300 font-normal hover:border-base-content/30 ${q.inMaintenance ? "text-base-content/50 line-through decoration-error" : "text-base-content"}`}
                      title={`${q.name}: ${q.inMaintenance ? "in maintenance" : today ? `booked on ${today.title}` : "available"}`}
                    >
                      <span className={`status ${q.inMaintenance ? "status-error" : today ? "status-warning" : "status-success"}`} />
                      <KitIcon category={q.category} size={13} />
                      {q.name.split(" ").slice(0, 2).join(" ")}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-base-content/60">
                <span className="inline-flex items-center gap-1.5"><span className="status status-success" /> Free</span>
                <span className="inline-flex items-center gap-1.5"><span className="status status-warning" /> Booked today</span>
                <span className="inline-flex items-center gap-1.5"><span className="status status-error" /> Maintenance</span>
              </div>
              <p className={SUB}>
                {bookedToday.length === 0
                  ? "No bookings today."
                  : `Booked today: ${bookedToday.map((b) => `${b.title} (${project(b.projectId)?.client.name})`).join(", ")}.`}
              </p>
            </div>
          </section>

          <section className={CARD} id="conflicts">
            <div className={CARD_HEAD}>
              <h2 className={CARD_TITLE}>Upcoming conflicts</h2>
              <span className={SUB}>Next {HORIZON_DAYS} days</span>
            </div>
            {conflicts.length === 0 ? (
              <p className="p-4 text-base-content/60">No double bookings ahead.</p>
            ) : (
              <ul className="list">
                {conflicts.map((c) => (
                  <li
                    key={conflictKey(c)}
                    id={conflictKey(c)}
                    className="list-row items-start rounded-none border-b border-l-[3px] border-b-base-300 border-l-error last:border-b-0 target:bg-error/10"
                  >
                    <div className="list-col-grow min-w-0">
                      <Link href={`/resources?resource=${c.resourceId}`} className="font-semibold hover:underline">{resourceName(c)}</Link>
                      <div className={SUB}>
                        {[c.first, c.second].map((b, i) => (
                          <span key={b.id}>
                            {i > 0 && " and "}
                            <Link href={`/projects/${b.projectId}?tab=schedule#booking-${b.id}`} className="link link-hover">{b.title}</Link> ({project(b.projectId)?.client.name})
                            {b.kind === "Shoot" && shoots.some((x) => x.id === b.id) && (
                              <> · <a href={`#shoot-${b.id}`} className="link link-hover">in Upcoming shoots</a></>
                            )}
                          </span>
                        ))}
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

      {/* ---------- 03 Business performance ---------- */}
      <section className="flex flex-col gap-4" aria-labelledby="business">
        <SectionHead id="business" num="03" title="Business performance" sub={showProfit ? "Realized against forecast" : "Budgets and spend"} />
        <div className="grid gap-6 2xl:grid-cols-[2fr_5fr]">
          {showProfit && <div>
            <h3 className="mb-2 text-[13px] font-semibold">Realized <span className={SUB}>· {deliveredCount} delivered {deliveredCount === 1 ? "project" : "projects"}</span></h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
              <Kpi label="Recognized revenue" value={formatMoney(totals.recognized)} sub="Contract value of delivered work" />
              <Kpi
                label="Realized profit"
                value={formatMoney(totals.realizedProfit)}
                tone={totals.realizedProfit < 0 ? "negative" : "positive"}
                sub={`${formatPercent(totals.realizedMargin)} margin, before overheads`}
              />
            </div>
          </div>}
          <div>
            <h3 className="mb-2 text-[13px] font-semibold">Forecast <span className={SUB}>· all {db.projects.length} projects</span></h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
              <Kpi label="Contracted revenue" value={formatMoney(totals.contract)} sub="Signed contract values" />
              <Kpi label="Current expenses" value={formatMoney(totals.actual)} sub="Recorded to date" />
              <Kpi label="Forecast expenses" value={formatMoney(totals.forecastExpenses)} sub="Expected at completion" />
              {/* The one lime figure on the page. */}
              {showProfit && <div className="[&>.kpi]:border-t-2 [&>.kpi]:border-t-primary [&_.stat-value]:text-primary">
                <Kpi
                  label="Forecast project profit"
                  value={formatMoney(totals.forecastProfit)}
                  tone={totals.forecastProfit < 0 ? "negative" : undefined}
                  sub={`${formatPercent(totals.forecastMargin)} forecast margin`}
                />
              </div>}
              <Kpi
                label="Budget utilization"
                value={formatPercent(totals.budgetUsed)}
                tone={totals.budgetUsed > 1 ? "negative" : undefined}
                sub={
                  <>
                    Current ÷ estimated budget
                    {overBudget > 0 && <span className="text-error"> · {overBudget} over</span>}
                  </>
                }
              />
            </div>
          </div>
        </div>
        {showProfit && <p className={SUB}>
          Revenue is recognized when a project is delivered. Realized figures cover delivered projects only. Forecast figures cover every
          project and assume open projects spend their full estimate. Margin = profit ÷ revenue.{" "}
          <Link href="/financials" className="link">How the figures are calculated</Link>
        </p>}

        {/* daisyUI collapse on a native details element: same open/close behaviour as before. */}
        <details className="collapsible collapse collapse-arrow rounded-box border border-base-300 bg-base-200">
          <summary className="collapse-title flex flex-wrap items-baseline gap-3 pe-12">
            <h2 className={CARD_TITLE}>Project budgets</h2>
            <span className={SUB}>
              {budgets.length} projects
              {overBudget > 0 && <span className="text-error"> · {overBudget} over budget</span>}
              {showProfit && " · current profit before overheads, per project"}
            </span>
          </summary>
          <div className="collapse-content px-0">
            <div className="overflow-x-auto">
              <table className={TABLE}>
                <thead className={THEAD}>
                  <tr>
                    <th>Project</th>
                    <th className="text-right">Contract value</th>
                    <th className="text-right">Current expenses</th>
                    <th>Budget utilization</th>
                    {showProfit && <th className="text-right">Current profit</th>}
                  </tr>
                </thead>
                <tbody>
                  {budgets.map(({ p, f }) => (
                    <tr key={p.id} className="cursor-pointer hover:bg-base-300" onClick={() => router.push(`/projects/${p.id}?tab=expenses`)}>
                      <td>
                        <div className="flex items-center gap-3">
                          <ProjectThumb project={p} size={28} />
                          <div>
                            <div className="font-semibold">{p.name}</div>
                            <div className={SUB}>{p.client.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-right tabular-nums">{formatMoney(f.contract)}</td>
                      <td className="text-right tabular-nums">{formatMoney(f.actual)}</td>
                      <td>
                        <ProgressBar
                          ratio={f.budgetUsed}
                          tone={f.budgetUsed > 1 ? "over" : f.budgetUsed >= BUDGET_RISK && p.status !== "Delivered" ? "risk" : undefined}
                        />
                        {f.overrun > 0 && <div className="text-xs text-error">Over by {formatMoney(f.overrun)}</div>}
                      </td>
                      {showProfit && (
                        <td className={`text-right tabular-nums ${f.profit < 0 ? "text-error" : ""}`}>
                          {formatMoney(f.profit)} <span className={SUB}>({formatPercent(f.margin)})</span>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-base-content">
                  <tr>
                    <td>All projects</td>
                    <td className="text-right tabular-nums">{formatMoney(totals.contract)}</td>
                    <td className="text-right tabular-nums">{formatMoney(totals.actual)}</td>
                    <td><ProgressBar ratio={totals.budgetUsed} /></td>
                    {showProfit && <td className="text-right tabular-nums">{formatMoney(totals.profit)} <span className={SUB}>({formatPercent(totals.margin)})</span></td>}
                  </tr>
                </tfoot>
              </table>
            </div>
            {showProfit && <p className="px-4 pt-3 text-xs"><Link href="/financials" className="link">Open Financials for forecast and realized figures per project</Link></p>}
          </div>
        </details>
      </section>
    </div>
  );
}
