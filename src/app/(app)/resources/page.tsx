"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Camera, UserRound, Users } from "lucide-react";
import { KitIcon } from "@/components/production";
import { CARD, PAGE, SUB, TABLE, THEAD } from "@/components/ds";
import { bookingOn, bookingsForEquipment, bookingsForMember, conflictsFor, isActive, nextBooking } from "@/lib/calc";
import { formatMoney, formatShortDate } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, Member } from "@/lib/types";
import { PageHeader, Pill, Tabs } from "@/components/ui";

type TabId = "team" | "freelancers" | "equipment";


function initials(name: string): string {
  return name.split(" ").map((part) => part[0]).slice(0, 2).join("");
}

/** A link such as /resources?resource=m-kabir opens the right tab and highlights that row. */
export default function ResourcesPage() {
  return (
    <Suspense>
      <Resources />
    </Suspense>
  );
}

function Resources() {
  const { db } = useStore();
  const focus = useSearchParams().get("resource");
  const focused = db.members.find((m) => m.id === focus);
  const [tab, setTab] = useState<TabId>(
    focused ? (focused.kind === "Freelancer" ? "freelancers" : "team") : db.equipment.some((q) => q.id === focus) ? "equipment" : "team",
  );
  useEffect(() => {
    if (focus) document.getElementById(`resource-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus, tab]);

  const team = db.members.filter((m) => m.kind === "Team");
  const freelancers = db.members.filter((m) => m.kind === "Freelancer");
  const busyToday = (m: Member) => bookingOn(bookingsForMember(m.id, db.bookings)) !== undefined;
  const kitFree = db.equipment.filter((q) => !q.inMaintenance && !bookingOn(bookingsForEquipment(q.id, db.bookings)));

  return (
    <div className={PAGE}>
      <PageHeader
        title="Resources & Team"
        subtitle={`${db.members.filter((m) => !busyToday(m)).length} of ${db.members.length} people and ${kitFree.length} of ${db.equipment.length} kit items are free today.`}
      />

      <Tabs
        tabs={[
          { id: "team", label: <><Users size={15} strokeWidth={1.75} aria-hidden="true" /> Crew</> },
          { id: "freelancers", label: <><UserRound size={15} strokeWidth={1.75} aria-hidden="true" /> Freelancers</> },
          { id: "equipment", label: <><Camera size={15} strokeWidth={1.75} aria-hidden="true" /> Equipment</> },
        ]}
        active={tab}
        onChange={setTab}
      />

      <section className={CARD}>
        {tab === "team" && <PeopleTable people={team} focus={focus} />}
        {tab === "freelancers" && <PeopleTable people={freelancers} showRate focus={focus} />}
        {tab === "equipment" && <EquipmentTable focus={focus} />}
      </section>
    </div>
  );
}

/** The next booking, marked when it double-books this same resource. */
function BookingCell({ booking, resourceId }: { booking: Booking | undefined; resourceId: string }) {
  const { db } = useStore();
  const { project } = useLookups();
  if (!booking) return <span className="text-base-content/70">None</span>;
  const clash = conflictsFor(booking, db.bookings).some((c) => c.resourceId === resourceId);
  return (
    <div>
      <div className="flex items-center gap-1.5 whitespace-nowrap tabular-nums">
        {formatShortDate(booking.start)}{booking.end !== booking.start && ` – ${formatShortDate(booking.end)}`}{" "}
        {clash && <Pill tone="red">Conflict</Pill>}
      </div>
      <div className={SUB}>{booking.title} · {project(booking.projectId)?.name}</div>
    </div>
  );
}

function PeopleTable({ people, showRate = false, focus }: { people: Member[]; showRate?: boolean; focus: string | null }) {
  const { db } = useStore();
  const { project } = useLookups();
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead className={THEAD}>
          <tr>
            <th>Name</th>
            <th>Role</th>
            {showRate && <th className="text-right">Day rate</th>}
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
              <tr key={m.id} id={`resource-${m.id}`} className={focus === m.id ? "focus bg-primary/10" : undefined}>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="avatar avatar-placeholder" aria-hidden="true">
                      <div className={`w-8 rounded-full text-xs font-semibold ${m.kind === "Freelancer" ? "bg-accent/15 text-accent" : "bg-info/15 text-info"}`}>
                        {initials(m.name)}
                      </div>
                    </div>
                    <div><div className="whitespace-nowrap font-semibold">{m.name}</div><div className={`whitespace-nowrap ${SUB}`}>{m.phone}</div></div>
                  </div>
                </td>
                <td>{m.role}</td>
                {showRate && <td className="text-right tabular-nums">{m.dayRate !== null ? formatMoney(m.dayRate) : "—"}</td>}
                <td>
                  {projects.length === 0 ? (
                    <span className="text-base-content/70">Not assigned</span>
                  ) : (
                    projects.map((p) => (
                      <div key={p.id}><Link href={`/projects/${p.id}?tab=team`} className="link-hover">{p.name}</Link></div>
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

function EquipmentTable({ focus }: { focus: string | null }) {
  const { db, toggleMaintenance } = useStore();
  const { project } = useLookups();
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead className={THEAD}>
          <tr><th>Equipment</th><th>Category</th><th>Today</th><th>Next booking</th><th /></tr>
        </thead>
        <tbody>
          {db.equipment.map((q) => {
            const own = bookingsForEquipment(q.id, db.bookings);
            const today = bookingOn(own);
            return (
              <tr key={q.id} id={`resource-${q.id}`} className={focus === q.id ? "focus bg-primary/10" : undefined}>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="grid size-8 flex-none place-items-center rounded-field border border-base-300 bg-base-content/10 text-base-content/70" aria-hidden="true">
                      <KitIcon category={q.category} />
                    </span>
                    <span className="font-semibold">{q.name}</span>
                  </div>
                </td>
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
                <td className="text-right">
                  <button type="button" className="btn btn-neutral btn-xs whitespace-nowrap" onClick={() => toggleMaintenance(q.id)}>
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
