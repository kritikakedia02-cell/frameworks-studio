"use client";

import { useState } from "react";
import { deliverableCounts, isDeliverableOverdue, progressOf } from "@/lib/calc";
import { formatPercent } from "@/lib/format";
import { CountsLine } from "@/components/production";
import { useStore } from "@/lib/store";
import { APPROVALS, DELIVERABLE_STATUSES, type Approval, type DeliverableStatus } from "@/lib/types";
import { DeliverablesTable } from "@/components/deliverables-table";
import { Kpi, PageHeader } from "@/components/ui";

export default function DeliverablesPage() {
  const { db } = useStore();
  const [projectId, setProjectId] = useState("all");
  const [status, setStatus] = useState<DeliverableStatus | "all" | "open">("open");
  const [approval, setApproval] = useState<Approval | "all">("all");
  const [ownerId, setOwnerId] = useState("all");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const rows = db.deliverables
    .filter((d) => projectId === "all" || d.projectId === projectId)
    .filter((d) => (status === "all" ? true : status === "open" ? d.status !== "Delivered" : d.status === status))
    .filter((d) => approval === "all" || d.approval === approval)
    .filter((d) => ownerId === "all" || (ownerId === "none" ? d.ownerId === null : d.ownerId === ownerId))
    .filter((d) => !q || d.name.toLowerCase().includes(q))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const open = db.deliverables.filter((d) => d.status !== "Delivered");
  // Counts for the chosen project ignore the other filters, so they match the workspace and dashboard.
  const scoped = db.deliverables.filter((d) => projectId === "all" || d.projectId === projectId);
  const scopeCounts = deliverableCounts(scoped);
  const scopeName = projectId === "all" ? "All projects" : (db.projects.find((p) => p.id === projectId)?.name ?? "Project");

  return (
    <div className="page">
      <PageHeader title="Deliverables" subtitle="Every video and asset owed to clients, across all projects." />

      <section className="kpis">
        <Kpi label="Open deliverables" value={String(open.length)} sub={`${db.deliverables.length - open.length} delivered`} />
        <Kpi label="Awaiting client approval" value={String(db.deliverables.filter((d) => d.approval === "Pending").length)} />
        <Kpi label="Changes requested" value={String(db.deliverables.filter((d) => d.approval === "Changes requested").length)} />
        <Kpi
          label="Overdue"
          value={String(open.filter((d) => isDeliverableOverdue(d)).length)}
          tone={open.some((d) => isDeliverableOverdue(d)) ? "negative" : undefined}
        />
      </section>

      <div className="toolbar">
        <input type="search" aria-label="Search deliverables" placeholder="Search deliverables" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Filter by project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="all">All projects</option>
          {db.projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client.name}</option>)}
        </select>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="open">Open (not delivered)</option>
          <option value="all">All statuses</option>
          {DELIVERABLE_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by client approval" value={approval} onChange={(e) => setApproval(e.target.value as typeof approval)}>
          <option value="all">Any approval</option>
          {APPROVALS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select aria-label="Filter by owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          <option value="all">Any owner</option>
          <option value="none">Unassigned</option>
          {db.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <span className="spacer" />
        <span className="muted small">{rows.length} shown</span>
      </div>

      <p className="small" aria-live="polite">
        <strong>{scopeName}:</strong> {scopeCounts.total} deliverables · <CountsLine counts={scopeCounts} /> ·{" "}
        <span className="muted">{formatPercent(progressOf(scoped).ratio)} progress, weighted by stage. Counts include rows the filters hide.</span>
      </p>

      <section className="card">
        <DeliverablesTable deliverables={rows} showProject emptyText="No deliverables match these filters. Change a filter to see more." />
      </section>
    </div>
  );
}
