import {
  bookingsForEquipment,
  bookingsForMember,
  conflictsFor,
  covers,
  deliverableCounts,
  isActive,
  isDeliverableOverdue,
  portfolioFinancials,
  projectFinancials,
  projectProgress,
  sumExpenses,
} from "../calc";
import { addDays, daysBetween, formatDate, formatMoney, formatPercent, formatShortDate, relativeDue, TODAY } from "../format";
import { can, whoCan, type Role } from "../roles";
import type { Booking, Db, IsoDate, Project } from "../types";
import { dayLabel, draftClientMessage, findFreeStart, isWeekend, listOf, planConflicts, problemWith, resourceNames, spanLabel } from "./actions";
import { briefing } from "./briefing";
import { buildGraph, neighbours, unverified } from "./graph";
import { lessonKey, lessonsFrom, openLessons } from "./learning";
import type { Call } from "./planner";
import { capabilityOf, mentionsMoney } from "./state";
import { AGENTS, type AgentId, type AiState, type Draft, type Line, type Memory, type Proposal, type Run, type Step } from "./types";

/*
 * The orchestrator. It takes the planned calls, runs each through the specialists that own the
 * data, and joins their results into one answer. It is pure: it reads the records and returns
 * proposals. It never changes a record itself; only an approval does that.
 */

export interface EngineInput {
  command: string;
  calls: Call[];
  scope: string | null;
  engine: Run["engine"];
  /** Set when a model was asked first but its plan could not be used. */
  fallback?: string;
  db: Db;
  ai: AiState;
  role: Role;
  at: string;
  newId: (prefix: string) => string;
  today?: IsoDate;
}

export interface EngineOutput {
  run: Run;
  proposals: Proposal[];
  memories: Memory[];
  /** A page to open, for "open ..." requests. */
  open?: string;
}

interface Part {
  steps: Step[];
  answer: string;
  lines?: Line[];
  drafts?: Draft[];
  next?: string[];
  projectId?: string;
  memory?: { projectId: string | null; text: string };
  finance?: boolean;
  open?: string;
}

interface Ctx {
  db: Db;
  ai: AiState;
  role: Role;
  command: string;
  today: IsoDate;
}

const s = (agent: AgentId, did: string, why: string): Step => ({ agent, did, why });
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function execute(input: EngineInput): EngineOutput {
  const ctx: Ctx = { db: input.db, ai: input.ai, role: input.role, command: input.command, today: input.today ?? TODAY };
  const parts = input.calls.map((call) => runCall(call, ctx));

  const agents = [...new Set(parts.flatMap((p) => p.steps.map((x) => x.agent)))].filter((a) => a !== "orchestrator");
  const steps: Step[] = [
    s(
      "orchestrator",
      agents.length > 0 ? `Passed this to ${listOf(agents.map((a) => AGENTS[a].name))}` : "Read the request",
      input.fallback ?? (input.engine === "model" ? "The language model read the request and chose the tools." : "The built-in planner matched the request to the tools. No model is connected."),
    ),
    ...parts.flatMap((p) => p.steps),
  ];

  const proposals: Proposal[] = [];
  const blocked: Line[] = [];
  for (const draft of parts.flatMap((p) => p.drafts ?? [])) {
    const waiting = input.ai.proposals.find((p) => p.key === draft.key && p.status === "pending");
    if (waiting) {
      proposals.push(waiting);
      continue;
    }
    const problem = problemWith(draft.effect, input.db, ctx.today);
    if (problem) {
      blocked.push({ text: `Not proposed: ${draft.title}`, sub: problem, tone: "warn" });
      continue;
    }
    const capability = capabilityOf(draft.effect);
    proposals.push({ ...draft, id: input.newId("prop"), at: input.at, status: "pending", finance: capability === "finance.write" || (can(input.role, "finance.view") && mentionsMoney(`${draft.title} ${draft.why}`)) });
    if (!can(input.role, capability)) blocked.push({ text: `This needs approval from ${whoCan(capability)}.`, tone: "warn" });
  }

  const lines = [...parts.flatMap((p) => p.lines ?? []), ...blocked];
  // Roles without finance access get answers built from data with the money already removed, so their own runs stay visible to them.
  const finance = can(input.role, "finance.view") && (parts.some((p) => p.finance) || mentionsMoney(input.command) || proposals.some((p) => p.finance));
  const projectId = [...parts].reverse().find((p) => p.projectId)?.projectId ?? input.scope;

  return {
    run: {
      id: input.newId("run"),
      at: input.at,
      command: input.command,
      scope: input.scope,
      engine: input.engine,
      steps,
      answer: parts.map((p) => p.answer).join(" "),
      lines,
      proposalIds: proposals.map((p) => p.id),
      next: parts.flatMap((p) => p.next ?? []).slice(0, 5),
      projectId,
      finance,
    },
    proposals: proposals.filter((p) => !input.ai.proposals.some((x) => x.id === p.id)),
    memories: parts.flatMap((p) => (p.memory ? [{ ...p.memory, id: input.newId("mem"), at: input.at, source: "told" as const, finance: mentionsMoney(p.memory.text) }] : [])),
    open: parts.find((p) => p.open)?.open,
  };
}

