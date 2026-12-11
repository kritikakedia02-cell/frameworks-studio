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

  return (
    <div className="timeline-chart">
      <div className="timeline-row">
        <span className="timeline-label">Bookings</span>
        <div className="timeline-track">
          {bookings.map((b) => (
            <span
              key={b.id}
              className={`timeline-bar ${b.kind === "Shoot" ? "shoot" : "other"}`}
              style={{ left: left(b.start), width: width(b.start, b.end) }}
              title={`${b.kind}: ${b.title}, ${formatShortDate(b.start)}${b.end !== b.start ? ` – ${formatShortDate(b.end)}` : ""}`}
            />
          ))}
          {showToday && <span className="timeline-today" style={{ left: left(TODAY) }} />}
        </div>
      </div>
      <div className="timeline-row">
        <span className="timeline-label">Deliverables</span>
        <div className="timeline-track">
          {deliverables.map((d) => (
            <span
              key={d.id}
              className={`timeline-tick ${stageOf(d) === "Delivered" ? "done" : d.dueDate < TODAY ? "late" : "due"}`}
              style={{ left: left(d.dueDate) }}
              title={`${d.name}: due ${formatShortDate(d.dueDate)} (${stageOf(d)})`}
            />
          ))}
          <span className="timeline-tick deadline" style={{ left: left(project.deadline) }} title={`Final deadline ${formatShortDate(project.deadline)}`} />
          {showToday && <span className="timeline-today" style={{ left: left(TODAY) }} />}
        </div>
      </div>
      <div className="timeline-axis">
        <span>{formatShortDate(from)}</span>
        {showToday && <span className="timeline-axis-today" style={{ left: left(TODAY) }}>Today</span>}
        <span>{formatShortDate(to)}</span>
      </div>
      <div className="legend">
        <span className="tone-lime"><i className="swatch" /> Shoot</span>
        <span className="tone-grey"><i className="swatch" /> Edit, recce, review</span>
        <span className="tone-amber"><i className="swatch" /> Deliverable due</span>
        <span className="tone-green"><i className="swatch" /> Delivered</span>
        <span className="tone-red"><i className="swatch" /> Final deadline</span>
      </div>
    </div>
  );
}
