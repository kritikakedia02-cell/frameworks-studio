"use client";

import Link from "next/link";
import { useLookups, useStore } from "@/lib/store";
import { DELIVERABLE_STATUSES, type Deliverable, type DeliverableStatus } from "@/lib/types";
import { ApprovalPill, DueDate, Pill } from "./ui";
import { Countdown, DeliverableThumb, StageTrack } from "./production";

/** One table for deliverables, used in the project workspace and across all projects. */
export function DeliverablesTable({
  deliverables,
  showProject = false,
  emptyText = "No deliverables yet. Select Add deliverable to create one.",
}: {
  deliverables: Deliverable[];
  showProject?: boolean;
  emptyText?: string;
}) {
  const { db, updateDeliverable, deliverableStep } = useStore();
  const { project } = useLookups();

  if (deliverables.length === 0) {
    return <p className="empty">{emptyText}</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Deliverable</th>
            <th>Owner</th>
            <th>Due</th>
            <th>Stage</th>
            <th>Client approval</th>
            <th className="right">Revisions</th>
            <th>Next step</th>
          </tr>
        </thead>
        <tbody>
          {deliverables.map((d) => {
            const p = project(d.projectId);
            const team = p?.team.map((t) => t.memberId) ?? [];
            // Team members first, then everyone else, so the owner can be anyone in the studio.
            const owners = [...db.members].sort((a, b) => Number(team.includes(b.id)) - Number(team.includes(a.id)));
            return (
              <tr key={d.id}>
                <td>
                  <div className="project-cell">
                    <DeliverableThumb d={d} />
                    <div style={{ minWidth: 0 }}>
                      <div className="cell-title">{d.name}</div>
                      {showProject && p && (
                        <Link href={`/projects/${p.id}`} className="cell-sub">
                          {p.name} · {p.client.name}
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <select
                    className="inline"
                    aria-label={`Owner of ${d.name}`}
                    value={d.ownerId ?? ""}
                    onChange={(e) => updateDeliverable(d.id, { ownerId: e.target.value || null })}
                  >
                    <option value="">Unassigned</option>
                    {owners.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <div className="due-inline">
                    <DueDate day={d.dueDate} done={d.status === "Delivered"} relative={false} />
                    <Countdown day={d.dueDate} done={d.status === "Delivered"} />
                  </div>
                </td>
                <td>
                  <StageTrack d={d} />
                  <select
                    className="inline"
                    style={{ marginTop: "0.5rem" }}
                    aria-label={`Status of ${d.name}`}
                    value={d.status}
                    onChange={(e) => updateDeliverable(d.id, { status: e.target.value as DeliverableStatus })}
                  >
                    {DELIVERABLE_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td><ApprovalPill approval={d.approval} /></td>
                <td className="right num">
                  {d.revisions > 0 ? <Pill tone="amber">{d.revisions} {d.revisions === 1 ? "round" : "rounds"}</Pill> : <span className="muted">0</span>}
                </td>
                <td>
                  <NextStep d={d} onStep={(step) => deliverableStep(d.id, step)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NextStep({ d, onStep }: { d: Deliverable; onStep: (step: "send" | "changes" | "approve") => void }) {
  if (d.status === "Delivered") return <span className="muted small">Done</span>;
  if (d.approval === "Pending") {
    return (
      <div className="toolbar">
        <button type="button" className="small approve" onClick={() => onStep("approve")}>Approve</button>
        <button type="button" className="small" onClick={() => onStep("changes")}>Request changes</button>
      </div>
    );
  }
  return (
    <button type="button" className="small" onClick={() => onStep("send")}>
      Send for review
    </button>
  );
}
