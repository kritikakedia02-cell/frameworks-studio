"use client";

import Link from "next/link";
import { useState } from "react";
import { conflictsFor } from "@/lib/calc";
import { formatShortDate } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, Project } from "@/lib/types";
import { BookingForm } from "@/components/booking-form";
import { ConfirmButton, Pill } from "@/components/ui";

export function ScheduleTab({ project, bookings }: { project: Project; bookings: Booking[] }) {
  const { db, removeBooking } = useStore();
  const { member, equipment } = useLookups();
  const [adding, setAdding] = useState(bookings.length === 0);
  const sorted = [...bookings].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <section className="card">
      <div className="card-header">
        <h2>Production schedule</h2>
        <div className="toolbar">
          <Link href="/schedule" className="small">Open studio calendar</Link>
          {!adding && <button type="button" className="small primary" onClick={() => setAdding(true)}>Schedule production</button>}
        </div>
      </div>
      {adding && <BookingForm projectId={project.id} onDone={() => setAdding(false)} />}
      {sorted.length === 0 ? (
        <p className="empty">Nothing is scheduled. Book the shoot days, the crew and the kit above.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Dates</th><th>Booking</th><th>People</th><th>Equipment</th><th /></tr>
            </thead>
            <tbody>
              {sorted.map((b) => {
                const clashes = conflictsFor(b, db.bookings);
                return (
                  <tr key={b.id} id={`booking-${b.id}`}>
                    <td className="num">
                      {formatShortDate(b.start)}
                      {b.end !== b.start && ` – ${formatShortDate(b.end)}`}
                    </td>
                    <td>
                      <div className="cell-title">{b.title}</div>
                      <div className="cell-sub">{b.kind}{b.location && ` · ${b.location}`}</div>
                      {clashes.length > 0 && <Pill tone="red">{clashes.length} {clashes.length === 1 ? "clash" : "clashes"}</Pill>}
                    </td>
                    <td className="small">{b.memberIds.map((id) => member(id)?.name).join(", ") || "—"}</td>
                    <td className="small">{b.equipmentIds.map((id) => equipment(id)?.name).join(", ") || "—"}</td>
                    <td className="right">
                      <ConfirmButton label="Remove" confirmLabel="Remove booking" onConfirm={() => removeBooking(b.id)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
