"use client";

import Link from "next/link";
import { useState } from "react";
import { bookingOn, bookingsForEquipment, bookingsForMember, conflictsFor, isActive, nextBooking, upcomingConflicts } from "@/lib/calc";
import { formatMoney, formatShortDate } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, Member } from "@/lib/types";
import { Kpi, PageHeader, Pill, Tabs } from "@/components/ui";

type TabId = "team" | "freelancers" | "equipment";

export default function ResourcesPage() {
  const { db } = useStore();
  const [tab, setTab] = useState<TabId>("team");

  const team = db.members.filter((m) => m.kind === "Team");
  const freelancers = db.members.filter((m) => m.kind === "Freelancer");
  const busyToday = (m: Member) => bookingOn(bookingsForMember(m.id, db.bookings)) !== undefined;
  const kitFree = db.equipment.filter((q) => !q.inMaintenance && !bookingOn(bookingsForEquipment(q.id, db.bookings)));

  return (
    <div className="page">
      <PageHeader title="Resources & Team" subtitle="Who and what is available, and where each is assigned." />

      <section className="kpis">
        <Kpi label="Team available today" value={`${team.filter((m) => !busyToday(m)).length} of ${team.length}`} />
        <Kpi label="Freelancers available today" value={`${freelancers.filter((m) => !busyToday(m)).length} of ${freelancers.length}`} />
        <Kpi label="Equipment available today" value={`${kitFree.length} of ${db.equipment.length}`} sub={`${db.equipment.filter((q) => q.inMaintenance).length} in maintenance`} />
        <Kpi
          label="Upcoming conflicts"
          value={String(upcomingConflicts(db.bookings, 14).length)}
          tone={upcomingConflicts(db.bookings, 14).length > 0 ? "negative" : undefined}
          sub="Double bookings in the next 14 days"
        />
      </section>

      <p className="muted small">
        &quot;Today&quot; shows who is free right now. &quot;Next booking&quot; looks ahead and marks any double booking in red.
      </p>

      <Tabs
        tabs={[
          { id: "team", label: "Team members", count: team.length },
          { id: "freelancers", label: "Freelancers", count: freelancers.length },
          { id: "equipment", label: "Equipment", count: db.equipment.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      <section className="card">
        {tab === "team" && <PeopleTable people={team} />}
        {tab === "freelancers" && <PeopleTable people={freelancers} showRate />}
        {tab === "equipment" && <EquipmentTable />}
      </section>
    </div>
  );
}

/** The next booking, marked when it double-books this same resource. */
function BookingCell({ booking, resourceId }: { booking: Booking | undefined; resourceId: string }) {
  const { db } = useStore();
  const { project } = useLookups();
  if (!booking) return <span className="muted">None</span>;
  const clash = conflictsFor(booking, db.bookings).some((c) => c.resourceId === resourceId);
  return (
    <div>
      <div className="num">
        {formatShortDate(booking.start)}{booking.end !== booking.start && ` – ${formatShortDate(booking.end)}`}{" "}
        {clash && <Pill tone="red">Conflict</Pill>}
      </div>
      <div className="cell-sub">{booking.title} · {project(booking.projectId)?.name}</div>
    </div>
  );
}

function PeopleTable({ people, showRate = false }: { people: Member[]; showRate?: boolean }) {
  const { db } = useStore();
  const { project } = useLookups();
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
            {showRate && <th className="right">Day rate</th>}
            <th>Assigned projects</th>
            <th>Today</th>
            <th>Next booking</th>
          </tr>
        </thead>
        <tbody>
          {people.map((m) => {
            const own = bookingsForMember(m.id, db.bookings);
            const today = bookingOn(own);
            const projects = db.projects.filter((p) => isActive(p) && p.team.some((t) => t.memberId === m.id));
            return (
              <tr key={m.id}>
                <td><div className="cell-title">{m.name}</div><div className="cell-sub">{m.phone}</div></td>
                <td>{m.role}</td>
                {showRate && <td className="right num">{m.dayRate !== null ? formatMoney(m.dayRate) : "—"}</td>}
                <td>
                  {projects.length === 0 ? (
                    <span className="muted">Not assigned</span>
                  ) : (
                    projects.map((p) => (
                      <div key={p.id}><Link href={`/projects/${p.id}?tab=team`}>{p.name}</Link></div>
                    ))
                  )}
                </td>
                <td>{today ? <Pill tone="amber">Booked · {project(today.projectId)?.client.name}</Pill> : <Pill tone="green">Available</Pill>}</td>
                <td><BookingCell booking={nextBooking(own)} resourceId={m.id} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EquipmentTable() {
  const { db, toggleMaintenance } = useStore();
  const { project } = useLookups();
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Equipment</th><th>Category</th><th>Today</th><th>Next booking</th><th /></tr>
        </thead>
        <tbody>
          {db.equipment.map((q) => {
            const own = bookingsForEquipment(q.id, db.bookings);
            const today = bookingOn(own);
            return (
              <tr key={q.id}>
                <td className="cell-title">{q.name}</td>
                <td>{q.category}</td>
                <td>
                  {q.inMaintenance ? (
                    <Pill tone="red">Maintenance</Pill>
                  ) : today ? (
                    <Pill tone="amber">Booked · {project(today.projectId)?.client.name}</Pill>
                  ) : (
                    <Pill tone="green">Available</Pill>
                  )}
                </td>
                <td><BookingCell booking={nextBooking(own)} resourceId={q.id} /></td>
                <td className="right">
                  <button type="button" className="small" onClick={() => toggleMaintenance(q.id)}>
                    {q.inMaintenance ? "Mark as working" : "Send to maintenance"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
