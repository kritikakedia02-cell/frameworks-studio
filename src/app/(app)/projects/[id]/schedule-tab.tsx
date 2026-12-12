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
    <section className="card overflow-hidden border border-base-300 bg-base-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
        <h2 className="text-[15px] font-semibold">Production schedule</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/schedule" className="text-xs">Open studio calendar</Link>
          {!adding && <button type="button" className="btn btn-primary btn-xs" onClick={() => setAdding(true)}>Schedule production</button>}
        </div>
      </div>
      {adding && <BookingForm projectId={project.id} onDone={() => setAdding(false)} />}
      {sorted.length === 0 ? (
        <p className="p-4 text-base-content/60">Nothing is scheduled. Book the shoot days, the crew and the kit above.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead className="bg-base-300 text-base-content/60">
              <tr><th>Dates</th><th>Booking</th><th>People</th><th>Equipment</th><th /></tr>
            </thead>
            <tbody>
              {sorted.map((b) => {
                const clashes = conflictsFor(b, db.bookings);
                return (
                  <tr key={b.id} id={`booking-${b.id}`} className="target:bg-error/10 target:shadow-[inset_3px_0_0_var(--color-error)]">
                    <td className="tabular-nums">
                      {formatShortDate(b.start)}
                      {b.end !== b.start && ` – ${formatShortDate(b.end)}`}
                    </td>
                    <td>
                      <div className="font-semibold">{b.title}</div>
                      <div className="text-xs text-base-content/60">{b.kind}{b.location && ` · ${b.location}`}</div>
                      {clashes.length > 0 && <Pill tone="red">{clashes.length} {clashes.length === 1 ? "clash" : "clashes"}</Pill>}
                    </td>
                    <td className="text-xs">{b.memberIds.map((id) => member(id)?.name).join(", ") || "—"}</td>
                    <td className="text-xs">{b.equipmentIds.map((id) => equipment(id)?.name).join(", ") || "—"}</td>
                    <td className="text-right">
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
