"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, Flag } from "lucide-react";
import { conflictsFor, covers, findConflicts } from "@/lib/calc";
import { addDays, formatShortDate, parseDay, TODAY } from "@/lib/format";
import { can, visibleBookings, visibleDeliverables } from "@/lib/roles";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, BookingKind, IsoDate } from "@/lib/types";
import { BookingForm } from "@/components/booking-form";
import { CARD, CARD_HEAD, CARD_TITLE, EMPTY, PAGE, ROW_LINK, SUB, TABLE, THEAD, TOOLBAR } from "@/components/ds";
import { PageHeader, StatusStrip } from "@/components/ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

const KIND_CLASS: Record<BookingKind, string> = {
  Shoot: "border-primary bg-primary/15 font-semibold text-primary",
  Recce: "border-accent bg-accent/15 text-accent",
  Review: "border-accent bg-accent/15 text-accent",
  Edit: "border-success bg-success/15 text-success",
  "Voice-over": "border-success bg-success/15 text-success",
};

/** A calendar chip: a coloured left edge on a soft fill, one line, truncated. */
const EVENT = "flex w-full items-center gap-1 truncate rounded-sm border-0 border-l-[3px] px-1.5 py-0.5 text-left text-[11.5px] font-medium leading-snug hover:no-underline";
const CONFLICT = "outline outline-[1.5px] -outline-offset-[1.5px] outline-error ring-2 ring-error/20";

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
  const { db, viewer } = useStore();
  const { project, member, equipment } = useLookups();
  // Crew see only the bookings they are on and their own deadlines, and cannot book or open projects.
  const allBookings = visibleBookings(db.bookings, viewer);
  const canBook = can(viewer.role, "book");
  const router = useRouter();
  const [month, setMonth] = useState(TODAY.slice(0, 7));
  const [projectId, setProjectId] = useState("all");
  const [resource, setResource] = useState("all");
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [adding, setAdding] = useState(false);

  const bookings = allBookings.filter(
    (b) =>
      (projectId === "all" || b.projectId === projectId) &&
      (resource === "all" || b.memberIds.includes(resource) || b.equipmentIds.includes(resource)),
  );
  const conflicts = findConflicts(allBookings).filter((c) => c.to >= TODAY);
  const days = monthGrid(month);
  const monthBookings = bookings
    .filter((b) => b.start.slice(0, 7) <= month && b.end.slice(0, 7) >= month)
    .sort((a, b) => a.start.localeCompare(b.start));

  const shootDays = days.filter((d) => d.slice(0, 7) === month && monthBookings.some((b) => b.kind === "Shoot" && covers(b, d))).length;
  const open = (b: Booking) => {
    if (canBook) router.push(`/projects/${b.projectId}?tab=schedule`);
  };

  return (
    <div className={PAGE}>
      <PageHeader
        eyebrow={<>Shoot calendar · {MONTH.format(parseDay(`${month}-01`))} · {monthBookings.filter((b) => b.kind === "Shoot").length} shoots</>}
        title="Schedule"
        subtitle="Shoots, edits, deadlines and who is booked where."
        actions={canBook && !adding && <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>New booking</button>}
      />

      <StatusStrip
        label="This month"
        cells={[
          { label: "Shoots", value: monthBookings.filter((b) => b.kind === "Shoot").length, sub: "this month", tone: "lime" },
          { label: "Shoot days", value: shootDays, sub: "on set" },
          { label: "Crew booked", value: new Set(monthBookings.flatMap((b) => b.memberIds)).size, sub: "people" },
          { label: "Kit booked", value: new Set(monthBookings.flatMap((b) => b.equipmentIds)).size, sub: "items" },
          { label: "Conflicts", value: conflicts.length, sub: "double bookings", tone: conflicts.length > 0 ? "red" : "green" },
        ]}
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
          {WEEKDAYS.map((w) => <div key={w} className="border-b border-base-300 bg-base-300 p-2 text-xs font-semibold text-base-content/60">{w}</div>)}
          {days.map((day) => {
            const inMonth = day.slice(0, 7) === month;
            const dayBookings = bookings.filter((b) => covers(b, day));
            const deadlines = showDeadlines
              ? db.projects.filter((p) => p.deadline === day && (projectId === "all" || p.id === projectId))
              : [];
            const dues = showDeadlines
              ? visibleDeliverables(db.deliverables, viewer).filter((d) => d.dueDate === day && d.status !== "Delivered" && (projectId === "all" || d.projectId === projectId))
              : [];
            return (
              <div
                key={day}
                className={`flex min-h-[84px] min-w-0 flex-col gap-[3px] border-b border-r border-base-300 p-1.5 lg:min-h-[116px] [&:nth-child(7n)]:border-r-0 ${inMonth ? "" : "bg-base-300/40"}`}
              >
                <div className={`font-mono text-xs font-semibold ${inMonth ? "text-base-content/60" : "text-base-content/25"}`}>
                  <span className={day === TODAY ? "inline-grid size-5 place-items-center rounded-full bg-primary text-primary-content" : ""}>{Number(day.slice(8))}</span>
                </div>
                {dayBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`${EVENT} ${KIND_CLASS[b.kind]} ${conflictsFor(b, allBookings).some((c) => c.from <= day && day <= c.to) ? CONFLICT : ""}`}
                    title={`${b.title} · ${project(b.projectId)?.name} · ${b.memberIds.map((id) => member(id)?.name).join(", ")}`}
                    onClick={() => open(b)}
                  >
                    {b.kind === "Shoot" && <Camera size={11} strokeWidth={2.25} aria-hidden="true" />} {b.title}
                  </button>
                ))}
                {deadlines.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className={`${EVENT} border-error bg-error/15 text-error`} title={`${p.name} final deadline`}>
                    <Flag size={11} strokeWidth={2.25} aria-hidden="true" /> Deadline: {p.client.name}
                  </Link>
                ))}
                {dues.map((d) => (
                  <Link key={d.id} href={`/projects/${d.projectId}?tab=deliverables`} className={`${EVENT} border-warning bg-warning/15 text-warning`} title={`${d.name} due`}>
                    Due: {d.name}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap gap-4 text-xs text-base-content/60">
        <span className="inline-flex items-center gap-1.5"><span className="status status-primary" /> Shoot</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-accent" /> Recce or review</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-success" /> Edit or voice-over</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-error" /> Project deadline</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-warning" /> Deliverable due</span>
        <span>Red outline: double booking</span>
      </div>

      <section className={CARD}>
        <div className={CARD_HEAD}>
          <h2 className={CARD_TITLE}>Team and equipment bookings</h2>
          <span className={SUB}>{monthBookings.length} this month</span>
        </div>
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
    </div>
  );
}
