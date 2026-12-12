"use client";

import { useState } from "react";
import { bookingOn, bookingsForMember } from "@/lib/calc";
import { formatMoney, formatShortDate } from "@/lib/format";
import { can } from "@/lib/roles";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, Project } from "@/lib/types";
import { ConfirmButton, Pill } from "@/components/ui";

export function TeamTab({ project, bookings, onSchedule }: { project: Project; bookings: Booking[]; onSchedule: () => void }) {
  const { db, viewer, assignMember, unassignMember } = useStore();
  const { member, equipment, project: projectById } = useLookups();
  const available = db.members.filter((m) => !project.team.some((t) => t.memberId === m.id));
  const [memberId, setMemberId] = useState(available[0]?.id ?? "");
  const [role, setRole] = useState(available[0]?.role ?? "");

  function pick(id: string) {
    setMemberId(id);
    setRole(member(id)?.role ?? "");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!memberId || !role.trim()) return;
    assignMember(project.id, memberId, role.trim());
    const rest = available.filter((m) => m.id !== memberId);
    setMemberId(rest[0]?.id ?? "");
    setRole(rest[0]?.role ?? "");
  }

  const kit = [...new Set(bookings.flatMap((b) => b.equipmentIds))];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="card overflow-hidden border border-base-300 bg-base-200">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
          <h2 className="text-[15px] font-semibold">Project team</h2>
          <span className="text-base-content/60 text-xs">{project.team.length} people</span>
        </div>
        {available.length > 0 && (
          <form className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3 border-b border-base-300 bg-base-300/60 p-4" onSubmit={submit}>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-base-content/60">Person</span>
              <select className="select select-sm w-full" value={memberId} onChange={(e) => pick(e.target.value)}>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} · {m.kind === "Freelancer" ? "Freelancer" : "Team"}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-base-content/60">Role on this project</span>
              <input className="input input-sm w-full" value={role} onChange={(e) => setRole(e.target.value)} />
            </label>
            <div><button type="submit" className="btn btn-primary btn-sm">Assign</button></div>
          </form>
        )}
        {project.team.length === 0 ? (
          <p className="p-4 text-base-content/60">No one is assigned yet. Pick a person above to build the crew.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead className="bg-base-300 text-base-content/60">
                <tr><th>Name</th><th>Role on project</th><th>Type</th><th>Today</th><th /></tr>
              </thead>
              <tbody>
                {project.team.map((t) => {
                  const m = member(t.memberId);
                  if (!m) return null;
                  const today = bookingOn(bookingsForMember(m.id, db.bookings));
                  return (
                    <tr key={t.memberId}>
                      <td><div className="font-semibold">{m.name}</div><div className="text-xs text-base-content/60">{m.phone}</div></td>
                      <td>{t.role}</td>
                      <td>{m.kind}{m.dayRate !== null && can(viewer.role, "seeDayRates") && <div className="text-xs text-base-content/60">{formatMoney(m.dayRate)}/day</div>}</td>
                      <td>
                        {today ? (
                          <Pill tone="amber">On {projectById(today.projectId)?.name}</Pill>
                        ) : (
                          <Pill tone="green">Available</Pill>
                        )}
                      </td>
                      <td className="text-right">
                        <ConfirmButton label="Remove" confirmLabel="Remove from team" onConfirm={() => unassignMember(project.id, m.id)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card overflow-hidden border border-base-300 bg-base-200">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
          <h2 className="text-[15px] font-semibold">Equipment booked</h2>
          <button type="button" className="btn btn-neutral btn-xs" onClick={onSchedule}>Schedule production</button>
        </div>
        {kit.length === 0 ? (
          <p className="p-4 text-base-content/60">No equipment is booked. Book kit when you schedule a shoot.</p>
        ) : (
          <ul className="list">
            {kit.map((id) => {
              const uses = bookings.filter((b) => b.equipmentIds.includes(id));
              return (
                <li key={id} className="list-row items-center rounded-none border-b border-base-300 last:border-b-0">
                  <div className="list-col-grow">
                    <div className="font-semibold">{equipment(id)?.name}</div>
                    <div className="text-xs text-base-content/60">{uses.map((b) => `${b.title} (${formatShortDate(b.start)})`).join(", ")}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
