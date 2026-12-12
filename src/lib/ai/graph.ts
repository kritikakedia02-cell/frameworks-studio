import { daysBetween, formatMoney, formatShortDate, TODAY } from "../format";
import type { Booking, Db, IsoDate, Project } from "../types";
import { isActive, sumExpenses } from "../calc";
import type { AiState } from "./types";

/*
 * The organisation map. It is computed from the records every time they change, so it can never
 * be out of date. Connections written in the records are facts. Connections the agents worked out
 * are marked "inferred", carry their evidence, and wait for a person to confirm or reject them.
 */

export type NodeType = "client" | "project" | "person" | "equipment" | "vendor" | "budget" | "task" | "deliverable";

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  sub: string;
  href?: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  inferred: boolean;
  confirmed: boolean;
  /** An inferred connection as a sentence a person can say yes or no to. */
  claim?: string;
  /** Why an inferred connection is believed. */
  evidence?: string;
  /** Confirming it also makes this change to the records. */
  assign?: { projectId: string; memberId: string; role: string };
}

export interface Gap {
  id: string;
  projectId: string | null;
  text: string;
  why: string;
  href: string;
  severity: "high" | "low";
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  gaps: Gap[];
}

/** Payees that are not a real supplier, so they get no node. */
const NOT_A_VENDOR = /^(petty cash|crew payroll)$/i;
const CREW_CATEGORY = "Crew & freelancers";

export function vendorId(name: string): string {
  return `v:${name.trim().toLowerCase()}`;
}

const nameWords = (name: string) => name.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);

/** "Brew & Co. Bandra" and "Brew & Co. Coffee" share their first word; "Print Hub" shares nothing. */
function sameBusiness(a: string, b: string): boolean {
  const [x, y] = [nameWords(a), nameWords(b)];
  return x.length > 0 && y.length > 0 && x[0] === y[0];
}

/** Shoots that have not finished yet. Open deliverables of the project cannot be completed before them. */
export function pendingShoots(project: Project, db: Db, today: IsoDate = TODAY): Booking[] {
  return db.bookings.filter((b) => b.projectId === project.id && b.kind === "Shoot" && b.end >= today).sort((a, b) => a.end.localeCompare(b.end));
}

