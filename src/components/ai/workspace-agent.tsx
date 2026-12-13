"use client";

import Link from "next/link";
import { useState } from "react";
import { buildGraph, neighbours } from "@/lib/ai/graph";
import { briefing } from "@/lib/ai/briefing";
import { useAi } from "@/lib/ai/store";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";
import type { Project } from "@/lib/types";
import { CommandBox } from "./command-box";
import { ProposalCard } from "./proposal-card";
import { RunView, ToneDot } from "./run-view";

/** This workspace's agent, at the top of the project: its view of the project, and a place to ask. */
export function WorkspaceAgent({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const { db } = useStore();
  const { can } = useSession();
  const { ai, ask } = useAi();
  const [runId, setRunId] = useState<string | null>(null);
  const items = briefing(db, ai, project.id).filter((i) => !i.finance || can("finance.view"));
  const run = ai.runs.find((r) => r.id === runId);
  const notes = ai.memories.filter((m) => m.projectId === project.id).length;
  const send = (command: string) => void ask(command, project.id).then((r) => setRunId(r?.id ?? null));

  return (
    <section aria-label={`${project.client.name} agent`} className="border-y border-base-content/10 py-5">
      <div className="grid items-center gap-x-10 gap-y-4 lg:grid-cols-[1fr_minmax(300px,400px)]">
        <div>
          <p className="text-[15px]">
            {items.length === 0 ? (project.status === "Delivered" ? "This project is delivered. I keep what we learned from it." : "Nothing needs you on this project.") : items[0].title}
          </p>
          <p className="mt-0.5 text-[13px] text-base-content/70">
            {project.client.name} agent.{items.length > 1 && ` ${items.length - 1} more to check.`}{" "}
            <button type="button" className="cursor-pointer underline underline-offset-2 hover:text-base-content" onClick={onOpen}>
              {notes === 0 ? "Give it something to remember" : `${notes} in memory`}
            </button>
          </p>
        </div>
        <CommandBox onAsk={send} label={`Ask the ${project.client.name} agent`} placeholder={`Ask about ${project.client.name}`} />
      </div>
      {run && <div className="mt-6" aria-live="polite"><RunView run={run} onAsk={send} /></div>}
    </section>
  );
}

/** The Agent tab: what the agent is watching, what it remembers, and what it has done here. */
export function WorkspaceAgentTab({ project }: { project: Project }) {
  const { db } = useStore();
  const { can } = useSession();
  const { ai, remember, forget } = useAi();
  const [note, setNote] = useState("");

  const items = briefing(db, ai, project.id).filter((i) => !i.finance || can("finance.view"));
  const graph = buildGraph(db, ai.links);
  const links = neighbours(graph, project.id);
  const gaps = graph.gaps.filter((g) => g.projectId === project.id);
  const memories = ai.memories.filter((m) => m.projectId === project.id || m.projectId === null);
  const offered = new Set(items.flatMap((i) => (i.draft ? [i.draft.key] : [])));
  const pending = ai.proposals.filter((p) => p.projectId === project.id && p.status === "pending" && !offered.has(p.key));
  const log = ai.log.filter((l) => l.projectId === project.id).slice(0, 12);
  const H2 = "text-lg font-light tracking-tight";
  const LIST = "mt-2 divide-y divide-base-content/10";

  return (
    <div className="grid gap-x-14 gap-y-12 pt-3 lg:grid-cols-2">
      <section aria-labelledby="agent-watching">
        <h2 id="agent-watching" className={H2}>Watching</h2>
        {items.length + gaps.length + pending.length === 0 && <p className="mt-3 text-base-content/70">Nothing needs you on this project.</p>}
        <ul className={LIST}>
          {pending.map((p) => <li key={p.id} className="py-4"><ProposalCard item={p} /></li>)}
          {items.map((i) => (
            <li key={i.id} className="flex gap-3 py-4">
              <ToneDot tone={i.urgency === 1 ? "bad" : i.urgency === 2 ? "warn" : undefined} />
              <div className="min-w-0">
                <p>{i.title}</p>
                <p className="text-[13px] text-base-content/70">{i.why}</p>
                {i.draft && <div className="mt-3"><ProposalCard item={i.draft} /></div>}
              </div>
            </li>
          ))}
          {gaps.map((g) => (
            <li key={g.id} className="flex gap-3 py-4">
              <ToneDot tone={g.severity === "high" ? "bad" : undefined} />
              <div><Link href={g.href} className="hover:underline">{g.text}</Link><p className="text-[13px] text-base-content/70">{g.why}</p></div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-base-content/70">
          It knows {links.length} connections of this project. <Link href={`/map?focus=${project.id}`} className="underline underline-offset-2 hover:text-base-content">See them on the map</Link>
        </p>
      </section>

      <section aria-labelledby="agent-memory">
        <h2 id="agent-memory" className={H2}>Memory</h2>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            remember(project.id, note);
            setNote("");
          }}
        >
          <input className="input input-sm flex-1" aria-label="Something to remember" placeholder="e.g. They prefer WhatsApp to email" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="btn btn-neutral btn-sm" disabled={!note.trim()}>Remember</button>
        </form>
        {memories.length === 0 && <p className="mt-4 text-base-content/70">Nothing saved yet. Notes are used in answers and shown when you write to the client.</p>}
        <ul className={LIST}>
          {memories.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-4 py-3">
              <div>
                <p>{m.text}</p>
                <p className="text-[13px] text-base-content/70">{m.source === "told" ? "You told me" : "From your decision"}{m.projectId === null && ", for the whole studio"}, {formatDateTime(m.at)}</p>
              </div>
              <button type="button" className="btn btn-ghost btn-xs" aria-label={`Forget: ${m.text}`} onClick={() => forget(m.id)}>Forget</button>
            </li>
          ))}
        </ul>
      </section>

      {log.length > 0 && (
        <section aria-labelledby="agent-log" className="lg:col-span-2">
          <h2 id="agent-log" className={H2}>What it did here</h2>
          <ul className={LIST}>
            {log.map((l) => (
              <li key={l.id} className="grid gap-x-8 py-3 sm:grid-cols-[130px_1fr]">
                <span className="text-[13px] tabular-nums text-base-content/70">{formatDateTime(l.at)}</span>
                <span>{l.title}<span className="block text-[13px] text-base-content/70">{l.why}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
