"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deliverableCounts, isOverdue, projectFinancials, projectProgress } from "@/lib/calc";
import { addDays, formatMoney, formatPercent, TODAY } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";
import { DueDate, Icon, PageHeader, Pill, ProgressBar, ProjectStatusPill } from "@/components/ui";
import { Countdown, DeliverableSummary, ProjectThumb } from "@/components/production";
import { CARD, CELL_TITLE, CODE, EMPTY, PAGE, ROW_LINK, SUB, TABLE, THEAD, TOOLBAR } from "@/components/ds";

type DeadlineFilter = "all" | "30" | "overdue";

export default function ProjectsPage() {
  const { db } = useStore();
  const { can } = useSession();
  const seesMoney = can("finance.view");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "all" | "active">("all");
  const [deadline, setDeadline] = useState<DeadlineFilter>("all");

  const q = query.trim().toLowerCase();
  const rows = db.projects
    .filter((p) => !q || [p.name, p.code, p.client.name, p.type].some((s) => s.toLowerCase().includes(q)))
    .filter((p) => {
      if (status === "all") return true;
      if (status === "active") return p.status !== "Delivered" && p.status !== "On hold";
      return p.status === status;
    })
    .filter((p) => {
      if (deadline === "overdue") return isOverdue(p);
      if (deadline === "30") return p.status !== "Delivered" && p.deadline >= TODAY && p.deadline <= addDays(TODAY, 30);
      return true;
    });

  const filtered = q !== "" || status !== "all" || deadline !== "all";

  return (
    <div className={PAGE}>
      <PageHeader
        eyebrow={<>Productions · {db.projects.filter((p) => p.status !== "Delivered" && p.status !== "On hold").length} active · {db.projects.filter((p) => p.status === "Delivered").length} delivered · {db.projects.filter((p) => isOverdue(p)).length} overdue</>}
        title="Projects"
        subtitle={`${db.projects.length} client productions, from brief to delivery.`}
        actions={
          can("ops.write") && (
            <Link href="/projects/new" className="btn btn-primary">
              <Icon name="plus" size={16} /> New project
            </Link>
          )
        }
      />

      <div className={TOOLBAR}>
        <input
          type="search"
          className="input input-sm w-full sm:w-64"
          placeholder="Search project, client or code"
          aria-label="Search projects"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className="select select-sm w-auto" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          <option value="active">Active only</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by deadline" value={deadline} onChange={(e) => setDeadline(e.target.value as DeadlineFilter)}>
          <option value="all">Any deadline</option>
          <option value="30">Due in next 30 days</option>
          <option value="overdue">Overdue</option>
        </select>
        {filtered && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setQuery("");
              setStatus("all");
              setDeadline("all");
            }}
          >
            Clear filters
          </button>
        )}
        <span className={`ml-auto ${SUB}`}>{rows.length} shown</span>
      </div>

      <section className={CARD}>
        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th>Project</th>
                <th>Stage</th>
                <th>Deadline</th>
                <th>Deliverables</th>
                {seesMoney && (
                  <>
                    <th className="text-right">Contract value</th>
                    <th>Budget utilization</th>
                    <th className="text-right" title="Current profit before overheads ÷ contract value">Project margin</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const prog = projectProgress(p.id, db.deliverables);
                const f = projectFinancials(p, db.expenses);
                return (
                  <tr key={p.id} className={ROW_LINK} onClick={() => router.push(`/projects/${p.id}`)}>
                    <td>
                      <div className="flex items-center gap-3">
                        <ProjectThumb project={p} />
                        <div className="min-w-0">
                          <Link href={`/projects/${p.id}`} className={CELL_TITLE} onClick={(e) => e.stopPropagation()}>
                            {p.name}
                          </Link>
                          <div className={SUB}><span className={CODE}>{p.code}</span> · {p.client.name} · {p.type}</div>
                        </div>
                      </div>
                    </td>
                    <td><ProjectStatusPill status={p.status} /></td>
                    <td>
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <DueDate day={p.deadline} done={p.status === "Delivered"} relative={false} />
                        <Countdown day={p.deadline} done={p.status === "Delivered"} />
                      </div>
                    </td>
                    <td><DeliverableSummary ratio={prog.ratio} counts={deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id))} compact /></td>
                    {seesMoney && (
                      <>
                        <td className="text-right tabular-nums">{formatMoney(p.contractValue)}</td>
                        <td>
                          <ProgressBar ratio={f.budgetUsed} tone={f.overrun > 0 ? "over" : undefined} />
                          {f.overrun > 0 && <Pill tone="red">Over budget by {formatMoney(f.overrun)}</Pill>}
                        </td>
                        <td className={`text-right tabular-nums ${f.profit < 0 ? "text-error" : ""}`}>{formatPercent(f.margin)}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className={EMPTY}>
              {filtered ? "No projects match these filters. Clear the filters to see all projects." : "No projects yet. Select New project to add the first one."}
            </p>
          )}
        </div>
      </section>
      {seesMoney && <p className={SUB}>
        Project margin = (contract value − current expenses) ÷ contract value, before overheads. Open projects will spend more, so see{" "}
        <Link href="/financials" className="link">Financials</Link> for the forecast.
      </p>}
    </div>
  );
}
