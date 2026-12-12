"use client";

import Link from "next/link";
import type { DeliverableStep } from "@/lib/reducer";
import { can } from "@/lib/roles";
import { useLookups, useStore } from "@/lib/store";
import { isWorkStatus, WORK_STATUSES, type Deliverable, type DeliverableStatus } from "@/lib/types";
import { ApprovalPill, DueDate, Pill } from "./ui";
import { Countdown, DeliverableThumb, StageTrack } from "./production";
import { EMPTY, SUB, TABLE, THEAD } from "./ds";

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
  const { db, viewer, updateDeliverable, deliverableStep } = useStore();
  // Crew work on their own deliverables; assigning owners, opening projects and client steps stay with producers.
  const manage = can(viewer.role, "clientSteps");
  const { project } = useLookups();

  if (deliverables.length === 0) {
    return <p className={EMPTY}>{emptyText}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead className={THEAD}>
          <tr>
            <th>Deliverable</th>
            <th>Owner</th>
            <th>Due</th>
            <th>Stage</th>
            <th>Client approval</th>
            <th className="text-right">Revisions</th>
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
                  <div className="flex items-center gap-3">
                    <DeliverableThumb d={d} />
                    <div className="min-w-0">
                      <div className="font-semibold">{d.name}</div>
                      {showProject && p && (manage ? (
                        <Link href={`/projects/${p.id}`} className={`${SUB} link-hover`}>
                          {p.name} · {p.client.name}
                        </Link>
                      ) : (
                        <div className={SUB}>{p.name} · {p.client.name}</div>
                      ))}
                    </div>
                  </div>
                </td>
                <td>
                  <select
                    className="select select-xs w-40"
                    aria-label={`Owner of ${d.name}`}
                    value={d.ownerId ?? ""}
                    disabled={!manage}
                    onChange={(e) => updateDeliverable(d.id, { ownerId: e.target.value || null })}
                  >
                    <option value="">Unassigned</option>
                    {owners.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <DueDate day={d.dueDate} done={d.status === "Delivered"} relative={false} />
                    <Countdown day={d.dueDate} done={d.status === "Delivered"} />
                  </div>
                </td>
                <td>
                  <StageTrack d={d} />
                  {/* With the client, the status moves only through the next-step buttons, so approval cannot be skipped. */}
                  <select
                    className="select select-xs mt-2 w-32"
                    aria-label={`Status of ${d.name}`}
                    title={isWorkStatus(d.status) ? undefined : "Set by the client review steps"}
                    value={d.status}
                    disabled={!isWorkStatus(d.status)}
                    onChange={(e) => updateDeliverable(d.id, { status: e.target.value as DeliverableStatus })}
                  >
                    {(isWorkStatus(d.status) ? WORK_STATUSES : [d.status]).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td><ApprovalPill approval={d.approval} /></td>
                <td className="text-right tabular-nums">
                  {d.revisions > 0 ? <Pill tone="amber">{d.revisions} {d.revisions === 1 ? "round" : "rounds"}</Pill> : <span className="text-base-content/50">0</span>}
                </td>
                <td>
                  <NextStep d={d} manage={manage} onStep={(step) => deliverableStep(d.id, step)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NextStep({ d, manage, onStep }: { d: Deliverable; manage: boolean; onStep: (step: DeliverableStep) => void }) {
  if (d.status === "Delivered") return <span className={SUB}>Done</span>;
  if (!manage && d.status === "Approved") return <span className={SUB}>Approved, ready to deliver</span>;
  if (!manage && d.approval === "Pending") return <span className={SUB}>Waiting for the client</span>;
  if (d.status === "Approved") {
    return (
      <button type="button" className="btn btn-success btn-soft btn-xs whitespace-nowrap" onClick={() => onStep("deliver")}>
        Mark delivered
      </button>
    );
  }
  if (d.approval === "Pending") {
    return (
      <div className="flex flex-col items-start gap-1">
        {/* Approval is a success action: mint, so lime stays for the screen's main call to action. */}
        <button type="button" className="btn btn-success btn-soft btn-xs" onClick={() => onStep("approve")}>Approve</button>
        <button type="button" className="btn btn-neutral btn-xs" onClick={() => onStep("changes")}>Request changes</button>
      </div>
    );
  }
  return (
    <button type="button" className="btn btn-neutral btn-xs whitespace-nowrap" onClick={() => onStep("send")}>
      Send for review
    </button>
  );
}
