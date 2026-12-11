"use client";

import { useState } from "react";
import { bookingOn, bookingsForMember } from "@/lib/calc";
import { formatMoney, formatShortDate } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import type { Booking, Project } from "@/lib/types";
import { ConfirmButton, Pill } from "@/components/ui";

export function TeamTab({ project, bookings, onSchedule }: { project: Project; bookings: Booking[]; onSchedule: () => void }) {
  const { db, assignMember, unassignMember } = useStore();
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
    <div className="grid-3">
      <section className="card">
        <div className="card-header">
          <h2>Project team</h2>
          <span className="muted small">{project.team.length} people</span>
        </div>
        {available.length > 0 && (
          <form className="inline-form" onSubmit={submit}>
            <label className="field">
              <span>Person</span>
              <select value={memberId} onChange={(e) => pick(e.target.value)}>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} · {m.kind === "Freelancer" ? "Freelancer" : "Team"}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Role on this project</span>
              <input value={role} onChange={(e) => setRole(e.target.value)} />
            </label>
            <div><button type="submit" className="primary">Assign</button></div>
          </form>
        )}
        {project.team.length === 0 ? (
          <p className="empty">No one is assigned yet. Pick a person above to build the crew.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Role on project</th><th>Type</th><th>Today</th><th /></tr>
              </thead>
              <tbody>
                {project.team.map((t) => {
                  const m = member(t.memberId);
                  if (!m) return null;
                  const today = bookingOn(bookingsForMember(m.id, db.bookings));
                  return (
                    <tr key={t.memberId}>
                      <td><div className="cell-title">{m.name}</div><div className="cell-sub">{m.phone}</div></td>
                      <td>{t.role}</td>
                      <td>{m.kind}{m.dayRate !== null && <div className="cell-sub">{formatMoney(m.dayRate)}/day</div>}</td>
                      <td>
                        {today ? (
                          <Pill tone="amber">On {projectById(today.projectId)?.name}</Pill>
                        ) : (
                          <Pill tone="green">Available</Pill>
                        )}
                      </td>
                      <td className="right">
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

      <section className="card">
        <div className="card-header">
          <h2>Equipment booked</h2>
          <button type="button" className="small" onClick={onSchedule}>Schedule production</button>
        </div>
        {kit.length === 0 ? (
          <p className="empty">No equipment is booked. Book kit when you schedule a shoot.</p>
        ) : (
          <ul className="list">
            {kit.map((id) => {
              const uses = bookings.filter((b) => b.equipmentIds.includes(id));
              return (
                <li key={id}>
                  <div>
                    <div className="cell-title">{equipment(id)?.name}</div>
                    <div className="cell-sub">{uses.map((b) => `${b.title} (${formatShortDate(b.start)})`).join(", ")}</div>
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
