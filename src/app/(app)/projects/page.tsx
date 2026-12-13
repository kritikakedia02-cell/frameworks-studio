"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { deliverableCounts, isOverdue, projectFinancials } from "@/lib/calc";
import { addDays, formatMoney, relativeDue, TODAY } from "@/lib/format";
import { useSession } from "@/lib/session";
import { stillFor } from "@/lib/stills";
import { useStore } from "@/lib/store";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";
import { Icon, PageHeader } from "@/components/ui";
import { EMPTY, PAGE, SUB, TOOLBAR } from "@/components/ds";

type DeadlineFilter = "all" | "30" | "overdue";

export default function ProjectsPage() {
  const { db } = useStore();
  const { can } = useSession();
  const seesMoney = can("finance.view");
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
        title="Projects"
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

      <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((p) => {
          const counts = deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id));
          const overrun = seesMoney ? projectFinancials(p, db.expenses).overrun : 0;
          const due = p.status === "Delivered" ? "Finished" : relativeDue(p.deadline).replace("In ", "Due in ");
          return (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="group block">
                <div className="relative aspect-[3/2] overflow-hidden rounded-box bg-base-300">
                  <Image src={stillFor(p)} alt="" fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]" />
                </div>
                <h2 className="mt-3 text-[17px] font-medium tracking-tight">{p.name}</h2>
                <p className="text-base-content/70">{p.client.name}. {due}, {counts.delivered} of {counts.total} delivered.</p>
                {overrun > 0 && <p className="text-error">Over budget by {formatMoney(overrun)}</p>}
              </Link>
            </li>
          );
        })}
      </ul>
      {rows.length === 0 && (
        <p className={EMPTY}>
          {filtered ? "No projects match these filters. Clear the filters to see all projects." : "No projects yet. Select New project to add the first one."}
        </p>
      )}
    </div>
  );
}
