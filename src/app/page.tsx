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
import { addDays, daysBetween, formatDate, formatMoney, formatPercent, formatShortDate, parseDay, relativeDue, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { DueDate, Icon, Kpi, Pill, ProgressBar, ProjectStatusPill } from "@/components/ui";
import { DeliverableSummary, DeliverableThumb, KitIcon, ProjectCell, ProjectThumb, StageTrack } from "@/components/production";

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
    return <Link href={`/projects/${projectId}?tab=expenses`} className="small">View budget</Link>;
  }
  if (reason.category === "Delivery") {
    return <Link href={`/projects/${projectId}?tab=deliverables`} className="small">View deliverables</Link>;
  }
  const own = reason.conflicts ?? [];
  return (
    <span className="small">
      {own.map((c, i) => {
        const shoot = c.first.projectId === projectId ? c.first : c.second;
        const name = c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name;
        return (
          <span key={conflictKey(c)}>
            {i > 0 && " · "}
            <Link href={`/resources?resource=${c.resourceId}`}>{name}</Link> on{" "}
            <Link href={`/projects/${projectId}?tab=schedule#booking-${shoot.id}`}>{shoot.title}</Link>
          </span>
        );
      })}
    </span>
  );
}

/** A numbered section head, like a reel or scene number on a slate. */
function SectionTitle({ id, num, title, sub }: { id: string; num: string; title: string; sub?: string }) {
  return (
    <div className="section-head">
      <span className="section-num" aria-hidden="true">{num}</span>
      <h2 id={id}>{title}</h2>
      {sub && <span className="muted small">{sub}</span>}
      <span className="section-rule" aria-hidden="true" />
    </div>
  );
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

function initials(name = ""): string {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("");
}

/** Production countdown: D-4 before the due date, D-DAY on it, D+2 when overdue. */
function countdown(day: string): { label: string; tone: string } {
  const diff = daysBetween(TODAY, day);
  if (diff < 0) return { label: `D+${-diff}`, tone: "red" };
  if (diff === 0) return { label: "D-DAY", tone: "amber" };
  return { label: `D-${diff}`, tone: diff <= 3 ? "amber" : "grey" };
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

  return (
    <div className="page">
      <header className="hero">
        <div>
          <div className="eyebrow">
            FrameWorks Studio · {WEEKDAY.format(parseDay(TODAY))} {formatDate(TODAY)} · {active.length} active productions
          </div>
          <h1 className="hero-title">Studio Overview</h1>
          <p className="muted">Your studio at a glance. Projects, people, production and profitability.</p>
        </div>
        <div className="toolbar">
          <Link href="/schedule" className="button"><CalendarRange size={16} strokeWidth={1.75} aria-hidden="true" /> Schedule</Link>
          <Link href="/projects/new" className="button primary">
            <Icon name="plus" size={16} /> New project
          </Link>
        </div>
      </header>

      <section className="status-strip" aria-label="Today in the studio">
        <a href="#shoots" className="status-cell">
          <span className="eyebrow">On set today</span>
          <strong className={shootsToday > 0 ? "tone-lime" : ""}>{shootsToday}</strong>
          <span className="muted small">{shootsToday === 1 ? "shoot" : "shoots"}</span>
        </a>
        <a href="#shoots" className="status-cell">
          <span className="eyebrow">Shoots · 7 days</span>
          <strong>{shootsThisWeek}</strong>
          <span className="muted small">scheduled</span>
        </a>
        <a href="#deliverables-due" className="status-cell">
          <span className="eyebrow">In production</span>
          <strong>{inWork}</strong>
          <span className="muted small">deliverables</span>
        </a>
        <a href="#deliverables-due" className="status-cell">
          <span className="eyebrow">Awaiting client</span>
          <strong className={awaitingApproval > 0 ? "tone-amber" : ""}>{awaitingApproval}</strong>
          <span className="muted small">for approval</span>
        </a>
        <a href="#deliverables-due" className="status-cell">
          <span className="eyebrow">Due · 7 days</span>
          <strong className={dueThisWeek > 0 ? "tone-amber" : ""}>{dueThisWeek}</strong>
          <span className="muted small">deliverables</span>
        </a>
        <a href="#conflicts" className="status-cell">
          <span className="eyebrow">Conflicts</span>
          <strong className={conflicts.length > 0 ? "tone-red" : "tone-green"}>{conflicts.length}</strong>
          <span className="muted small">double bookings</span>
        </a>
      </section>

      {/* ---------- 1. Production at a glance ---------- */}
      <section className="section-block" aria-labelledby="production">
        <SectionTitle id="production" num="01" title="Production at a glance" sub={`${active.length} active projects`} />

        <div className="grid-3">
          <section className="card control-centre">
            <div className="card-header">
              <div>
                <div className="eyebrow">Control centre</div>
                <h2>Needs attention</h2>
              </div>
              <div className="chip-group">
                {critical > 0 && <Pill tone="red">{critical} critical</Pill>}
                {alerts.length - critical > 0 && <Pill tone="amber">{alerts.length - critical} to watch</Pill>}
                <span className="muted small">{attention.length} of {db.projects.length} projects</span>
              </div>
            </div>
            {attention.length === 0 ? (
              <p className="empty">No project needs attention. Deadlines, budgets and bookings are on track.</p>
            ) : (
              <div className="lanes">
                {ALERT_GROUPS.map(({ category, icon: GroupIcon, hint }) => {
                  // Most severe first; the project order from projectsNeedingAttention breaks ties.
                  const rows = attention
                    .flatMap(({ project: p, reasons }) => reasons.filter((r) => r.category === category).map((r) => ({ p, r })))
                    .sort((x, y) => Number(y.r.severity === "high") - Number(x.r.severity === "high"));
                  return (
                    <div key={category} className="alert-group lane">
                      <h3 className="alert-group-title">
                        <GroupIcon size={14} strokeWidth={2} aria-hidden="true" /> {category}
                        <span className="tab-count">{rows.length}</span>
                      </h3>
                      <p className="lane-hint">{hint}</p>
                      {rows.length === 0 ? (
                        <p className="lane-clear"><CheckCircle2 size={14} strokeWidth={2} aria-hidden="true" /> All clear</p>
                      ) : (
                        <ul className="alert-tiles">
                          {rows.map(({ p, r }) => (
                            <li key={`${p.id}-${r.label}`} className={`alert-tile ${r.severity}`}>
                              <div className="project-cell">
                                <ProjectThumb project={p} size={24} />
                                <div style={{ minWidth: 0 }}>
                                  <Link href={`/projects/${p.id}`} className="cell-title">{p.name}</Link>
                                  <div className="cell-sub">{p.client.name}</div>
                                </div>
                              </div>
                              <div className="alert-detail">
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

          <section className="card" id="deliverables-due">
            <div className="card-header">
              <div>
                <div className="eyebrow">Overdue and next {HORIZON_DAYS} days</div>
                <h2>Upcoming deliverables</h2>
              </div>
              <Link href="/deliverables" className="small">All deliverables</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="empty">No deliverables are due in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list deliverable-list">
                {upcoming.map((d) => {
                  const cd = countdown(d.dueDate);
                  return (
                    <li key={d.id}>
                      <div className="project-cell" style={{ minWidth: 0 }}>
                        <DeliverableThumb d={d} />
                        <div style={{ minWidth: 0 }}>
                          <Link href={`/projects/${d.projectId}?tab=deliverables`} className="cell-title">{d.name}</Link>
                          <div className="cell-sub">{project(d.projectId)?.client.name}</div>
                          <StageTrack d={d} />
                        </div>
                      </div>
                      <div className="due-block">
                        <span className={`countdown tone-${cd.tone}`} title={relativeDue(d.dueDate)}>{cd.label}</span>
                        <span className={`cell-sub nowrap ${isDeliverableOverdue(d) ? "negative" : ""}`}>{formatShortDate(d.dueDate)}</span>
                      </div>
                    </li>
                  );
                })}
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
                        <td><DeliverableSummary ratio={prog.ratio} counts={deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id))} compact /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {active.length === 0 && <p className="empty">No active projects. Create a project to start.</p>}
            </div>
          </section>

          <section className="card call-sheet" id="shoots">
            <div className="card-header">
              <div>
                <div className="eyebrow">Call sheet · next {HORIZON_DAYS} days</div>
                <h2>Upcoming shoots</h2>
              </div>
              <Link href="/schedule" className="small">Open schedule</Link>
            </div>
            {shoots.length === 0 ? (
              <p className="empty">No shoots in the next {HORIZON_DAYS} days.</p>
            ) : (
              <ul className="list">
                {shoots.map((b) => {
                  const p = project(b.projectId);
                  const clashes = conflicts.filter((c) => c.first.id === b.id || c.second.id === b.id);
                  const crew = b.memberIds.map((id) => member(id));
                  return (
                    <li key={b.id} id={`shoot-${b.id}`} className="shoot-row">
                      <div className="date-block" aria-label={`${formatShortDate(b.start)}${b.end !== b.start ? ` to ${formatShortDate(b.end)}` : ""}`}>
                        <span className="date-day">{Number(b.start.slice(8))}{b.end !== b.start && `–${Number(b.end.slice(8))}`}</span>
                        <span className="date-month">{MONTH.format(parseDay(b.start)).toUpperCase()}</span>
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <Link href={`/projects/${b.projectId}?tab=schedule#booking-${b.id}`} className="cell-title">
                          <Camera size={13} strokeWidth={2} className="tone-lime" aria-hidden="true" /> {b.title}
                        </Link>
                        <div className="cell-sub">
                          {p?.client.name}
                          {b.location && <> · <MapPin size={11} strokeWidth={2} aria-hidden="true" /> {b.location}</>}
                        </div>
                        <div className="crew-line">
                          <span className="avatar-stack" title={crew.map((m) => m?.name).join(", ")}>
                            {crew.slice(0, 4).map((m) => (
                              <span key={m?.id} className="mini-avatar">{initials(m?.name)}</span>
                            ))}
                            {crew.length > 4 && <span className="mini-avatar more">+{crew.length - 4}</span>}
                          </span>
                          <span className="muted small"><Users size={11} strokeWidth={2} aria-hidden="true" /> {crew.length} crew</span>
                          <span className="muted small"><Package size={11} strokeWidth={2} aria-hidden="true" /> {b.equipmentIds.length} kit</span>
                        </div>
                        {clashes.length > 0 && (
                          <div className="chip-group" style={{ marginTop: "0.25rem" }}>
                            {clashes.map((c) => (
                              <a key={conflictKey(c)} href={`#${conflictKey(c)}`} className="pill red" title="Show this conflict">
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

        <section className="card pipeline" aria-label="Deliverable progress">
          <div className="card-header">
            <h2>Deliverable progress</h2>
            <Link href="/deliverables" className="small">Open deliverables</Link>
          </div>
          <div className="card-body">
            <div className="pipeline-bar" aria-hidden="true">
              {studioCounts.delivered > 0 && <span className="tint-green" style={{ flex: studioCounts.delivered }} />}
              {inWork > 0 && <span className="tint-blue" style={{ flex: inWork }} />}
              {inReview > 0 && <span className="tint-amber" style={{ flex: inReview }} />}
              {studioCounts.notStarted > 0 && <span className="tint-grey" style={{ flex: studioCounts.notStarted }} />}
            </div>
            <div className="pipeline-counts">
              <div><span className="swatch tone-green" /><span className="muted">Delivered</span><strong className="num">{studioCounts.delivered}</strong></div>
              <div>
                <span className="swatch tone-blue" /><span className="muted">In progress</span><strong className="num">{studioCounts.inProgress}</strong>
                <span className="muted small">({inWork} in production, <span className="tone-amber">{inReview} in client review</span>)</span>
              </div>
              <div><span className="swatch tone-grey" /><span className="muted">Not started</span><strong className="num">{studioCounts.notStarted}</strong></div>
            </div>
            <p className="muted small" style={{ marginTop: "0.75rem" }}>
              {activeDeliverables.length} deliverables across {active.length} active projects · {awaitingApproval} awaiting client approval · {changesRequested} with changes requested
            </p>
          </div>
        </section>
      </section>

      {/* ---------- 2. Studio operations ---------- */}
      <section className="section-block" aria-labelledby="operations">
        <SectionTitle id="operations" num="02" title="Studio operations" sub="Crew, equipment and scheduling" />
        <div className="grid-2">
          <section className="card">
            <div className="card-header">
              <h2>Available today</h2>
              <Link href="/resources" className="small">Open resources</Link>
            </div>
            <div className="card-body crew-board">
              <div className="board-row">
                <span className="eyebrow">Crew · {people.filter((x) => x.member.kind === "Team" && !x.today).length} of {people.filter((x) => x.member.kind === "Team").length} free</span>
                <div className="board-chips">
                  {people.filter((x) => x.member.kind === "Team").map(({ member: m, today }) => (
                    <Link key={m.id} href={`/resources?resource=${m.id}`} className={`board-chip ${today ? "busy" : "free"}`} title={today ? `${m.name}: booked on ${today.title}` : `${m.name}: available`}>
                      <span className="mini-avatar">{initials(m.name)}</span>
                      {m.name.split(" ")[0]}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="board-row">
                <span className="eyebrow">Freelancers · {people.filter((x) => x.member.kind === "Freelancer" && !x.today).length} of {people.filter((x) => x.member.kind === "Freelancer").length} free</span>
                <div className="board-chips">
                  {people.filter((x) => x.member.kind === "Freelancer").map(({ member: m, today }) => (
                    <Link key={m.id} href={`/resources?resource=${m.id}`} className={`board-chip ${today ? "busy" : "free"}`} title={today ? `${m.name}: booked on ${today.title}` : `${m.name}: available`}>
                      <span className="mini-avatar">{initials(m.name)}</span>
                      {m.name.split(" ")[0]}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="board-row">
                <span className="eyebrow">
                  Equipment · {kit.filter((k) => !k.today && !k.item.inMaintenance).length} of {kit.length} free
                  {kit.some((k) => k.item.inMaintenance) && ` · ${kit.filter((k) => k.item.inMaintenance).length} in maintenance`}
                </span>
                <div className="board-chips">
                  {kit.map(({ item: q, today }) => (
                    <Link
                      key={q.id}
                      href={`/resources?resource=${q.id}`}
                      className={`board-chip ${q.inMaintenance ? "down" : today ? "busy" : "free"}`}
                      title={`${q.name}: ${q.inMaintenance ? "in maintenance" : today ? `booked on ${today.title}` : "available"}`}
                    >
                      <KitIcon category={q.category} size={13} />
                      {q.name.split(" ").slice(0, 2).join(" ")}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="legend">
                <span className="tone-green"><i className="swatch" /> Free</span>
                <span className="tone-amber"><i className="swatch" /> Booked today</span>
                <span className="tone-red"><i className="swatch" /> Maintenance</span>
              </div>
              <p className="muted small">
                {bookedToday.length === 0
                  ? "No bookings today."
                  : `Booked today: ${bookedToday.map((b) => `${b.title} (${project(b.projectId)?.client.name})`).join(", ")}.`}
              </p>
            </div>
          </section>

          <section className="card conflicts-card" id="conflicts">
            <div className="card-header">
              <h2>Upcoming conflicts</h2>
              <span className="muted small">Next {HORIZON_DAYS} days</span>
            </div>
            {conflicts.length === 0 ? (
              <p className="empty">No double bookings ahead.</p>
            ) : (
              <ul className="list">
                {conflicts.map((c) => (
                  <li key={conflictKey(c)} id={conflictKey(c)}>
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/resources?resource=${c.resourceId}`} className="cell-title">{resourceName(c)}</Link>
                      <div className="cell-sub">
                        {[c.first, c.second].map((b, i) => (
                          <span key={b.id}>
                            {i > 0 && " and "}
                            <Link href={`/projects/${b.projectId}?tab=schedule#booking-${b.id}`}>{b.title}</Link> ({project(b.projectId)?.client.name})
                            {b.kind === "Shoot" && shoots.some((x) => x.id === b.id) && (
                              <> · <a href={`#shoot-${b.id}`}>in Upcoming shoots</a></>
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

      {/* ---------- 3. Business performance ---------- */}
      <section className="section-block" aria-labelledby="business">
        <SectionTitle id="business" num="03" title="Business performance" sub="Realized against forecast" />
        <div className="kpi-groups">
          <div>
            <h3 className="kpi-group-title">Realized <span className="muted small">· {deliveredCount} delivered {deliveredCount === 1 ? "project" : "projects"}</span></h3>
            <div className="kpis">
              <Kpi label="Recognized revenue" value={formatMoney(totals.recognized)} sub="Contract value of delivered work" />
              <Kpi
                label="Realized profit"
                value={formatMoney(totals.realizedProfit)}
                tone={totals.realizedProfit < 0 ? "negative" : "positive"}
                sub={`${formatPercent(totals.realizedMargin)} margin, before overheads`}
              />
            </div>
          </div>
          <div>
            <h3 className="kpi-group-title">Forecast <span className="muted small">· all {db.projects.length} projects</span></h3>
            <div className="kpis">
              <Kpi label="Contracted revenue" value={formatMoney(totals.contract)} sub="Signed contract values" />
              <Kpi label="Current expenses" value={formatMoney(totals.actual)} sub="Recorded to date" />
              <Kpi label="Forecast expenses" value={formatMoney(totals.forecastExpenses)} sub="Expected at completion" />
              <div className="kpi-feature">
                <Kpi
                  label="Forecast project profit"
                  value={formatMoney(totals.forecastProfit)}
                  tone={totals.forecastProfit < 0 ? "negative" : undefined}
                  sub={`${formatPercent(totals.forecastMargin)} forecast margin`}
                />
              </div>
              <Kpi
                label="Budget utilization"
                value={formatPercent(totals.budgetUsed)}
                tone={totals.budgetUsed > 1 ? "negative" : undefined}
                sub={
                  <>
                    Current ÷ estimated budget
                    {overBudget > 0 && <span className="negative"> · {overBudget} over</span>}
                  </>
                }
              />
            </div>
          </div>
        </div>
        <p className="muted small">
          Revenue is recognized when a project is delivered. Realized figures cover delivered projects only. Forecast figures cover every
          project and assume open projects spend their full estimate. Margin = profit ÷ revenue.{" "}
          <Link href="/financials">How the figures are calculated</Link>
        </p>

        <details className="card collapsible">
          <summary className="card-header">
            <h2>Project budgets</h2>
            <span className="muted small">
              {budgets.length} projects
              {overBudget > 0 && <span className="negative"> · {overBudget} over budget</span>} · current profit before overheads, per project
            </span>
            <span className="collapsible-toggle small" aria-hidden="true" />
          </summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th className="right">Contract value</th>
                  <th className="right">Current expenses</th>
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
          <p className="small" style={{ padding: "0.75rem 1rem" }}><Link href="/financials">Open Financials for forecast and realized figures per project</Link></p>
        </details>
      </section>
    </div>
  );
}
