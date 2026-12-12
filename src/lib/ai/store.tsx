"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { TODAY } from "../format";
import { whoCan } from "../roles";
import { useSession } from "../session";
import { newId, useStore } from "../store";
import type { Db } from "../types";
import { problemWith } from "./actions";
import { execute } from "./engine";
import type { GraphEdge } from "./graph";
import { parseCalls, planCommand, type Call } from "./planner";
import { aiReducer, capabilityOf, mentionsMoney, visibleAi } from "./state";
import { EMPTY_AI, isProposal, type AgentId, type AiState, type Draft, type LogEntry, type Proposal, type Run } from "./types";

/*
 * Agent state for one organisation: runs, proposals, memory, verified connections, rules and the log.
 * It sits inside StoreProvider and asks that store for every change to the studio's records.
 */

function load(key: string): AiState {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return { ...EMPTY_AI, ...(JSON.parse(saved) as Partial<AiState>) };
  } catch {
    // Storage can be blocked or damaged. The agents start with an empty memory.
  }
  return EMPTY_AI;
}

/** Names and ids only. No money, phone numbers, emails or notes are sent to the model. */
function modelContext(db: Db, scope: string | null, last: string | null) {
  return {
    today: TODAY,
    currentProjectId: scope,
    previousProjectId: last,
    projects: db.projects.map((p) => ({ id: p.id, name: p.name, client: p.client.name, status: p.status })),
    members: db.members.map((m) => ({ id: m.id, name: m.name, role: m.role })),
    equipment: db.equipment.map((q) => ({ id: q.id, name: q.name })),
    deliverables: db.deliverables.map((d) => ({ id: d.id, name: d.name, projectId: d.projectId })),
    bookings: db.bookings.filter((b) => b.end >= TODAY).map((b) => ({ id: b.id, title: b.title, projectId: b.projectId, start: b.start, end: b.end })),
  };
}

interface AiStore {
  ai: AiState;
  /** The connected model's name, or null in demo mode. */
  model: string | null;
  /** The request being worked on. */
  busy: string | null;
  ask: (command: string, scope?: string | null) => Promise<Run | null>;
  /** Approves a waiting proposal, or a recommendation straight from the briefing. Returns false if it could not run. */
  approve: (item: Proposal | Draft) => boolean;
  decline: (item: Proposal | Draft) => void;
  verify: (edge: GraphEdge, verdict: "confirmed" | "rejected") => void;
  remember: (projectId: string | null, text: string) => void;
  forget: (id: string) => void;
  resetAgents: () => void;
}

const AiContext = createContext<AiStore | null>(null);

