"use client";

import { useState } from "react";
import { conflictsFor } from "@/lib/calc";
import { formatShortDate, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { BOOKING_KINDS, type Booking, type BookingKind } from "@/lib/types";

/**
 * Books people and kit for a project on a date range. Warns about double bookings
 * while the form is open, and still allows one (a clash is sometimes intended), but only with a reason.
 */
export function BookingForm({ projectId, onDone }: { projectId?: string; onDone: () => void }) {
  const { db, addBooking } = useStore();
  const { member, equipment, project } = useLookups();
  const [chosenProject, setChosenProject] = useState(projectId ?? db.projects.find((p) => p.status !== "Delivered")?.id ?? "");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<BookingKind>("Shoot");
  const [start, setStart] = useState(TODAY);
  const [end, setEnd] = useState(TODAY);
  const [location, setLocation] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const team = project(chosenProject)?.team.map((t) => t.memberId) ?? [];
  const people = [...db.members].sort((a, b) => Number(team.includes(b.id)) - Number(team.includes(a.id)));

  const draft: Booking = { id: "draft", projectId: chosenProject, title, kind, start, end: end < start ? start : end, location, memberIds, equipmentIds };
  const conflicts = conflictsFor(draft, db.bookings);

  function toggle(list: string[], id: string, setter: (next: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosenProject) return setError("Select a project.");
    if (!title.trim()) return setError("Enter a title for the booking.");
    if (!start || !end) return setError("Enter the start and end dates.");
    if (end < start) return setError("The end date must be on or after the start date.");
    if (memberIds.length === 0 && equipmentIds.length === 0) return setError("Select at least one person or one item of equipment.");
    if (conflicts.length > 0 && !reason.trim()) return setError("Say why this double booking is OK. The reason is kept in the activity log.");
    addBooking({ projectId: chosenProject, title: title.trim(), kind, start, end, location: location.trim(), memberIds, equipmentIds }, conflicts.length > 0 ? reason.trim() : undefined);
    onDone();
  }

  return (
    <form className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3 border-b border-base-300 bg-base-300/60 p-4" onSubmit={submit} noValidate>
      {!projectId && (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-base-content/60">Project</span>
          <select className="select select-sm w-full" value={chosenProject} onChange={(e) => setChosenProject(e.target.value)}>
            {db.projects.filter((p) => p.status !== "Delivered").map((p) => (
              <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Title</span>
        <input className="input input-sm w-full" placeholder="e.g. Promo shoot day 1" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Type</span>
        <select className="select select-sm w-full" value={kind} onChange={(e) => setKind(e.target.value as BookingKind)}>
          {BOOKING_KINDS.map((k) => <option key={k}>{k}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Start</span>
        <input className="input input-sm w-full" type="date" value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">End</span>
        <input className="input input-sm w-full" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Location</span>
        <input className="input input-sm w-full" placeholder="e.g. Andheri nursery" value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>

      <fieldset className="col-span-full flex flex-col gap-1.5 border-0 p-0">
        <span className="text-xs font-medium text-base-content/60">People {team.length > 0 && <span className="text-base-content/60">(project team listed first)</span>}</span>
        <div className="flex flex-wrap gap-1.5">
          {people.map((m) => (
            <label key={m.id} className="badge badge-lg cursor-pointer gap-1.5 border-base-300 bg-base-300 font-normal has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary">
              <input type="checkbox" className="checkbox checkbox-xs checkbox-primary" checked={memberIds.includes(m.id)} onChange={() => toggle(memberIds, m.id, setMemberIds)} />
              {m.name} <span className="text-base-content/60">· {m.role}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="col-span-full flex flex-col gap-1.5 border-0 p-0">
        <span className="text-xs font-medium text-base-content/60">Equipment</span>
        <div className="flex flex-wrap gap-1.5">
          {db.equipment.map((q) => (
            <label key={q.id} className="badge badge-lg cursor-pointer gap-1.5 border-base-300 bg-base-300 font-normal has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary" title={q.inMaintenance ? "In maintenance" : undefined} style={q.inMaintenance ? { opacity: 0.5 } : undefined}>
              <input type="checkbox" className="checkbox checkbox-xs checkbox-primary" disabled={q.inMaintenance} checked={equipmentIds.includes(q.id)} onChange={() => toggle(equipmentIds, q.id, setEquipmentIds)} />
              {q.name}
              {q.inMaintenance && <span className="text-base-content/60">· maintenance</span>}
            </label>
          ))}
        </div>
      </fieldset>

      {conflicts.length > 0 && (
        <div className="alert alert-warning alert-soft border border-warning/40 col-span-full" role="status">
          <div>
            <strong>Double booking.</strong>
            <ul className="ml-5 mt-1 list-disc">
              {conflicts.map((c, i) => (
                <li key={i}>
                  {c.resourceType === "member" ? member(c.resourceId)?.name : equipment(c.resourceId)?.name} is already booked for{" "}
                  {c.second.title} ({project(c.second.projectId)?.name}) on {formatShortDate(c.from)}
                  {c.to !== c.from && ` to ${formatShortDate(c.to)}`}.
                </li>
              ))}
            </ul>
            <label className="mt-3 flex flex-col gap-1.5" htmlFor="booking-clash-reason">
              <span className="text-xs font-medium">Reason for booking anyway</span>
              <input
                id="booking-clash-reason"
                className="input input-sm w-full max-w-md"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Client moved the shoot; Kabir confirmed he can cover both"
              />
            </label>
          </div>
        </div>
      )}
      {error && <span className="text-xs text-error col-span-full" role="alert">{error}</span>}

      <div className="flex justify-end gap-2 col-span-full">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn btn-primary btn-sm">{conflicts.length > 0 ? "Book anyway" : "Add to schedule"}</button>
      </div>
    </form>
  );
}
