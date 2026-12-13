"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Flag } from "lucide-react";
import { conflictsFor, covers, findConflicts } from "@/lib/calc";
import { addDays, formatShortDate, parseDay, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, BookingKind, IsoDate } from "@/lib/types";
import { BookingForm } from "@/components/booking-form";
import { CARD, CARD_HEAD, CARD_TITLE, EMPTY, PAGE, ROW_LINK, SUB, TABLE, THEAD, TOOLBAR } from "@/components/ds";
import { PageHeader } from "@/components/ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

const KIND_CLASS: Record<BookingKind, string> = {
  Shoot: "border-primary bg-primary/15 font-semibold text-base-content",
  Recce: "border-accent bg-accent/15 text-accent",
  Review: "border-accent bg-accent/15 text-accent",
  Edit: "border-success bg-success/15 text-success",
  "Voice-over": "border-success bg-success/15 text-success",
};

/** A calendar chip: a coloured left edge on a soft fill, one line, truncated. */
const EVENT = "flex w-full items-center gap-1 truncate rounded-sm border-0 border-l-[3px] px-1.5 py-0.5 text-left text-[11.5px] font-medium leading-snug hover:no-underline";
const CONFLICT = "outline outline-[1.5px] -outline-offset-[1.5px] outline-error ring-2 ring-error/20";

/** What the phone tooltip says about a calendar label, and where that label is on screen. */
interface Tip {
  heading: string;
  lines: string[];
  href: string;
  at: DOMRect;
}

/** On a phone the labels are too narrow to read, so a tap explains one first. It sits in the browser's top layer, which closes it on an outside tap or Escape. */
function ChipTip({ tip }: { tip: Tip | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tip) return;
    const el = box.current;
    el?.showPopover();
    el?.focus({ preventScroll: true });
    const close = () => el?.hidePopover();
    window.addEventListener("scroll", close, { passive: true });
    return () => window.removeEventListener("scroll", close);
  }, [tip]);
  if (!tip) return null;

  const width = 264;
  const centre = tip.at.left + tip.at.width / 2;
  const left = Math.max(12, Math.min(centre - width / 2, document.documentElement.clientWidth - width - 12));
  const below = tip.at.bottom < window.innerHeight / 2;
  return (
    <div
      ref={box}
      popover="auto"
      role="dialog"
      aria-label={tip.heading}
      tabIndex={-1}
      className="m-0 overflow-visible rounded-field bg-base-content p-4 text-[13px] text-base-100 shadow-xl outline-none"
      style={{ width, left, right: "auto", top: below ? tip.at.bottom + 10 : "auto", bottom: below ? "auto" : window.innerHeight - tip.at.top + 10 }}
    >
      <span className={`absolute size-3 rotate-45 bg-base-content ${below ? "-top-1.5" : "-bottom-1.5"}`} style={{ left: Math.max(10, Math.min(centre - left - 6, width - 22)) }} aria-hidden="true" />
      <p className="text-sm font-semibold">{tip.heading}</p>
      {tip.lines.map((line) => <p key={line} className="mt-1 text-base-100/80">{line}</p>)}
      <Link href={tip.href} className="mt-1 inline-block py-2 font-medium underline underline-offset-4">Open project</Link>
    </div>
  );
}

function shiftMonth(month: string, by: number): string {
  const at = parseDay(`${month}-01`);
  at.setUTCMonth(at.getUTCMonth() + by);
  return at.toISOString().slice(0, 7);
}