export function AiProvider({ children }: { children: React.ReactNode }) {
  const { org, role, can } = useSession();
  const { db, apply, notify } = useStore();
  const router = useRouter();
  const [all, dispatch] = useReducer(aiReducer, org.aiKey, load);
  const seesMoney = can("finance.view");
  const ai = useMemo(() => visibleAi(all, seesMoney), [all, seesMoney]);
  const [busy, setBusy] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);

  // A model can take seconds to answer. These hold the records as they are when it does.
  const latest = useRef({ db, ai });
  useEffect(() => {
    latest.current = { db, ai };
  }, [db, ai]);

  useEffect(() => {
    try {
      localStorage.setItem(org.aiKey, JSON.stringify(all));
    } catch {
      // Private windows can refuse storage. Memory still holds for this tab.
    }
  }, [all, org.aiKey]);

  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/plan", { signal: stop.signal })
      .then((r) => r.json())
      .then((d: { model?: string | null }) => setModel(d.model ?? null))
      .catch(() => {});
    return () => stop.abort();
  }, []);

  const now = () => new Date().toISOString();
  const entry = (e: Omit<LogEntry, "id" | "by">): LogEntry => ({ ...e, id: newId("log"), by: role });

  async function plan(command: string, scope: string | null, last: string | null): Promise<{ calls: Call[]; engine: Run["engine"]; fallback?: string }> {
    const demo = () => planCommand(command, latest.current.db, { scope, last });
    if (!model) return { calls: demo(), engine: "demo" };
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command, context: modelContext(latest.current.db, scope, last) }),
      });
      const calls = response.ok ? parseCalls(((await response.json()) as { plan?: unknown }).plan, latest.current.db) : null;
      if (calls) return { calls, engine: "model" };
    } catch {
      // The network or the model failed. The demo planner answers instead, and the run says so.
    }
    return { calls: demo(), engine: "demo", fallback: `${model} gave no usable plan, so the built-in planner read the request.` };
  }

  async function ask(text: string, scope: string | null = null): Promise<Run | null> {
    const command = text.trim().slice(0, 600);
    if (!command || busy) return null;
    setBusy(command);
    try {
      const last = latest.current.ai.runs[0]?.projectId ?? null;
      const planned = await plan(command, scope, last);
      const at = now();
      const { run, proposals, memories, open } = execute({ ...planned, command, scope, db: latest.current.db, ai: latest.current.ai, role, at, newId });
      const lead = run.steps[1]?.agent ?? "orchestrator";
      dispatch({
        type: "ran",
        run,
        proposals,
        memories,
        log: [
          ...proposals.map((p) => entry({ at, agent: p.agent, kind: "proposal", title: `Proposed: ${p.title}`, why: p.why, projectId: p.projectId, finance: p.finance })),
          ...memories.map((m) => entry({ at, agent: "orchestrator", kind: "memory", title: `Remembered: ${m.text}`, why: "You asked for this to be kept.", projectId: m.projectId, finance: m.finance })),
          entry({ at, agent: lead as AgentId, kind: "request", title: command, why: run.answer, projectId: run.projectId, finance: run.finance, runId: run.id }),
        ],
      });
      if (open) router.push(open);
      return run;
    } finally {
      setBusy(null);
    }
  }

  /** The same recommendation can be in the briefing and in an earlier answer. Both must show one decision. */
  const waiting = (item: Proposal | Draft) => (isProposal(item) ? item : (all.proposals.find((p) => p.key === item.key && p.status === "pending") ?? item));

  function decide(found: Proposal | Draft, status: "approved" | "declined") {
    const item = waiting(found);
    const at = now();
    const finance = isProposal(item) ? item.finance : capabilityOf(item.effect) === "finance.write" || mentionsMoney(`${item.title} ${item.why}`);
    const proposal: Proposal = { ...item, id: isProposal(item) ? item.id : newId("prop"), at: isProposal(item) ? item.at : at, status, decidedAt: at, decidedBy: role, finance };
    const verb = status === "approved" ? "Approved" : "Declined";
    dispatch({
      type: "decided",
      proposal,
      memory: { id: newId("mem"), at, projectId: item.projectId, text: `${verb}: ${item.title}`, source: "decision", finance },
      log: entry({ at, agent: item.agent, kind: item.effect.type === "rule" || item.effect.type === "retireRule" ? "rule" : "decision", title: `${verb}: ${item.title}`, why: item.why, projectId: item.projectId, finance }),
    });
  }

  function approve(item: Proposal | Draft): boolean {
    if (isProposal(item) && item.status !== "pending") return false;
    const capability = capabilityOf(item.effect);
    if (!can(capability)) {
      notify(`Your role cannot approve this. Ask ${whoCan(capability)}.`);
      return false;
    }
    const problem = problemWith(item.effect, db);
    if (problem) {
      notify(`This no longer works: ${problem}`);
      return false;
    }
    if (item.effect.type === "change") {
      const { change } = item.effect;
      const ready =
        change.type === "addBooking" ? { ...change, booking: { ...change.booking, id: newId("b") } } : change.type === "addExpense" ? { ...change, expense: { ...change.expense, id: newId("x") } } : change;
      if (!apply(ready)) return false;
    } else {
      notify(item.effect.type === "message" ? "Message approved. Open it in your mail app to send it." : item.effect.type === "rule" ? "Rule adopted." : "Rule removed.");
    }
    decide(item, "approved");
    return true;
  }

  const store: AiStore = {
    ai,
    model,
    busy,
    ask,
    approve,
    decline: (item) => {
      const capability = capabilityOf(item.effect);
      if (!can(capability)) return notify(`Your role cannot decide this. Ask ${whoCan(capability)}.`);
      decide(item, "declined");
      notify("Declined. The agents will remember.");
    },
    verify: (edge, verdict) => {
      if (!can("ops.write")) return notify(`Your role cannot verify connections. Ask ${whoCan("ops.write")}.`);
      // Confirming "works on" puts the person on the team, so the connection becomes a record instead of a guess.
      if (verdict === "confirmed" && edge.assign && !apply({ type: "assignMember", ...edge.assign })) return;
      dispatch({
        type: "link",
        id: edge.id,
        verdict,
        log: entry({ at: now(), agent: "workflow", kind: "connection", title: `${verdict === "confirmed" ? "Confirmed" : "Rejected"}: ${edge.claim ?? edge.label}`, why: edge.evidence ?? "", projectId: edge.assign?.projectId ?? null, finance: edge.from.startsWith("v:") }),
      });
      if (!edge.assign || verdict === "rejected") notify(verdict === "confirmed" ? "Connection confirmed." : "Connection removed from the map.");
    },
    remember: (projectId, text) => {
      const note = text.trim().slice(0, 400);
      if (!note) return;
      const [at, finance] = [now(), mentionsMoney(note)];
      dispatch({
        type: "remember",
        memory: { id: newId("mem"), at, projectId, text: note, source: "told", finance },
        log: entry({ at, agent: "orchestrator", kind: "memory", title: `Remembered: ${note}`, why: "You asked for this to be kept.", projectId, finance }),
      });
      notify("Saved to memory.");
    },
    forget: (id) => {
      const memory = all.memories.find((m) => m.id === id);
      if (!memory) return;
      dispatch({ type: "forget", id, log: entry({ at: now(), agent: "orchestrator", kind: "memory", title: "Forgot a note", why: "You asked for this to be removed.", projectId: memory.projectId, finance: memory.finance }) });
    },
    resetAgents: () => dispatch({ type: "replace", state: EMPTY_AI }),
  };

  return <AiContext.Provider value={store}>{children}</AiContext.Provider>;
}

export function useAi(): AiStore {
  const store = useContext(AiContext);
  if (!store) throw new Error("useAi must be used inside AiProvider");
  return store;
}
