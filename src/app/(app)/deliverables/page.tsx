"use client";

import { useState } from "react";
import { deliverableCounts, isDeliverableOverdue, progressOf } from "@/lib/calc";
import { addDays, formatPercent, TODAY } from "@/lib/format";
import { CountsLine } from "@/components/production";
import { CARD, PAGE, SUB, TOOLBAR } from "@/components/ds";
import { visibleDeliverables } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { APPROVALS, DELIVERABLE_STATUSES, type Approval, type DeliverableStatus } from "@/lib/types";
import { DeliverablesTable } from "@/components/deliverables-table";
import { PageHeader, StatusStrip } from "@/components/ui";

export default function DeliverablesPage() {
  const { db, viewer } = useStore();
  // Crew see their own deliverables only.
  const all = visibleDeliverables(db.deliverables, viewer);
  const [projectId, setProjectId] = useState("all");
  const [status, setStatus] = useState<DeliverableStatus | "all" | "open">("open");
  const [approval, setApproval] = useState<Approval | "all">("all");
  const [ownerId, setOwnerId] = useState("all");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const rows = all
    .filter((d) => projectId === "all" || d.projectId === projectId)
    .filter((d) => (status === "all" ? true : status === "open" ? d.status !== "Delivered" : d.status === status))
    .filter((d) => approval === "all" || d.approval === approval)
    .filter((d) => ownerId === "all" || (ownerId === "none" ? d.ownerId === null : d.ownerId === ownerId))
    .filter((d) => !q || d.name.toLowerCase().includes(q))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const open = all.filter((d) => d.status !== "Delivered");
  // Counts for the chosen project ignore the other filters, so they match the workspace and dashboard.
  const scoped = all.filter((d) => projectId === "all" || d.projectId === projectId);
  const scopeCounts = deliverableCounts(scoped);
  const scopeName = projectId === "all" ? "All projects" : (db.projects.find((p) => p.id === projectId)?.name ?? "Project");

  return (
    <div className={PAGE}>
      <PageHeader
        eyebrow={<>Delivery board · {all.length} deliverables · {new Set(all.map((d) => d.projectId)).size} productions</>}
        title="Deliverables"
        subtitle="Every video and asset owed to clients, from first cut to client sign-off."
      />

      <StatusStrip
        label="Delivery status"
        cells={[
          { label: "Open", value: open.length, sub: `${all.length - open.length} delivered` },
          { label: "In production", value: open.filter((d) => d.status === "In progress").length, sub: "being made" },
          { label: "Awaiting client", value: all.filter((d) => d.approval === "Pending").length, sub: "for approval", tone: "amber" },
          { label: "Revisions", value: all.filter((d) => d.approval === "Changes requested").length, sub: "changes requested", tone: "amber" },
          { label: "Due · 7 days", value: open.filter((d) => d.dueDate >= TODAY && d.dueDate <= addDays(TODAY, 7)).length, sub: "deliverables" },
          {
            label: "Overdue",
            value: open.filter((d) => isDeliverableOverdue(d)).length,
            sub: "past due date",
            tone: open.some((d) => isDeliverableOverdue(d)) ? "red" : "green",
          },
        ]}
      />

      <div className={TOOLBAR}>
        <input type="search" className="input input-sm w-full sm:w-56" aria-label="Search deliverables" placeholder="Search deliverables" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="select select-sm w-auto max-w-64" aria-label="Filter by project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="all">All projects</option>
          {db.projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>)}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="open">Open (not delivered)</option>
          <option value="all">All statuses</option>
          {DELIVERABLE_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by client approval" value={approval} onChange={(e) => setApproval(e.target.value as typeof approval)}>
          <option value="all">Any approval</option>
          {APPROVALS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          <option value="all">Any owner</option>
          <option value="none">Unassigned</option>
          {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <span className={`ml-auto ${SUB}`}>{rows.length} shown</span>
      </div>

      <p className="text-xs" aria-live="polite">
        <strong>{scopeName}:</strong> {scopeCounts.total} deliverables · <CountsLine counts={scopeCounts} /> ·{" "}
        <span className="text-base-content/60">{formatPercent(progressOf(scoped).ratio)} progress, weighted by stage. Counts include rows the filters hide.</span>
      </p>

      <section className={CARD}>
        <DeliverablesTable deliverables={rows} showProject emptyText="No deliverables match these filters. Change a filter to see more." />
      </section>
    </div>
  );
}