function runCall(call: Call, ctx: Ctx): Part {
  const { db, ai, today } = ctx;
  const project = (id: string) => db.projects.find((p) => p.id === id)!;
  const member = (id: string) => db.members.find((m) => m.id === id)!;

  switch (call.tool) {
    case "attention":
      return attention(ctx);

    case "status":
      return projectStatus(project(call.projectId), ctx);

    case "availability": {
      const span = { start: call.from, end: call.to };
      const wanted = db.members.filter((m) => (!call.memberId || m.id === call.memberId) && (!call.role || m.role === call.role));
      const rows = wanted.map((m) => ({ m, busy: bookingsForMember(m.id, db.bookings).filter((b) => b.start <= call.to && call.from <= b.end) }));
      const free = rows.filter((x) => x.busy.length === 0);
      const when = spanLabel(call.from, call.to);
      const only = call.memberId ? rows[0] : undefined;
      // Over several days, a single person gets the list of days they can work.
      if (only && call.from !== call.to) {
        const days = Array.from({ length: Math.min(31, daysBetween(call.from, call.to) + 1) }, (_, i) => addDays(call.from, i));
        const freeDays = days.filter((day) => !only.busy.some((b) => covers(b, day)));
        return {
          steps: [s("people", `Checked ${only.m.name} day by day`, "A day is free when no booking covers it.")],
          answer: freeDays.length === 0 ? `${only.m.name} has no free day from ${when}.` : `${only.m.name} is free on ${freeDays.length} of ${days.length} days: ${listOf(freeDays.map(formatShortDate))}.`,
          lines: only.busy.map((b) => ({ text: b.title, sub: spanLabel(b.start, b.end), href: `/projects/${b.projectId}?tab=schedule` })),
        };
      }
      const open = only && only.busy.length > 0 ? findFreeStart({ id: "", projectId: "", title: "", kind: "Shoot", location: "", ...span, memberIds: [only.m.id], equipmentIds: [] }, db, addDays(call.to, 30), today) : null;
      return {
        steps: [s("people", `Checked ${count(wanted.length, "person", "people")} against ${count(db.bookings.length, "booking")}`, "Someone is free when no booking covers the day.")],
        answer: only
          ? only.busy.length === 0
            ? `${only.m.name} is free on ${when}.`
            : `${only.m.name} is booked on ${when}.${open ? ` The nearest free ${call.from === call.to ? "day" : "dates"}: ${spanLabel(open, addDays(open, daysBetween(call.from, call.to)))}.` : ""}`
          : free.length === 0
            ? `Nobody${call.role ? ` who works as ${call.role.toLowerCase()}` : ""} is free on ${when}.`
            : `${free.length} of ${rows.length}${call.role ? ` (${call.role.toLowerCase()})` : ""} ${free.length === 1 ? "is" : "are"} free on ${when}.`,
        lines: (only ? rows : [...free, ...rows.filter((x) => x.busy.length > 0)]).map(({ m, busy }) => ({
          text: m.name,
          sub: busy.length === 0 ? `${m.role}, free` : `${m.role}, on ${listOf(busy.map((b) => `"${b.title}"`))}`,
          href: `/resources?resource=${m.id}`,
          tone: busy.length === 0 ? ("good" as const) : busy.length > 1 ? ("bad" as const) : undefined,
        })),
      };
    }

    case "equipment": {
      const wanted = db.equipment.filter((q) => (!call.equipmentId || q.id === call.equipmentId) && (!call.category || q.category === call.category));
      const rows = wanted.map((q) => ({ q, busy: bookingsForEquipment(q.id, db.bookings).filter((b) => b.start <= call.to && call.from <= b.end) }));
      const free = rows.filter((x) => x.busy.length === 0 && !x.q.inMaintenance);
      const when = spanLabel(call.from, call.to);
      const only = call.equipmentId ? rows[0] : undefined;
      const swap = only && free.length === 0 ? db.equipment.find((q) => q.id !== only.q.id && q.category === only.q.category && !q.inMaintenance && !bookingsForEquipment(q.id, db.bookings).some((b) => b.start <= call.to && call.from <= b.end)) : undefined;
      return {
        steps: [s("equipment", `Checked ${count(wanted.length, "item")} for bookings and maintenance`, "Kit is available when it is neither booked nor being repaired.")],
        answer: only
          ? free.length === 1
            ? `The ${only.q.name} is free on ${when}.`
            : `The ${only.q.name} is ${only.q.inMaintenance ? "in maintenance" : `booked on ${when}`}.${swap ? ` The ${swap.name} is free instead.` : ""}`
          : `${free.length} of ${count(rows.length, call.category ? `${call.category.toLowerCase()} item` : "item")} ${free.length === 1 ? "is" : "are"} free on ${when}.`,
        lines: rows
          .sort((a, b) => Number(free.includes(b)) - Number(free.includes(a)))
          .map(({ q, busy }) => ({
            text: q.name,
            sub: q.inMaintenance ? "In maintenance" : busy.length === 0 ? "Free" : `On ${listOf(busy.map((b) => `"${b.title}"`))}`,
            href: `/resources?resource=${q.id}`,
            tone: q.inMaintenance ? ("warn" as const) : busy.length === 0 ? ("good" as const) : busy.length > 1 ? ("bad" as const) : undefined,
          })),
      };
    }

    case "finance":
      return finance(call.projectId ? project(call.projectId) : undefined, ctx);

    case "payments": {
      if (!can(ctx.role, "finance.view")) return noMoney();
      const rows = db.expenses.filter((e) => (!call.projectId || e.projectId === call.projectId) && (!call.vendor || e.paidTo.toLowerCase() === call.vendor.toLowerCase()));
      const payees = [...new Set(rows.map((e) => e.paidTo || "No payee"))]
        .map((name) => ({ name, own: rows.filter((e) => (e.paidTo || "No payee") === name) }))
        .sort((a, b) => sumExpenses(b.own) - sumExpenses(a.own));
      return {
        steps: [s("finance", `Added up ${count(rows.length, "payment")}`, "Payments come from recorded expenses. The app has no invoices, so it cannot tell what is still owed.")],
        answer: rows.length === 0 ? "No payments are recorded." : `${formatMoney(sumExpenses(rows))} has been paid to ${count(payees.length, "payee")}${call.projectId ? ` on ${project(call.projectId).name}` : ""}.`,
        lines: payees.slice(0, 8).map(({ name, own }) => ({ text: name, sub: `${formatMoney(sumExpenses(own))} for ${listOf([...new Set(own.map((e) => project(e.projectId).client.name))])}` })),
        finance: true,
        projectId: call.projectId,
      };
    }

    case "deliverables": {
      const own = db.deliverables.filter((d) => !call.projectId || d.projectId === call.projectId);
      const open = own.filter((d) => d.status !== "Delivered");
      const rows = open
        .filter((d) => (call.filter === "overdue" ? isDeliverableOverdue(d, today) : call.filter === "review" ? d.status === "Client review" : call.filter === "week" ? d.dueDate <= addDays(today, 7) : true))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const label = { overdue: "overdue", review: "waiting for client review", week: "due in the next 7 days", open: "still open" }[call.filter];
      return {
        steps: [s("production", `Read ${count(own.length, "deliverable")}`, `Kept the ones that are ${label}.`)],
        answer: rows.length === 0 ? `Nothing is ${label}.` : `${count(rows.length, "deliverable")} ${rows.length === 1 ? "is" : "are"} ${label}.`,
        lines: rows.map((d) => ({
          text: d.name,
          sub: `${project(d.projectId).client.name}, ${d.status.toLowerCase()}, ${relativeDue(d.dueDate, today).toLowerCase()}`,
          href: `/projects/${d.projectId}?tab=deliverables`,
          tone: isDeliverableOverdue(d, today) ? ("bad" as const) : daysBetween(today, d.dueDate) <= 3 ? ("warn" as const) : undefined,
        })),
        projectId: call.projectId,
      };
    }

    case "schedule": {
      const rows = db.bookings.filter((b) => b.start <= call.to && call.from <= b.end && (!call.projectId || b.projectId === call.projectId)).sort((a, b) => a.start.localeCompare(b.start));
      return {
        steps: [s("production", `Read the schedule for ${spanLabel(call.from, call.to)}`, "Any booking that touches these days is included.")],
        answer: rows.length === 0 ? `Nothing is scheduled for ${spanLabel(call.from, call.to)}.` : `${count(rows.length, "booking")} for ${spanLabel(call.from, call.to)}.`,
        lines: rows.map((b) => ({
          text: b.title,
          sub: `${spanLabel(b.start, b.end)}, ${project(b.projectId).client.name}${b.memberIds.length > 0 ? `, ${listOf(b.memberIds.map((id) => member(id)?.name.split(" ")[0]))}` : ""}`,
          href: `/projects/${b.projectId}?tab=schedule`,
          tone: conflictsFor(b, db.bookings).length > 0 ? ("bad" as const) : undefined,
        })),
        projectId: call.projectId,
      };
    }

    case "connections": {
      const graph = buildGraph(db, ai.links, today);
      const node = graph.nodes.find((n) => n.id === call.id);
      if (!node) return { steps: [s("workflow", "Searched the organisation map", "The item is not on it.")], answer: "I could not find that on the map." };
      const near = neighbours(graph, node.id);
      const guesses = near.filter((x) => x.edge.inferred && !x.edge.confirmed);
      return {
        steps: [s("workflow", `Followed ${count(near.length, "connection")} from ${node.label}`, "The map is rebuilt from your records each time they change.")],
        answer: `${node.label} has ${count(near.length, "connection")}${guesses.length > 0 ? `, ${guesses.length} of them worked out by the agents and not verified` : ""}.`,
        lines: near
          .sort((a, b) => Number(b.edge.inferred) - Number(a.edge.inferred) || a.node.type.localeCompare(b.node.type))
          .slice(0, 12)
          .map((x) => ({ text: x.node.label, sub: `${x.edge.label}${x.edge.evidence ? `. ${x.edge.evidence}` : `, ${x.node.sub}`}`, href: `/map?focus=${encodeURIComponent(x.node.id)}`, tone: x.edge.inferred && !x.edge.confirmed ? ("warn" as const) : undefined })),
        projectId: node.type === "project" ? node.id : undefined,
        finance: near.some((x) => x.node.type === "budget" || x.node.type === "vendor"),
      };
    }

    case "gaps": {
      const graph = buildGraph(db, ai.links, today);
      const gaps = graph.gaps.filter((g) => !call.projectId || g.projectId === call.projectId);
      const open = unverified(graph).length;
      return {
        steps: [s("workflow", "Checked the map for missing owners, producers, dates and contacts", "These gaps usually turn into delays later.")],
        answer: gaps.length === 0 ? "Nothing is missing." : `${count(gaps.length, "thing is", "things are")} missing${open > 0 && !call.projectId ? `, and ${count(open, "connection waits", "connections wait")} to be verified on the map` : ""}.`,
        lines: gaps.map((g) => ({ text: g.text, sub: g.why, href: g.href, tone: g.severity === "high" ? ("bad" as const) : undefined })),
        projectId: call.projectId,
        finance: gaps.some((g) => mentionsMoney(g.text)),
      };
    }

    case "improve": {
      const lessons = openLessons(lessonsFrom(db, ai), ai).filter((l) => !l.finance || can(ctx.role, "finance.view"));
      return {
        steps: [s("workflow", "Compared finished work, client changes, spend and your past decisions", "Repeated patterns point to a rule worth having.")],
        answer: lessons.length === 0 ? "I have no new improvements to suggest. Finished projects add more evidence." : `${count(lessons.length, "improvement")} to consider. Nothing changes until you approve it.`,
        lines: lessons.map((l) => ({ text: l.finding, sub: `${l.evidence} Based on ${l.basis}.`, href: "/workflows" })),
        drafts: lessons.map((l) => ({ key: lessonKey(l), kind: "A studio rule", agent: "workflow" as const, projectId: null, title: l.rule.title, why: l.effect, effect: { type: "rule" as const, rule: l.rule } })),
        finance: lessons.some((l) => l.finance),
      };
    }

    case "recall": {
      const own = ai.memories.filter((m) => (call.projectId ? m.projectId === call.projectId || m.projectId === null : true));
      return {
        steps: [s("orchestrator", `Read ${count(own.length, "saved memory", "saved memories")}`, call.projectId ? "This workspace's notes and the ones that apply everywhere." : "Every workspace's notes.")],
        answer: own.length === 0 ? "I have no saved notes yet. Tell me something to keep, starting with \"Remember\"." : `I am keeping ${count(own.length, "note")}${call.projectId ? ` that apply to ${project(call.projectId).name}` : ""}.`,
        lines: own.slice(0, 10).map((m) => ({ text: m.text, sub: `${m.projectId ? project(m.projectId)?.client.name ?? "Removed project" : "Whole studio"}, ${m.source === "told" ? "you told me" : "from a decision"}` })),
        projectId: call.projectId,
      };
    }

    case "weekly_review":
      return weeklyReview(ctx);

    case "resolve_conflicts": {
      const plans = planConflicts(db, today);
      return {
        steps: [
          s("people", `Found ${count(plans.flatMap((p) => p.conflicts).length, "double booking")} in the next 30 days`, "The same person or kit is on two bookings on one day."),
          ...(plans.length > 0 ? [s("equipment", "Checked that kit is free on the new dates", "Moving a booking must not cause another clash."), s("production", "Looked for the nearest date before each deadline", "The shorter booking moves, weekdays first.")] : []),
        ],
        answer: plans.length === 0 ? "There are no double bookings in the next 30 days." : `${count(plans.length, "pair of bookings clashes", "pairs of bookings clash")}. ${plans.some((p) => p.draft) ? "Here is the smallest change that clears it." : "I found no date that works."}`,
        lines: plans.map((p) => ({ text: `${resourceNames(p.conflicts, db)} on ${dayLabel(p.conflicts[0].from)}`, sub: p.stuck ?? `"${p.first.title}" and "${p.second.title}"`, tone: "bad" as const, href: "/schedule" })),
        drafts: plans.flatMap((p) => (p.draft ? [p.draft] : [])),
      };
    }

    case "assign": {
      const [m, p] = [member(call.memberId), project(call.projectId)];
      const overlap = bookingsForMember(m.id, db.bookings).filter((b) => b.end >= p.startDate && b.start <= p.deadline && b.projectId !== p.id);
      return {
        steps: [
          s("people", `Checked ${m.name}'s bookings from ${formatShortDate(p.startDate)} to ${formatShortDate(p.deadline)}`, "To warn about clashes before they join."),
          ...(m.dayRate !== null ? [s("finance", `Found a day rate of ${formatMoney(m.dayRate)}`, "Freelancers cost money for every day booked.")] : []),
        ],
        answer: `I can add ${m.name} to ${p.name}.${overlap.length > 0 ? ` They have ${count(overlap.length, "other booking")} in that period.` : " They have no other bookings in that period."}`,
        lines: overlap.map((b) => ({ text: b.title, sub: spanLabel(b.start, b.end) })),
        drafts: [
          {
            key: `assign:${p.id}:${m.id}`,
            kind: "Assigning crew",
            agent: "people",
            projectId: p.id,
            title: `Add ${m.name} to ${p.name} as ${m.role}`,
            why: m.dayRate !== null ? `${m.name} is a freelancer at ${formatMoney(m.dayRate)} a day.` : m.kind === "Freelancer" ? `${m.name} is a freelancer.` : `${m.name} is on the studio team, so there is no day rate.`,
            effect: { type: "change", change: { type: "assignMember", projectId: p.id, memberId: m.id, role: m.role } },
          },
        ],
        projectId: p.id,
        finance: m.dayRate !== null,
      };
    }

    case "set_owner": {
      const m = member(call.memberId);
      const d = db.deliverables.find((x) => x.id === call.deliverableId)!;
      const load = db.deliverables.filter((x) => x.ownerId === m.id && x.status !== "Delivered").length;
      return {
        steps: [s("people", `Counted ${m.name}'s open work`, "To keep the load even.")],
        answer: `${m.name} has ${count(load, "open deliverable")} now.`,
        drafts: [
          {
            key: `owner:${d.id}:${m.id}`,
            kind: "Assigning an owner",
            agent: "people",
            projectId: d.projectId,
            title: `Make ${m.name} the owner of ${d.name}`,
            why: `It is due ${formatShortDate(d.dueDate)} for ${project(d.projectId).client.name}.`,
            effect: { type: "change", change: { type: "updateDeliverable", id: d.id, patch: { ownerId: m.id } } },
          },
        ],
        projectId: d.projectId,
      };
    }

    case "book":
      return book(call, ctx);

    case "move_booking": {
      const b = db.bookings.find((x) => x.id === call.bookingId)!;
      const end = addDays(call.start, daysBetween(b.start, b.end));
      const p = project(b.projectId);
      const after: Booking = { ...b, start: call.start, end };
      const clashes = conflictsFor(after, db.bookings);
      const start = clashes.length > 0 ? findFreeStart(after, db, addDays(p.deadline, -1), today) : call.start;
      const steps = [s("people", "Checked the crew on the new date", `${count(b.memberIds.length, "person", "people")} must be free.`), s("equipment", "Checked the kit on the new date", `${count(b.equipmentIds.length, "item")} must be free.`)];
      if (clashes.length > 0 && !start) {
        return { steps, answer: `${resourceNames(clashes, db)} would be double-booked on ${dayLabel(clashes[0].from)}, and no other date before the deadline is free.`, projectId: p.id };
      }
      const to = start ?? call.start;
      const toEnd = addDays(to, daysBetween(b.start, b.end));
      return {
        steps,
        answer: clashes.length > 0 ? `${spanLabel(call.start, end)} would double-book ${resourceNames(clashes, db)}. ${spanLabel(to, toEnd)} is the nearest date that works.` : `Everyone and everything on "${b.title}" is free then.`,
        drafts: [
          {
            key: `move:${b.id}:${to}`,
            kind: "Moving a booking",
            agent: "production",
            projectId: p.id,
            title: `Move "${b.title}" to ${spanLabel(to, toEnd)}`,
            why: `It was ${spanLabel(b.start, b.end)}.${toEnd > p.deadline ? ` The new date is after the ${formatShortDate(p.deadline)} deadline.` : ""}${isWeekend(to) ? " It falls on a weekend." : ""}`,
            effect: { type: "change", change: { type: "updateBooking", id: b.id, patch: { start: to, end: toEnd } } },
          },
        ],
        projectId: p.id,
      };
    }

    case "deliverable_step": {
      const d = db.deliverables.find((x) => x.id === call.deliverableId)!;
      const p = project(d.projectId);
      const title = { send: `Mark ${d.name} as sent for client review`, approve: `Mark ${d.name} as approved and delivered`, changes: `Record that the client wants changes to ${d.name}` }[call.step];
      const why = { send: `It is due ${formatShortDate(d.dueDate)}. This records the step; the app does not send files.`, approve: `Only approve this if ${p.client.name} has agreed. It counts as delivered.`, changes: `It goes back to ${db.members.find((m) => m.id === d.ownerId)?.name ?? "the team"} and counts as revision ${d.revisions + 1}.` }[call.step];
      return {
        steps: [s("production", `Checked where ${d.name} is`, `It is ${d.status.toLowerCase()}.`)],
        answer: `${d.name} is ${d.status === "Client review" ? "with the client" : d.status.toLowerCase()} now.`,
        drafts: [{ key: `step:${d.id}:${call.step}:${d.revisions}:${d.status}`, kind: "Updating a deliverable", agent: "production", projectId: p.id, title, why, effect: { type: "change", change: { type: "deliverableStep", id: d.id, step: call.step } } }],
        projectId: p.id,
      };
    }

    case "set_status": {
      const p = project(call.projectId);
      const c = deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id));
      const open = c.total - c.delivered;
      return {
        steps: [s("production", `Checked ${count(c.total, "deliverable")} on ${p.name}`, "A project should not be closed with work open.")],
        answer: `${p.name} is in ${p.status} now.`,
        drafts: [
          {
            key: `status:${p.id}:${p.status}:${call.status}`,
            kind: "Changing a project's stage",
            agent: "production",
            projectId: p.id,
            title: `Change ${p.name} to ${call.status}`,
            why: call.status === "Delivered" && open > 0 ? `Careful: ${count(open, "deliverable is", "deliverables are")} still open.` : `${c.delivered} of ${c.total} deliverables are delivered.`,
            effect: { type: "change", change: { type: "setProjectStatus", projectId: p.id, status: call.status } },
          },
        ],
        projectId: p.id,
      };
    }

    case "record_expense": {
      const p = project(call.projectId);
      const seesMoney = can(ctx.role, "finance.view");
      const f = projectFinancials(p, db.expenses);
      const left = f.remainingBudget - call.amount;
      return {
        steps: [s("finance", "Checked the expense against the budget", "To show the effect before it is recorded.")],
        answer: !seesMoney ? "The expense is ready for the Owner to check." : left >= 0 ? `After this, ${p.name} has ${formatMoney(left)} of its budget left.` : `This puts ${p.name} ${formatMoney(-left)} over its budget.`,
        drafts: [
          {
            key: `expense:${p.id}:${call.amount}:${call.date}:${call.note}`,
            kind: "Recording an expense",
            agent: "finance",
            projectId: p.id,
            title: `Record ${formatMoney(call.amount)} for ${call.category} on ${p.name}`,
            why: `${formatDate(call.date)}${call.paidTo ? `, paid to ${call.paidTo}` : ", no payee given"}.`,
            effect: {
              type: "change",
              change: { type: "addExpense", expense: { id: "", projectId: p.id, date: call.date, category: call.category, description: call.note, paidTo: call.paidTo, amount: call.amount } },
            },
          },
        ],
        projectId: p.id,
        finance: true,
      };
    }

    case "draft_update": {
      const p = project(call.projectId);
      const notes = ai.memories.filter((m) => m.projectId === p.id && m.source === "told");
      return {
        steps: [
          s("production", `Wrote a message from ${p.name}'s records`, "Only delivered, waiting and open work is mentioned. No figures are included."),
          ...(notes.length > 0 ? [s("orchestrator", `Found ${count(notes.length, "note")} about this client`, notes.map((n) => n.text).join(" · "))] : []),
        ],
        answer: `A message to ${p.client.contactName || p.client.name} is ready for you to check. The app does not send it: approving opens it in your mail app.`,
        lines: notes.map((n) => ({ text: n.text, sub: "You told me this about the client" })),
        drafts: [draftClientMessage(p, db, today)],
        projectId: p.id,
        finance: notes.some((n) => n.finance),
      };
    }

    case "remember":
      return {
        steps: [s("orchestrator", "Saved it to memory", call.projectId ? "It belongs to this workspace only." : "It applies to the whole studio.")],
        answer: `I will remember that${call.projectId ? ` for ${project(call.projectId).name}` : ""}.`,
        memory: { projectId: call.projectId ?? null, text: call.text },
        projectId: call.projectId,
      };

    case "open":
      return { steps: [s("orchestrator", `Opened ${call.label}`, "You asked for this page.")], answer: `Opening ${call.label}.`, open: call.href };

    case "clarify":
      return { steps: [s("orchestrator", "Asked you a question", "Guessing could change the wrong record.")], answer: call.question, next: call.options };
  }
}

