import { daysBetween, formatShortDate, TODAY } from "@/lib/format";
import type { Booking, Deliverable, IsoDate, Project } from "@/lib/types";
import { stageOf } from "./production";

/**
 * A project's production timeline: bookings on one track, deliverable due dates on another,
 * from the project start (or the first booking) to the deadline (or the last date shown).
 */
export function ProductionTimeline({ project, bookings, deliverables }: { project: Project; bookings: Booking[]; deliverables: Deliverable[] }) {
  const dates: IsoDate[] = [project.startDate, project.deadline, ...bookings.flatMap((b) => [b.start, b.end]), ...deliverables.map((d) => d.dueDate)];
  const from = dates.reduce((a, b) => (a < b ? a : b));
  const to = dates.reduce((a, b) => (a > b ? a : b));
  const span = Math.max(1, daysBetween(from, to) + 1);
  const left = (day: IsoDate) => `${(daysBetween(from, day) / span) * 100}%`;
  const width = (start: IsoDate, end: IsoDate) => `${((daysBetween(start, end) + 1) / span) * 100}%`;
  const showToday = TODAY >= from && TODAY <= to;

  const ROW = "grid grid-cols-[88px_1fr] items-center gap-3";
  const LABEL = "text-xs text-base-content/60";
  const TRACK = "relative h-6 rounded-md bg-base-300";
  const TODAY_LINE = "absolute -bottom-[3px] -top-[3px] w-0 border-l border-dashed border-base-content";
  const TICK = "absolute top-[5px] -ml-0.5 h-3.5 w-1 rounded-sm";
  const TICK_TONE = { done: "bg-success", late: "bg-error", due: "bg-warning" } as const;

  return (
    <div className="flex flex-col gap-2">
      <div className={ROW}>
        <span className={LABEL}>Bookings</span>
        <div className={TRACK}>
          {bookings.map((b) => (
            <span
              key={b.id}
              className={`absolute top-1.5 h-3 min-w-1.5 rounded ${b.kind === "Shoot" ? "bg-primary" : "bg-base-content/40"}`}
              style={{ left: left(b.start), width: width(b.start, b.end) }}
              title={`${b.kind}: ${b.title}, ${formatShortDate(b.start)}${b.end !== b.start ? ` – ${formatShortDate(b.end)}` : ""}`}
            />
          ))}
          {showToday && <span className={TODAY_LINE} style={{ left: left(TODAY) }} />}
        </div>
      </div>
      <div className={ROW}>
        <span className={LABEL}>Deliverables</span>
        <div className={TRACK}>
          {deliverables.map((d) => (
            <span
              key={d.id}
              className={`${TICK} ${TICK_TONE[stageOf(d) === "Delivered" ? "done" : d.dueDate < TODAY ? "late" : "due"]}`}
              style={{ left: left(d.dueDate) }}
              title={`${d.name}: due ${formatShortDate(d.dueDate)} (${stageOf(d)})`}
            />
          ))}
          <span className="absolute top-0 -ml-px h-6 w-[3px] rounded-sm bg-error" style={{ left: left(project.deadline) }} title={`Final deadline ${formatShortDate(project.deadline)}`} />
          {showToday && <span className={TODAY_LINE} style={{ left: left(TODAY) }} />}
        </div>
      </div>
      <div className="relative ml-[100px] flex justify-between text-xs text-base-content/60">
        <span>{formatShortDate(from)}</span>
        {showToday && <span className="absolute -translate-x-1/2 text-base-content" style={{ left: left(TODAY) }}>Today</span>}
        <span>{formatShortDate(to)}</span>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-base-content/60">
        <span className="inline-flex items-center gap-1.5"><span className="status status-primary" /> Shoot</span>
        <span className="inline-flex items-center gap-1.5"><span className="status bg-base-content/40" /> Edit, recce, review</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-warning" /> Deliverable due</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-success" /> Delivered</span>
        <span className="inline-flex items-center gap-1.5"><span className="status status-error" /> Final deadline</span>
      </div>
    </div>
  );
}
