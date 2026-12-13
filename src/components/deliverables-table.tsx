"use client";

import Link from "next/link";
import { useLookups, useStore } from "@/lib/store";
import { DELIVERABLE_STATUSES, type Deliverable, type DeliverableStatus } from "@/lib/types";
import { DueDate } from "./ui";
import { DeliverableThumb, StageTrack } from "./production";
import { EMPTY, SUB, TABLE, THEAD } from "./ds";

/** One table for deliverables, used in the project workspace and across all projects. On a phone each row becomes a card. */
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
    return <p className={EMPTY}>{emptyText}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className={`${TABLE} max-sm:block`}>
        <thead className={`${THEAD} max-sm:hidden`}>
          <tr>
            <th>Deliverable</th>
            <th>Owner</th>
            <th>Due</th>
            <th>Stage</th>
            <th>Next step</th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {deliverables.map((d) => {
            const p = project(d.projectId);
            const team = p?.team.map((t) => t.memberId) ?? [];
            // Team members first, then everyone else, so the owner can be anyone in the studio.
            const owners = [...db.members].sort((a, b) => Number(team.includes(b.id)) - Number(team.includes(a.id)));
            return (
              <tr key={d.id} className="max-sm:grid max-sm:grid-cols-2 max-sm:items-center max-sm:gap-x-4 max-sm:gap-y-3 max-sm:border-t max-sm:border-base-content/10 max-sm:p-4 max-sm:*:border-0 max-sm:*:p-0">
                <td className="max-sm:col-span-full">
                  <div className="flex items-center gap-3">
                    <DeliverableThumb d={d} />
                    <div className="min-w-0">
                      <div className="font-semibold">{d.name}</div>
                      {showProject && p && (
                        <Link href={`/projects/${p.id}`} className={`${SUB} link-hover`}>
                          {p.name} · {p.client.name}
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <select
                    className="select select-xs w-40 max-sm:w-full"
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
                  <DueDate day={d.dueDate} done={d.status === "Delivered"} />
                </td>
                <td>
                  <StageTrack d={d} />
                  <select
                    className="select select-xs mt-2 w-32 max-sm:w-full"
                    aria-label={`Status of ${d.name}`}
                    value={d.status}
                    onChange={(e) => updateDeliverable(d.id, { status: e.target.value as DeliverableStatus })}
                  >
                    {DELIVERABLE_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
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
  if (d.status === "Delivered") return <span className={SUB}>Done</span>;
  if (d.approval === "Pending") {
    return (
      <div className="flex flex-col items-start gap-1">
        {/* Approval is a success action: mint, so lime stays for the screen's main call to action. */}
        <button type="button" className="btn btn-success btn-soft btn-xs" onClick={() => onStep("approve")}>Approve</button>
        <button type="button" className="btn btn-neutral btn-xs whitespace-nowrap" onClick={() => onStep("changes")}>Request changes</button>
      </div>
    );
  }
  return (
    <button type="button" className="btn btn-neutral btn-xs whitespace-nowrap" onClick={() => onStep("send")}>
      Send for review
    </button>
  );
}