function noMoney(): Part {
  return { steps: [s("finance", "Stopped", "Your role does not include money.")], answer: "Your role cannot see money. Ask the Owner or a Producer." };
}

function attention(ctx: Ctx): Part {
  const items = briefing(ctx.db, ctx.ai, null, ctx.today).filter((i) => !i.finance || can(ctx.role, "finance.view"));
  const urgent = items.filter((i) => i.urgency === 1).length;
  return {
    steps: [...new Set(items.map((i) => i.agent))].map((a) => s(a, `Raised ${count(items.filter((i) => i.agent === a).length, "item")}`, AGENTS[a].job + ".")),
    answer: items.length === 0 ? "Nothing needs you today." : `${count(items.length, "thing needs", "things need")} you${urgent > 0 ? `, ${urgent} of them urgent` : ""}.`,
    lines: items.map((i) => ({ text: i.title, sub: i.why, href: i.href, tone: i.urgency === 1 ? ("bad" as const) : i.urgency === 2 ? ("warn" as const) : undefined })),
    drafts: items.flatMap((i) => (i.draft && i.urgency === 1 ? [i.draft] : [])),
    finance: items.some((i) => i.finance),
  };
}

function projectStatus(p: Project, ctx: Ctx): Part {
  const { db, today } = ctx;
  const own = db.deliverables.filter((d) => d.projectId === p.id);
  const c = deliverableCounts(own);
  const progress = projectProgress(p.id, db.deliverables);
  const items = briefing(db, ctx.ai, p.id, today).filter((i) => !i.finance || can(ctx.role, "finance.view"));
  const next = db.bookings.filter((b) => b.projectId === p.id && b.end >= today).sort((a, b) => a.start.localeCompare(b.start))[0];
  const notes = ctx.ai.memories.filter((m) => m.projectId === p.id && m.source === "told");
  const done = p.status === "Delivered";
  return {
    steps: [
      s("production", `Read ${count(own.length, "deliverable")} and the schedule`, "Progress is weighted by stage, as on the project page."),
      ...(can(ctx.role, "finance.view") ? [s("finance", "Checked spend against the budget", "Spend ahead of progress is an early sign of an overrun.")] : []),
    ],
    answer: done ? `${p.name} is delivered.` : `${p.name} is ${formatPercent(progress.ratio)} done and due ${formatShortDate(p.deadline)}. ${items.length === 0 ? "Nothing needs you." : `${count(items.length, "thing needs", "things need")} you.`}`,
    lines: [
      ...items.map((i) => ({ text: i.title, sub: i.why, href: i.href, tone: i.urgency === 1 ? ("bad" as const) : ("warn" as const) })),
      { text: `${c.delivered} of ${c.total} delivered`, sub: `${c.inProgress} in progress, ${c.notStarted} not started`, href: `/projects/${p.id}?tab=deliverables` },
      ...(next ? [{ text: `Next: ${next.title}`, sub: spanLabel(next.start, next.end), href: `/projects/${p.id}?tab=schedule` }] : []),
      ...notes.map((n) => ({ text: n.text, sub: "You told me this" })),
    ],
    projectId: p.id,
    finance: items.some((i) => i.finance) || notes.some((n) => n.finance),
  };
}