/** Monday-first days covering the whole month, padded to full weeks. */
function monthGrid(month: string): IsoDate[] {
  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  let day = addDays(first, -((parseDay(first).getUTCDay() + 6) % 7));
  const end = addDays(last, (7 - parseDay(last).getUTCDay()) % 7);
  const days: IsoDate[] = [];
  for (; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

export default function SchedulePage() {
  const { db } = useStore();
  const { project, member, equipment } = useLookups();
  const router = useRouter();
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const [projectId, setProjectId] = useState("all");
  const [resource, setResource] = useState("all");
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [adding, setAdding] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);

  const bookings = db.bookings.filter(
    (b) =>
      (projectId === "all" || b.projectId === projectId) &&
      (resource === "all" || b.memberIds.includes(resource) || b.equipmentIds.includes(resource)),
  );
  const conflicts = findConflicts(db.bookings).filter((c) => c.to >= TODAY);
  const days = monthGrid(month);
  const monthBookings = bookings
    .filter((b) => b.start.slice(0, 7) <= month && b.end.slice(0, 7) >= month)
    .sort((a, b) => a.start.localeCompare(b.start));

  const open = (b: Booking) => router.push(`/projects/${b.projectId}?tab=schedule`);
  const names = (ids: string[], find: (id: string) => { name: string } | undefined) => ids.map((id) => find(id)?.name).join(", ");

  /** Phone widths only: shows the tooltip instead of leaving the calendar. Wider screens have room for hover text. */
  function explain(e: React.MouseEvent<HTMLElement>, about: Omit<Tip, "at">): boolean {
    if (!window.matchMedia("(max-width: 639px)").matches) return false;
    e.preventDefault();
    setTip({ ...about, lines: about.lines.filter(Boolean), at: e.currentTarget.getBoundingClientRect() });
    return true;
  }

  return (
    <div className={PAGE}>
      <PageHeader
        title="Schedule"
        actions={!adding && <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>New booking</button>}
      />

      {conflicts.length > 0 && (
        <div className="alert alert-error alert-soft items-start border border-error/40" role="status">
          <div>
            <strong>{conflicts.length} resource {conflicts.length === 1 ? "conflict" : "conflicts"}.</strong>
            <ul className="ml-5 mt-1 list-disc">
              {conflicts.map((c, i) => (
                <li key={i}>
                  {c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name} is booked twice on {formatShortDate(c.from)}
                  {c.to !== c.from && ` to ${formatShortDate(c.to)}`}:{" "}
                  <Link href={`/projects/${c.first.projectId}?tab=schedule`} className="link">{c.first.title}</Link> ({project(c.first.projectId)?.client.name}) and{" "}
                  <Link href={`/projects/${c.second.projectId}?tab=schedule`} className="link">{c.second.title}</Link> ({project(c.second.projectId)?.client.name}).
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {adding && (
        <section className={CARD}>
          <div className={CARD_HEAD}><h2 className={CARD_TITLE}>New booking</h2></div>
          <BookingForm onDone={() => setAdding(false)} />
        </section>
      )}

      <div className={TOOLBAR}>
        <div className="join">
          <button type="button" className="btn btn-neutral btn-sm join-item" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <strong className="join-item flex min-w-36 items-center justify-center border-y border-base-300 bg-base-200 px-3 text-sm">{MONTH.format(parseDay(`${month}-01`))}</strong>
          <button type="button" className="btn btn-neutral btn-sm join-item" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(TODAY.slice(0, 7))}>Today</button>
        <span className="flex-1" />
        <select className="select select-sm w-auto max-w-64" aria-label="Filter by project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="all">All projects</option>
          {db.projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>)}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by person or equipment" value={resource} onChange={(e) => setResource(e.target.value)}>
          <option value="all">All people and equipment</option>
          <optgroup label="People">
            {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </optgroup>
          <optgroup label="Equipment">
            {db.equipment.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </optgroup>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={showDeadlines} onChange={(e) => setShowDeadlines(e.target.checked)} /> Deadlines
        </label>
      </div>

      <section className={CARD}>
        <div className="grid grid-cols-7" role="grid" aria-label="Month calendar">
          {WEEKDAYS.map((w) => <div key={w} className="border-b border-base-300 bg-base-300 p-2 text-xs font-semibold text-base-content/70">{w}</div>)}
          {days.map((day) => {
            const inMonth = day.slice(0, 7) === month;
            const dayBookings = bookings.filter((b) => covers(b, day));
            const deadlines = showDeadlines
              ? db.projects.filter((p) => p.deadline === day && (projectId === "all" || p.id === projectId))
              : [];
            const dues = showDeadlines
              ? db.deliverables.filter((d) => d.dueDate === day && d.status !== "Delivered" && (projectId === "all" || d.projectId === projectId))
              : [];
            return (
              <div
                key={day}
                className={`flex min-h-[84px] min-w-0 flex-col gap-[3px] border-b border-r border-base-300 p-1.5 lg:min-h-[116px] [&:nth-child(7n)]:border-r-0 ${inMonth ? "" : "bg-base-300/40"}`}
              >
                <div className={`font-mono text-xs font-semibold ${inMonth ? "text-base-content/70" : "text-base-content/25"}`}>
                  <span className={day === TODAY ? "inline-grid size-5 place-items-center rounded-full bg-primary text-primary-content" : ""}>{Number(day.slice(8))}</span>
                </div>
                {dayBookings.map((b) => {
                  const clash = conflictsFor(b, db.bookings).some((c) => c.from <= day && day <= c.to);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`${EVENT} ${KIND_CLASS[b.kind]} ${clash ? CONFLICT : ""}`}
                      title={`${b.title} · ${project(b.projectId)?.name} · ${b.memberIds.map((id) => member(id)?.name).join(", ")}`}
                      onClick={(e) => {
                        const explained = explain(e, {
                          heading: b.title,
                          lines: [
                            `${b.kind}, ${formatShortDate(b.start)}${b.end === b.start ? "" : ` to ${formatShortDate(b.end)}`}`,
                            `${project(b.projectId)?.name}, ${project(b.projectId)?.client.name}`,
                            names(b.memberIds, member),
                            names(b.equipmentIds, equipment),
                            b.location ?? "",
                            clash ? "Double booking on this day" : "",
                          ],
                          href: `/projects/${b.projectId}?tab=schedule`,
                        });
                        if (!explained) open(b);
                      }}
                    >
                      {b.kind === "Shoot" && <Camera size={11} strokeWidth={2.25} aria-hidden="true" />} {b.title}
                    </button>
                  );
                })}
                {deadlines.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className={`${EVENT} border-error bg-error/15 text-base-content`} title={`${p.name} final deadline`}
                    onClick={(e) => explain(e, { heading: `Deadline: ${p.name}`, lines: [p.client.name, `Final delivery ${formatShortDate(day)}`], href: `/projects/${p.id}` })}>
                    <Flag size={11} strokeWidth={2.25} aria-hidden="true" /> Deadline: {p.client.name}
                  </Link>
                ))}
                {dues.map((d) => (
                  <Link key={d.id} href={`/projects/${d.projectId}?tab=deliverables`} className={`${EVENT} border-warning bg-warning/15 text-warning`} title={`${d.name} due`}
                    onClick={(e) => explain(e, { heading: `Due: ${d.name}`, lines: [`${project(d.projectId)?.name}, ${project(d.projectId)?.client.name}`, `Due ${formatShortDate(day)}`, member(d.ownerId ?? "")?.name ?? "No owner"], href: `/projects/${d.projectId}?tab=deliverables` })}>
                    Due: {d.name}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <ChipTip tip={tip} />

      <div className="flex flex-wrap gap-4 text-xs text-base-content/70">
        <span className="inline-flex items-center gap-1.5"><span className="status status-primary" /> Shoot</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-accent" /> Recce or review</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-success" /> Edit or voice-over</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-error" /> Project deadline</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-warning" /> Deliverable due</span>
        <span>Red outline: double booking</span>
      </div>

      <details>
        <summary className="cursor-pointer text-base-content/70 hover:text-base-content">See the {monthBookings.length} bookings as a list</summary>
        <section className={`mt-4 ${CARD}`}>
        {monthBookings.length === 0 ? (
          <p className={EMPTY}>No bookings this month. Select New booking to schedule one.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE}>
              <thead className={THEAD}>
                <tr><th>Dates</th><th>Booking</th><th>Project</th><th>People</th><th>Equipment</th></tr>
              </thead>
              <tbody>
                {monthBookings.map((b) => (
                  <tr key={b.id} className={ROW_LINK} onClick={() => open(b)}>
                    <td className="whitespace-nowrap tabular-nums">{formatShortDate(b.start)}{b.end !== b.start && ` – ${formatShortDate(b.end)}`}</td>
                    <td>
                      <div className="inline-flex items-center gap-1.5 font-semibold">{b.kind === "Shoot" && <Camera size={13} strokeWidth={2} className="text-primary" aria-hidden="true" />} {b.title}</div>
                      <div className={SUB}>{b.kind}{b.location && ` · ${b.location}`}</div>
                    </td>
                    <td>{project(b.projectId)?.name}<div className={SUB}>{project(b.projectId)?.client.name}</div></td>
                    <td className="text-xs">{b.memberIds.map((id) => member(id)?.name).join(", ") || "—"}</td>
                    <td className="text-xs">{b.equipmentIds.map((id) => equipment(id)?.name).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </section>
      </details>
    </div>
  );
}
