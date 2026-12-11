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
      <div className="card-body" style={{ paddingBottom: 0 }}>
        <button type="button" onClick={() => setOpen(true)}>Add deliverable</button>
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
    <form className="inline-form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Deliverable</span>
        <input value={name} placeholder="e.g. Behind-the-scenes reel" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Due date</span>
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </label>
      <label className="field">
        <span>Owner</span>
        <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          <option value="">Unassigned</option>
          {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      <div className="toolbar">
        <button type="submit" className="primary">Add</button>
        <button type="button" className="ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <span className="field-error wide" role="alert">{error}</span>}
    </form>
  );
}
