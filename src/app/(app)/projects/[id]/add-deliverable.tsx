"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";

export function AddDeliverable({ projectId, deadline }: { projectId: string; deadline: string }) {
  const { db, addDeliverable } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [dueDate, setDueDate] = useState(deadline);
  const [ownerId, setOwnerId] = useState("");
  const [error, setError] = useState("");

  if (!open) {
    return (
      <div className="px-4 pt-4">
        <button type="button" className="btn btn-neutral btn-sm border-base-300" onClick={() => setOpen(true)}>Add deliverable</button>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Enter a name for the deliverable.");
    if (!dueDate) return setError("Enter a due date.");
    addDeliverable({ projectId, name: name.trim(), dueDate, ownerId: ownerId || null });
    setName("");
    setError("");
    setOpen(false);
  }

  return (
    <form className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3 border-b border-base-300 bg-base-300/60 p-4" onSubmit={submit} noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Deliverable</span>
        <input className="input input-sm w-full" value={name} placeholder="e.g. Behind-the-scenes reel" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Due date</span>
        <input className="input input-sm w-full" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-base-content/60">Owner</span>
        <select className="select select-sm w-full" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          <option value="">Unassigned</option>
          {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-primary btn-sm">Add</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <span className="text-xs text-error col-span-full" role="alert">{error}</span>}
    </form>
  );
}
