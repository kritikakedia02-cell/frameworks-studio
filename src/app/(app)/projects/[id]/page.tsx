"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { deliverableCounts, projectProgress } from "@/lib/calc";
import { formatDate, formatDateTime, relativeDue } from "@/lib/format";
import { useSession } from "@/lib/session";
import { stillFor } from "@/lib/stills";
import { useLookups, useStore } from "@/lib/store";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";
import { WorkspaceAgent, WorkspaceAgentTab } from "@/components/ai/workspace-agent";
import { DeliverablesTable } from "@/components/deliverables-table";
import { stageOf } from "@/components/production";
import { ProductionTimeline } from "@/components/timeline";
import { PageHeader, Tabs } from "@/components/ui";
import { AddDeliverable } from "./add-deliverable";
import { ExpensesTab } from "./expenses-tab";
import { ScheduleTab } from "./schedule-tab";
import { TeamTab } from "./team-tab";

const TAB_IDS = ["overview", "agent", "deliverables", "team", "schedule", "expenses", "activity"] as const;
type TabId = (typeof TAB_IDS)[number];

function tabFrom(value: string | null): TabId {
  return (TAB_IDS as readonly string[]).includes(value ?? "") ? (value as TabId) : "overview";
}

export default function ProjectWorkspace() {
  const { id } = useParams<{ id: string }>();
  const { db, setProjectStatus } = useStore();
  const { member } = useLookups();
  const { can } = useSession();
  const seesMoney = can("finance.view");
  const router = useRouter();
  // The tab lives in the URL, so other screens can link straight to it.
  const params = useSearchParams();
  const asked = tabFrom(params.get("tab"));
  const tab = asked === "expenses" && !seesMoney ? "overview" : asked;
  const justCreated = params.has("created");

  const project = db.projects.find((p) => p.id === id);
  if (!project) {
    return (
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5">
        <PageHeader title="Project not found" subtitle="This project does not exist, or the demo data was reset." />
        <p><Link href="/projects" className="link">Go to all projects</Link></p>
      </div>
    );
  }

  function setTab(next: TabId) {
    router.replace(`/projects/${id}?tab=${next}`, { scroll: false });
  }

  const deliverables = db.deliverables.filter((d) => d.projectId === project.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const bookings = db.bookings.filter((b) => b.projectId === project.id);
  const expenses = db.expenses.filter((e) => e.projectId === project.id);
  const activity = db.activity.filter((a) => a.projectId === project.id);
  const progress = projectProgress(project.id, db.deliverables);
  const counts = deliverableCounts(deliverables);
  const allDelivered = progress.total > 0 && progress.delivered === progress.total;

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5">
      <header>
        <div className="relative flex aspect-[4/3] items-end overflow-hidden rounded-box sm:aspect-[21/9]">
          <Image src={stillFor(project)} alt="" fill priority sizes="(min-width: 1240px) 1240px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-transparent" aria-hidden="true" />
          <div className="relative p-6 text-[#fff9f2] sm:p-10">
            <p className="text-[15px]">{project.client.name}</p>
            <h1 className="mt-1 text-balance text-[34px] font-medium leading-[1.05] tracking-[-0.03em] sm:text-[56px]">{project.name}</h1>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-lg">
            {counts.delivered} of {counts.total} delivered. {project.status === "Delivered" ? "This project is finished." : `${relativeDue(project.deadline)}.`.replace("In ", "Due in ")}
          </p>
          <select className="select select-sm w-auto" aria-label="Project status" value={project.status} onChange={(e) => setProjectStatus(project.id, e.target.value as ProjectStatus)}>
            {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </header>

      <WorkspaceAgent key={project.id} project={project} onOpen={() => setTab("agent")} />

      {justCreated && (
        <div className="alert alert-success alert-soft border border-success/40">
          <span>
            <strong>{project.name}</strong> is created with {progress.total} deliverables. Next: assign the team, then schedule the shoot.
          </span>
          <span className="flex-1" />
          <button type="button" className="btn btn-neutral btn-xs" onClick={() => setTab("team")}>Assign team</button>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTab(tab)}>Dismiss</button>
        </div>
      )}

      {allDelivered && project.status !== "Delivered" && (
        <div className="alert alert-success alert-soft border border-success/40">
          <span>All {progress.total} deliverables are delivered and approved.</span>
          <span className="flex-1" />
          <button type="button" className="btn btn-primary btn-xs" onClick={() => setProjectStatus(project.id, "Delivered")}>Mark project as delivered</button>
        </div>
      )}

      <Tabs
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "agent", label: "Agent" },
          { id: "deliverables", label: "Deliverables" },
          { id: "team", label: "Team & resources" },
          { id: "schedule", label: "Schedule" },
          ...(seesMoney ? [{ id: "expenses" as const, label: "Expenses" }] : []),
          { id: "activity", label: "Activity" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "overview" && (
        <div className="flex flex-col gap-12 pt-4">
          <ProductionTimeline project={project} bookings={bookings} deliverables={deliverables} />
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ul className="divide-y divide-base-content/10">
              {deliverables.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-6 py-3.5">
                  <span>{d.name}</span>
                  <span className="shrink-0 text-[13px] text-base-content/70">{stageOf(d)}</span>
                </li>
              ))}
              {deliverables.length === 0 && <li className="py-3.5 text-base-content/70">No deliverables yet.</li>}
            </ul>
            <div className="flex flex-col gap-5">
              <p className="leading-relaxed">{project.scope || "No scope written yet."}</p>
              <p className="text-base-content/70">{project.team.length === 0 ? "No one is assigned yet." : `With ${project.team.map((t) => member(t.memberId)?.name.split(" ")[0]).join(", ")}.`}</p>
              <details>
                <summary className="cursor-pointer text-[13px] text-base-content/70 hover:text-base-content">Client contact and dates</summary>
                <p className="mt-2 leading-relaxed">
                  {project.client.contactName || project.client.name}
                  {project.client.email && <><br /><a href={`mailto:${project.client.email}`} className="link">{project.client.email}</a></>}
                  {project.client.phone && <><br />{project.client.phone}</>}
                  <br />{formatDate(project.startDate)} to {formatDate(project.deadline)}, {project.code}
                </p>
              </details>
            </div>
          </div>
        </div>
      )}

      {tab === "deliverables" && (
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
            <h2 className="text-[15px] font-semibold">Deliverables</h2>
            <span className="text-base-content/70 text-xs">Status changes update the project progress.</span>
          </div>
          <AddDeliverable projectId={project.id} deadline={project.deadline} />
          <DeliverablesTable deliverables={deliverables} />
        </section>
      )}

      {tab === "agent" && <WorkspaceAgentTab project={project} />}
      {tab === "team" && <TeamTab project={project} bookings={bookings} onSchedule={() => setTab("schedule")} />}
      {tab === "schedule" && <ScheduleTab project={project} bookings={bookings} />}
      {tab === "expenses" && <ExpensesTab project={project} expenses={expenses} />}

      {tab === "activity" && (
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="text-[15px] font-semibold">Activity</h2><span className="text-base-content/70 text-xs">{activity.length} entries</span></div>
          <ActivityList items={activity} />
        </section>
      )}
    </div>
  );
}

function ActivityList({ items }: { items: { id: string; at: string; text: string }[] }) {
  if (items.length === 0) return <p className="p-4 text-base-content/70">No activity yet.</p>;
  return (
    <ul className="list">
      {items.map((a) => (
        <li key={a.id} className="list-row grid-cols-1 gap-1 rounded-none border-b border-base-300 last:border-b-0 sm:grid-cols-[140px_1fr]">
          <span className="text-xs tabular-nums text-base-content/70">{formatDateTime(a.at)}</span>
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}