export function buildGraph(db: Db, links: AiState["links"] = {}, today: IsoDate = TODAY): Graph {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();
  const gaps: Gap[] = [];

  const node = (n: GraphNode) => {
    if (!nodes.has(n.id)) nodes.set(n.id, n);
  };
  const fact = (from: string, to: string, label: string) => {
    const id = `${from}>${to}`;
    const known = edges.get(id);
    if (known) {
      if (!known.label.split(", ").includes(label)) known.label += `, ${label}`;
      return;
    }
    edges.set(id, { id, from, to, label, inferred: false, confirmed: true });
  };
  const infer = (from: string, to: string, label: string, claim: string, evidence: string, assign?: GraphEdge["assign"]) => {
    const id = `${from}~${to}`;
    if (edges.has(id) || links[id] === "rejected") return;
    edges.set(id, { id, from, to, label, inferred: true, confirmed: links[id] === "confirmed", claim, evidence, assign });
  };

  for (const m of db.members) node({ id: m.id, type: "person", label: m.name, sub: m.role, href: `/resources?resource=${m.id}` });
  for (const q of db.equipment) {
    node({ id: q.id, type: "equipment", label: q.name, sub: q.inMaintenance ? `${q.category}, in maintenance` : q.category, href: `/resources?resource=${q.id}` });
  }

  for (const p of db.projects) {
    node({ id: p.id, type: "project", label: p.name, sub: `${p.client.name} · ${p.status}`, href: `/projects/${p.id}` });
    const clientNode = `c:${p.client.name.toLowerCase()}`;
    node({ id: clientNode, type: "client", label: p.client.name, sub: p.client.contactName || "No contact name" });
    fact(clientNode, p.id, "commissioned");
    for (const t of p.team) fact(p.id, t.memberId, t.role);

    const spent = sumExpenses(db.expenses.filter((e) => e.projectId === p.id));
    if (p.estimatedBudget > 0) {
      const budget = `budget:${p.id}`;
      node({ id: budget, type: "budget", label: `${formatMoney(spent)} of ${formatMoney(p.estimatedBudget)}`, sub: "Budget spent", href: `/projects/${p.id}?tab=expenses` });
      fact(p.id, budget, "budget");
    }
  }

  for (const d of db.deliverables) {
    node({ id: d.id, type: "deliverable", label: d.name, sub: `${d.status}, due ${formatShortDate(d.dueDate)}`, href: `/projects/${d.projectId}?tab=deliverables` });
    fact(d.projectId, d.id, "delivers");
    if (d.ownerId) fact(d.id, d.ownerId, "owned by");
  }

  for (const b of db.bookings) {
    const when = b.start === b.end ? formatShortDate(b.start) : `${formatShortDate(b.start)} to ${formatShortDate(b.end)}`;
    node({ id: b.id, type: "task", label: b.title, sub: `${b.kind}, ${when}`, href: `/projects/${b.projectId}?tab=schedule` });
    fact(b.projectId, b.id, "scheduled");
    for (const id of b.memberIds) fact(b.id, id, "needs");
    for (const id of b.equipmentIds) fact(b.id, id, "uses");
  }

  /* ---------- Vendors: payees in the expense records ---------- */

  const payees = new Map<string, { name: string; projects: Set<string>; categories: Map<string, Set<string>> }>();
  for (const e of db.expenses) {
    const name = e.paidTo.trim();
    if (!name || NOT_A_VENDOR.test(name)) continue;
    const entry = payees.get(vendorId(name)) ?? { name, projects: new Set<string>(), categories: new Map<string, Set<string>>() };
    entry.projects.add(e.projectId);
    entry.categories.set(e.category, (entry.categories.get(e.category) ?? new Set<string>()).add(e.projectId));
    payees.set(vendorId(name), entry);
  }
  for (const [id, payee] of payees) {
    const total = sumExpenses(db.expenses.filter((e) => vendorId(e.paidTo) === id));
    node({ id, type: "vendor", label: payee.name, sub: `${formatMoney(total)} paid` });
    for (const projectId of payee.projects) fact(projectId, id, "paid");

    const person = db.members.find((m) => m.name.toLowerCase() === payee.name.toLowerCase());
    if (person) infer(id, person.id, "same person", `Supplier ${payee.name} is your ${person.role.toLowerCase()} ${person.name}`, `Payments to "${payee.name}" match the name of ${person.role.toLowerCase()} ${person.name}.`);

    const client = db.projects.find((p) => sameBusiness(p.client.name, payee.name))?.client;
    if (client) infer(id, `c:${client.name.toLowerCase()}`, "same business", `Supplier ${payee.name} is your client ${client.name}`, `"${payee.name}" was paid as a supplier and starts with the same name as client ${client.name}.`);

    if (!person && !client && payee.categories.has(CREW_CATEGORY) && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(payee.name) && !/(bay|hub|studio|rental|estates?)$/i.test(payee.name)) {
      const projectId = [...(payee.categories.get(CREW_CATEGORY) ?? [])][0];
      gaps.push({
        id: `gap:payee:${id}`,
        projectId,
        text: `${payee.name} was paid as crew but is not in your team list`,
        why: "Availability and double-booking checks cannot cover them.",
        href: `/projects/${projectId}?tab=expenses`,
        severity: "low",
      });
    }
  }

  /* ---------- Inferred: people who work on a project without being on its team ---------- */

  for (const p of db.projects.filter((x) => x.status !== "Delivered")) {
    const onTeam = new Set(p.team.map((t) => t.memberId));
    for (const m of db.members) {
      if (onTeam.has(m.id)) continue;
      const tasks = db.bookings.filter((b) => b.projectId === p.id && b.memberIds.includes(m.id));
      const owned = db.deliverables.filter((d) => d.projectId === p.id && d.ownerId === m.id);
      if (tasks.length + owned.length === 0) continue;
      const evidence = [tasks.length > 0 && `is booked on "${tasks[0].title}"`, owned.length > 0 && `owns "${owned[0].name}"`].filter(Boolean).join(" and ");
      infer(p.id, m.id, "works on", `${m.name} works on ${p.name}`, `${m.name} ${evidence}, but is not on the project team.`, { projectId: p.id, memberId: m.id, role: m.role });
    }
  }

  /* ---------- Inferred: open deliverables wait for the last shoot ---------- */

  for (const p of db.projects.filter(isActive)) {
    const shoots = pendingShoots(p, db, today);
    const last = shoots[shoots.length - 1];
    const open = db.deliverables.filter((d) => d.projectId === p.id && (d.status === "Not started" || d.status === "In progress"));
    if (last) {
      for (const d of open) {
        infer(d.id, last.id, "waits for", `${d.name} waits for "${last.title}"`, `${d.name} is still open and "${last.title}" has not been shot yet.`);
        const slack = daysBetween(last.end, d.dueDate);
        if (slack <= 1 && links[`${d.id}~${last.id}`] !== "rejected") {
          gaps.push({
            id: `gap:slack:${d.id}`,
            projectId: p.id,
            text: `${d.name} is due ${slack <= 0 ? (slack === 0 ? "the same day" : "before") : "one day after"} the shoot it waits for`,
            why: `"${last.title}" ends ${formatShortDate(last.end)}. That leaves ${slack <= 0 ? "no time" : "one day"} to edit.`,
            href: `/projects/${p.id}?tab=schedule`,
            severity: "high",
          });
        }
      }
    }

    if (!p.team.some((t) => /producer/i.test(t.role))) {
      gaps.push({ id: `gap:producer:${p.id}`, projectId: p.id, text: `${p.name} has no producer`, why: "Nobody on the team is responsible for schedule and client contact.", href: `/projects/${p.id}?tab=team`, severity: "low" });
    }
    for (const d of db.deliverables.filter((x) => x.projectId === p.id && !x.ownerId)) {
      gaps.push({ id: `gap:owner:${d.id}`, projectId: p.id, text: `${d.name} has no owner`, why: `It is due ${formatShortDate(d.dueDate)} for ${p.client.name}.`, href: `/projects/${p.id}?tab=deliverables`, severity: "low" });
    }
    if (!db.bookings.some((b) => b.projectId === p.id)) {
      gaps.push({ id: `gap:schedule:${p.id}`, projectId: p.id, text: `${p.name} has nothing scheduled`, why: `Its deadline is ${formatShortDate(p.deadline)}.`, href: `/projects/${p.id}?tab=schedule`, severity: "high" });
    }
    if (!p.client.email && !p.client.phone) {
      gaps.push({ id: `gap:contact:${p.id}`, projectId: p.id, text: `${p.client.name} has no email or phone`, why: "Agents cannot draft messages to this client.", href: `/projects/${p.id}`, severity: "low" });
    }
  }

  gaps.sort((a, b) => Number(b.severity === "high") - Number(a.severity === "high"));
  return { nodes: [...nodes.values()], edges: [...edges.values()], gaps };
}

/** Every connection of one node, with the node on the other end. */
export function neighbours(graph: Graph, id: string): { node: GraphNode; edge: GraphEdge }[] {
  return graph.edges.flatMap((edge) => {
    const other = edge.from === id ? edge.to : edge.to === id ? edge.from : null;
    const node = other && graph.nodes.find((n) => n.id === other);
    return node ? [{ node, edge }] : [];
  });
}

export function unverified(graph: Graph): GraphEdge[] {
  return graph.edges.filter((e) => e.inferred && !e.confirmed);
}