function finance(p: Project | undefined, ctx: Ctx): Part {
  const { db } = ctx;
  if (!can(ctx.role, "finance.view")) return noMoney();
  if (p) {
    const f = projectFinancials(p, db.expenses);
    const progress = projectProgress(p.id, db.deliverables).ratio;
    return {
      steps: [s("finance", `Added up ${count(db.expenses.filter((e) => e.projectId === p.id).length, "expense")}`, "The same formulas as the Financials screen.")],
      answer: f.overrun > 0 ? `${p.name} is ${formatMoney(f.overrun)} over budget.` : `${p.name} has spent ${formatPercent(f.budgetUsed)} of its budget with ${formatPercent(progress)} of the work done.`,
      lines: [
        { text: `${formatMoney(f.actual)} spent of ${formatMoney(f.estimated)}`, sub: f.remainingBudget >= 0 ? `${formatMoney(f.remainingBudget)} left` : `${formatMoney(-f.remainingBudget)} over`, href: `/projects/${p.id}?tab=expenses`, tone: f.overrun > 0 ? "bad" : f.budgetUsed >= 0.9 && p.status !== "Delivered" ? "warn" : undefined },
        { text: `${formatMoney(f.forecastProfit)} ${p.status === "Delivered" ? "final" : "forecast"} profit`, sub: `${formatPercent(f.forecastMargin)} of a ${formatMoney(f.contract)} contract, before overheads` },
      ],
      projectId: p.id,
      finance: true,
    };
  }
  const total = portfolioFinancials(db.projects, db.expenses);
  const rows = db.projects.map((x) => ({ x, f: projectFinancials(x, db.expenses) })).sort((a, b) => b.f.budgetUsed - a.f.budgetUsed);
  return {
    steps: [s("finance", `Added up ${count(db.projects.length, "project")}`, "Totals are the sum of the project figures, as on the Financials screen.")],
    answer: `${formatMoney(total.actual)} is spent against ${formatMoney(total.contract)} of contracts. Forecast profit is ${formatMoney(total.forecastProfit)} (${formatPercent(total.forecastMargin)}).`,
    lines: rows.map(({ x, f }) => ({
      text: x.name,
      sub: `${formatPercent(f.budgetUsed)} of budget spent, ${formatMoney(f.forecastProfit)} forecast profit`,
      href: `/projects/${x.id}?tab=expenses`,
      tone: f.overrun > 0 ? ("bad" as const) : f.budgetUsed >= 0.9 && isActive(x) ? ("warn" as const) : undefined,
    })),
    finance: true,
  };
}

