"use client";

import { useState } from "react";
import { PAGE, TOOLBAR } from "@/components/ds";
import { Steps } from "@/components/ai/run-view";
import { PageHeader } from "@/components/ui";
import { useAi } from "@/lib/ai/store";
import { AGENTS, type AgentId, type LogEntry } from "@/lib/ai/types";
import { formatDateTime } from "@/lib/format";
import { useLookups } from "@/lib/store";

const KINDS: Record<LogEntry["kind"], string> = {
  request: "Requests",
  proposal: "Proposals",
  decision: "Decisions",
  memory: "Memory",
  connection: "Connections",
  rule: "Rules",
};

/** Everything the agents did and everything a person decided, newest first, with the reason. */
export default function ActivityPage() {
  const { ai } = useAi();
  const { project } = useLookups();
  const [agent, setAgent] = useState<AgentId | "all">("all");
  const [kind, setKind] = useState<LogEntry["kind"] | "all">("all");
  const rows = ai.log.filter((l) => (agent === "all" || l.agent === agent) && (kind === "all" || l.kind === kind));

  return (
    <div className={PAGE}>
      <PageHeader title="What the agents did" subtitle="Every request, proposal and decision, with the reason behind it. Agents cannot change a record without an approval listed here." />

      <dl className="grid gap-x-10 gap-y-4 border-y border-base-content/10 py-6 text-[13px] sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(AGENTS) as AgentId[]).map((id) => (
          <div key={id}>
            <dt className="font-medium">{AGENTS[id].name}</dt>
            <dd className="text-base-content/70">{AGENTS[id].job}</dd>
          </div>
        ))}
      </dl>

      <div className={TOOLBAR}>
        <select className="select select-sm w-auto" aria-label="Filter by agent" value={agent} onChange={(e) => setAgent(e.target.value as typeof agent)}>
          <option value="all">All agents</option>
          {(Object.keys(AGENTS) as AgentId[]).map((id) => <option key={id} value={id}>{AGENTS[id].name}</option>)}
        </select>
        <select className="select select-sm w-auto" aria-label="Filter by type" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="all">All types</option>
          {Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <span className="text-[13px] text-base-content/70">{rows.length} {rows.length === 1 ? "entry" : "entries"}</span>
      </div>

      {rows.length === 0 ? (
        <p className="text-base-content/70">{ai.log.length === 0 ? "Nothing yet. Ask something on the Command screen and it is recorded here." : "Nothing matches these filters."}</p>
      ) : (
        <ol className="divide-y divide-base-content/10">
          {rows.map((l) => {
            const run = l.runId ? ai.runs.find((r) => r.id === l.runId) : undefined;
            return (
              <li key={l.id} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[130px_120px_1fr]">
                <span className="text-[13px] tabular-nums text-base-content/70">{formatDateTime(l.at)}</span>
                <span className="text-[13px] text-base-content/70">{l.kind === "request" ? `Asked by ${l.by}` : l.kind === "proposal" ? AGENTS[l.agent].name : `By ${l.by}`}</span>
                <div>
                  <p>{l.title}</p>
                  <p className="text-[13px] text-base-content/70">{l.why}{l.projectId && project(l.projectId) ? ` (${project(l.projectId)!.client.name})` : ""}</p>
                  {run && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-[13px] text-base-content/70 hover:text-base-content">What each agent did</summary>
                      <Steps steps={run.steps} />
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
