"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, Flag } from "lucide-react";
import { conflictsFor, covers, findConflicts } from "@/lib/calc";
import { addDays, formatShortDate, parseDay, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, BookingKind, IsoDate } from "@/lib/types";
import { BookingForm } from "@/components/booking-form";
import { PageHeader, StatusStrip } from "@/components/ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

const KIND_CLASS: Record<BookingKind, string> = {
  Shoot: "shoot",
  Recce: "prep",
  Review: "prep",
  Edit: "post",
  "Voice-over": "post",
};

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

  const shootDays = days.filter((d) => d.slice(0, 7) === month && monthBookings.some((b) => b.kind === "Shoot" && covers(b, d))).length;
  const open = (b: Booking) => router.push(`/projects/${b.projectId}?tab=schedule`);

  return (
    <div className="page">
      <PageHeader
        eyebrow={<>Shoot calendar · {MONTH.format(parseDay(`${month}-01`))} · {monthBookings.filter((b) => b.kind === "Shoot").length} shoots</>}
        title="Schedule"
        subtitle="Shoots, edits, deadlines and who is booked where."
        actions={!adding && <button type="button" className="primary" onClick={() => setAdding(true)}>New booking</button>}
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
        <div className="banner danger" role="status">
          <div>
            <strong>{conflicts.length} resource {conflicts.length === 1 ? "conflict" : "conflicts"}.</strong>
            <ul style={{ margin: "0.25rem 0 0 1.1rem" }}>
              {conflicts.map((c, i) => (
                <li key={i}>
                  {c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name} is booked twice on {formatShortDate(c.from)}
                  {c.to !== c.from && ` to ${formatShortDate(c.to)}`}:{" "}
                  <Link href={`/projects/${c.first.projectId}?tab=schedule`}>{c.first.title}</Link> ({project(c.first.projectId)?.client.name}) and{" "}
                  <Link href={`/projects/${c.second.projectId}?tab=schedule`}>{c.second.title}</Link> ({project(c.second.projectId)?.client.name}).
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {adding && (
        <section className="card">
          <div className="card-header"><h2>New booking</h2></div>
          <BookingForm onDone={() => setAdding(false)} />
        </section>
      )}

      <div className="toolbar">
        <button type="button" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <strong style={{ minWidth: "9rem", textAlign: "center" }}>{MONTH.format(parseDay(`${month}-01`))}</strong>
        <button type="button" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        <button type="button" className="ghost" onClick={() => setMonth(TODAY.slice(0, 7))}>Today</button>
        <span className="spacer" />
        <select aria-label="Filter by project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="all">All projects</option>
          {db.projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>)}
        </select>
        <select aria-label="Filter by person or equipment" value={resource} onChange={(e) => setResource(e.target.value)}>
          <option value="all">All people and equipment</option>
          <optgroup label="People">
            {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </optgroup>
          <optgroup label="Equipment">
            {db.equipment.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </optgroup>
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={showDeadlines} onChange={(e) => setShowDeadlines(e.target.checked)} /> Deadlines
        </label>
      </div>

      <section className="card">
        <div className="calendar" role="grid" aria-label="Month calendar">
          {WEEKDAYS.map((w) => <div key={w} className="calendar-head">{w}</div>)}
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
              <div key={day} className={`calendar-day ${inMonth ? "" : "outside"} ${day === TODAY ? "today" : ""}`}>
                <div className="day-number"><span>{Number(day.slice(8))}</span></div>
                {dayBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`event ${KIND_CLASS[b.kind]} ${conflictsFor(b, db.bookings).some((c) => c.from <= day && day <= c.to) ? "conflict" : ""}`}
                    title={`${b.title} · ${project(b.projectId)?.name} · ${b.memberIds.map((id) => member(id)?.name).join(", ")}`}
                    onClick={() => open(b)}
                  >
                    {b.kind === "Shoot" && <Camera size={11} strokeWidth={2.25} aria-hidden="true" />} {b.title}
                  </button>
                ))}
                {deadlines.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="event deadline" title={`${p.name} final deadline`}>
                    <Flag size={11} strokeWidth={2.25} aria-hidden="true" /> Deadline: {p.client.name}
                  </Link>
                ))}
                {dues.map((d) => (
                  <Link key={d.id} href={`/projects/${d.projectId}?tab=deliverables`} className="event due" title={`${d.name} due`}>
                    Due: {d.name}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <div className="legend">
        <span style={{ color: "var(--accent)" }}><i className="swatch" /> Shoot</span>
        <span style={{ color: "var(--violet)" }}><i className="swatch" /> Recce or review</span>
        <span style={{ color: "var(--green)" }}><i className="swatch" /> Edit or voice-over</span>
        <span style={{ color: "var(--red)" }}><i className="swatch" /> Project deadline</span>
        <span style={{ color: "var(--amber)" }}><i className="swatch" /> Deliverable due</span>
        <span>Red outline: double booking</span>
      </div>

      <section className="card">
        <div className="card-header">
          <h2>Team and equipment bookings</h2>
          <span className="muted small">{monthBookings.length} this month</span>
        </div>
        {monthBookings.length === 0 ? (
          <p className="empty">No bookings this month. Select New booking to schedule one.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Dates</th><th>Booking</th><th>Project</th><th>People</th><th>Equipment</th></tr>
              </thead>
              <tbody>
                {monthBookings.map((b) => (
                  <tr key={b.id} className="clickable" onClick={() => open(b)}>
                    <td className="num">{formatShortDate(b.start)}{b.end !== b.start && ` – ${formatShortDate(b.end)}`}</td>
                    <td>
                      <div className="cell-title">{b.kind === "Shoot" && <Camera size={13} strokeWidth={2} className="tone-lime" aria-hidden="true" />} {b.title}</div>
                      <div className="cell-sub">{b.kind}{b.location && ` · ${b.location}`}</div>
                    </td>
                    <td>{project(b.projectId)?.name}<div className="cell-sub">{project(b.projectId)?.client.name}</div></td>
                    <td className="small">{b.memberIds.map((id) => member(id)?.name).join(", ") || "—"}</td>
                    <td className="small">{b.equipmentIds.map((id) => equipment(id)?.name).join(", ") || "—"}</td>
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