/** Roles that finish the film rather than shoot it, so they are not put on a shoot by default. */
const POST_ROLE = /edit|colou?r|motion/i;

function book(call: Extract<Call, { tool: "book" }>, ctx: Ctx): Part {
  const { db, today } = ctx;
  const p = db.projects.find((x) => x.id === call.projectId)!;
  const fromTeam = call.memberIds.length === 0;
  const memberIds = fromTeam ? p.team.filter((t) => call.kind !== "Shoot" || !POST_ROLE.test(t.role)).map((t) => t.memberId) : call.memberIds;
  const down = db.equipment.filter((q) => call.equipmentIds.includes(q.id) && q.inMaintenance);
  const equipmentIds = call.equipmentIds.filter((id) => !down.some((q) => q.id === id));
  const people = db.members.filter((m) => memberIds.includes(m.id));
  const kit = db.equipment.filter((q) => equipmentIds.includes(q.id));
  const wanted: Booking = { id: "", projectId: p.id, title: `${p.name}: ${call.kind.toLowerCase()}`, kind: call.kind, start: call.start, end: call.end, location: "To be confirmed", memberIds, equipmentIds };

  const steps: Step[] = [
    s("people", people.length > 0 ? `Checked ${listOf(people.map((m) => m.name))}` : "Found nobody to book", fromTeam ? "You named nobody, so I took the project team that works on this kind of booking." : "You named them."),
    s("equipment", kit.length > 0 ? `Checked ${listOf(kit.map((q) => q.name))}` : "No kit to check", down.length > 0 ? `${listOf(down.map((q) => q.name))} is in maintenance, so I left it out.` : kit.length > 0 ? "Each item must be free and working." : "You named no kit. You can add it on the project's schedule."),
  ];

  const clashes = conflictsFor(wanted, db.bookings);
  const length = daysBetween(call.start, call.end);
  const past = call.start < today;
  const start = clashes.length > 0 || past ? findFreeStart(past ? { ...wanted, start: addDays(today, 1), end: addDays(today, 1 + length) } : wanted, db, p.deadline > call.start ? p.deadline : addDays(call.start, 30), today) : call.start;
  if (!start) {
    return { steps, answer: `${clashes.length > 0 ? `${resourceNames(clashes, db)} would be double-booked on ${dayLabel(clashes[0].from)}, and no` : "That date is in the past, and no"} date before the deadline has everyone free.`, projectId: p.id };
  }
  const end = addDays(start, length);

  const daily = people.reduce((sum, m) => sum + (m.dayRate ?? 0), 0);
  const cost = daily * (length + 1);
  const seesMoney = can(ctx.role, "finance.view");
  if (seesMoney) {
    const left = projectFinancials(p, db.expenses).remainingBudget;
    steps.push(s("finance", cost > 0 ? `Estimated ${formatMoney(cost)} for freelancers` : "Found no freelancer cost", `${p.name} has ${formatMoney(left)} of budget left${cost > left ? ", which does not cover it" : ""}.`));
  }
  steps.push(s("production", "Compared the date with the deadline", end > p.deadline ? `It is after the ${formatShortDate(p.deadline)} deadline.` : `It is ${count(daysBetween(end, p.deadline), "day")} before the ${formatShortDate(p.deadline)} deadline.`));

  const moved = start !== call.start;
  return {
    steps,
    answer: moved ? `${past ? `${dayLabel(call.start)} has passed` : `${spanLabel(call.start, call.end)} would double-book ${resourceNames(clashes, db)}`}. ${spanLabel(start, end)} is the nearest date that works.` : `${spanLabel(start, end)} works for everyone.`,
    drafts: [
      {
        key: `book:${p.id}:${call.kind}:${start}:${end}:${memberIds.join()}:${equipmentIds.join()}`,
        kind: "Booking",
        agent: "production",
        projectId: p.id,
        title: `Book a ${call.kind.toLowerCase()} for ${p.name} on ${spanLabel(start, end)}`,
        why:
          `${people.length > 0 ? `Crew: ${listOf(people.map((m) => m.name))}.` : "No crew yet."} ${kit.length > 0 ? `Kit: ${listOf(kit.map((q) => q.name))}.` : "No kit yet."} Location to be confirmed.` +
          `${seesMoney && cost > 0 ? ` Freelancers: ${formatMoney(cost)}.` : ""}${end > p.deadline ? " This is after the project deadline." : ""}`,
        effect: { type: "change", change: { type: "addBooking", booking: { ...wanted, start, end } } },
      },
    ],
    projectId: p.id,
    finance: seesMoney,
  };
}

/** Every specialist looks at its own area, and the orchestrator joins the results. */
function weeklyReview(ctx: Ctx): Part {
  const { db, ai, today } = ctx;
  const until = addDays(today, 7);
  const seesMoney = can(ctx.role, "finance.view");
  const items = briefing(db, ai, null, today).filter((i) => !i.finance || seesMoney);
  const bookings = db.bookings.filter((b) => b.end >= today && b.start <= until);
  const due = db.deliverables.filter((d) => d.status !== "Delivered" && d.dueDate <= until);
  const days = Array.from({ length: 8 }, (_, i) => addDays(today, i));
  const busiest = db.members.map((m) => ({ m, days: days.filter((day) => bookingsForMember(m.id, db.bookings).some((b) => covers(b, day))).length })).sort((a, b) => b.days - a.days)[0];
  const down = db.equipment.filter((q) => q.inMaintenance);
  const graph = buildGraph(db, ai.links, today);
  const lessons = openLessons(lessonsFrom(db, ai), ai).filter((l) => !l.finance || seesMoney);
  const atRisk = items.filter((i) => i.agent === "finance");

  return {
    steps: [
      s("production", `Found ${count(due.length, "deliverable")} due and ${count(bookings.length, "booking")} by ${formatShortDate(until)}`, "Work due soon comes first."),
      s("people", busiest && busiest.days > 0 ? `${busiest.m.name} is the busiest, booked ${busiest.days} of 8 days` : "Nobody is booked", "One overloaded person can hold up several projects."),
      s("equipment", down.length > 0 ? `${listOf(down.map((q) => q.name))} is in maintenance` : "All kit is working", "Kit out for repair cannot be booked."),
      ...(seesMoney ? [s("finance", atRisk.length > 0 ? `${count(atRisk.length, "project")} near or over budget` : "All budgets are healthy", "Compared spend with the estimate on every open project.")] : []),
      s("workflow", `Found ${count(graph.gaps.length, "gap")} in the records and ${count(lessons.length, "possible improvement")}`, "Missing information and repeated patterns."),
    ],
    answer: `${count(bookings.length, "booking")} and ${count(due.length, "deliverable")} fall in the next 7 days. ${items.length === 0 ? "Nothing needs a decision." : `${count(items.length, "thing needs", "things need")} a decision.`}`,
    lines: items.map((i) => ({ text: i.title, sub: i.why, href: i.href, tone: i.urgency === 1 ? ("bad" as const) : i.urgency === 2 ? ("warn" as const) : undefined })),
    drafts: items.flatMap((i) => (i.draft ? [i.draft] : [])),
    next: lessons.length > 0 ? ["What could we improve?", "What is missing?"] : ["What is missing?"],
    finance: seesMoney,
  };
}
