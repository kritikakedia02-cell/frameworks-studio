import { describe, expect, it } from "vitest";
import { findConflicts, projectFinancials } from "@/lib/calc";
import { problemWith, planConflicts } from "@/lib/ai/actions";
import { briefing } from "@/lib/ai/briefing";
import { execute } from "@/lib/ai/engine";
import { buildGraph, neighbours, unverified, vendorId } from "@/lib/ai/graph";
import { lessonsFrom, openLessons, RULE } from "@/lib/ai/learning";
import { modelConfig } from "@/lib/ai/model";
import { findAmount, findDates, parseCalls, planCommand, type Call } from "@/lib/ai/planner";
import { aiReducer, capabilityOf, visibleAi } from "@/lib/ai/state";
import { EMPTY_AI, type AiState, type Draft, type Proposal } from "@/lib/ai/types";
import { ORGS } from "@/lib/orgs";
import { reducer, type Action } from "@/lib/reducer";
import { can, visibleDb, type Role } from "@/lib/roles";
import { seedDb, URBAN_PLANT_ID } from "@/lib/seed";
import type { Db } from "@/lib/types";

const AT = "2026-12-11T10:00:00.000Z";

function ids() {
  let n = 0;
  return (prefix: string) => `${prefix}-${++n}`;
}

const one = (command: string, db: Db = seedDb(), scope: string | null = null, last: string | null = null): Call => planCommand(command, db, { scope, last })[0];

function ask(command: string, { db = seedDb(), ai = EMPTY_AI, role = "Owner" as Role, scope = null as string | null } = {}) {
  return execute({ command, calls: planCommand(command, db, { scope, last: null }), scope, engine: "demo", db, ai, role, at: AT, newId: ids() });
}

/** Does what the app does on approval: check again, then run the change through the studio reducer. */
function approve(db: Db, draft: Draft): Db {
  expect(problemWith(draft.effect, db)).toBeNull();
  if (draft.effect.type !== "change") return db;
  return reducer(db, { ...draft.effect.change, at: AT } as Action);
}

function decided(ai: AiState, draft: Draft, status: "approved" | "declined", n: number): AiState {
  const proposal: Proposal = { ...draft, id: `prop-d${n}`, at: AT, status, decidedAt: AT, decidedBy: "Owner", finance: false };
  return aiReducer(ai, {
    type: "decided",
    proposal,
    memory: { id: `mem-d${n}`, at: AT, projectId: null, text: draft.title, source: "decision", finance: false },
    log: { id: `log-d${n}`, at: AT, agent: draft.agent, by: "Owner", kind: "decision", title: draft.title, why: draft.why, projectId: null, finance: false },
  });
}

describe("demo planner: questions", () => {
  it.each<[string, Partial<Call>]>([
    ["What needs my attention?", { tool: "attention" }],
    ["Is Kabir free on 15 Dec?", { tool: "availability", memberId: "m-kabir", from: "2026-12-15" }],
    ["who can shoot on 15 december", { tool: "availability", role: "Cinematographer" }],
    ["When is Kabir free?", { tool: "availability", memberId: "m-kabir", from: "2026-12-11", to: "2026-12-24" }],
    ["is the FX6 free on 15 Dec", { tool: "equipment", equipmentId: "e-fx6" }],
    ["which cameras are free tomorrow", { tool: "equipment", category: "Camera", from: "2026-12-12" }],
    ["How is Nimbus going?", { tool: "status", projectId: "p-nimbus" }],
    ["How is the budget for Urban Plant?", { tool: "finance", projectId: "p-urban" }],
    ["What is connected to Lightbox?", { tool: "connections", id: vendorId("Lightbox Rentals") }],
    ["What is missing?", { tool: "gaps" }],
    ["what could we improve", { tool: "improve" }],
    ["open the map", { tool: "open", href: "/map" }],
  ])("%s", (command, expected) => {
    expect(one(command)).toMatchObject(expected);
  });

  it("does not read 'this week' as 'this project'", () => {
    expect(one("what's due this week", seedDb(), null, "p-brew")).toMatchObject({ tool: "deliverables", filter: "week", projectId: undefined });
    expect(one("add Vikram to it", seedDb(), null, "p-brew")).toMatchObject({ tool: "assign", projectId: "p-brew" });
  });

  it("says so when a person is not in the team list, instead of answering about everyone", () => {
    expect(one("Is Rahul free tomorrow?")).toMatchObject({ tool: "clarify" });
    expect(one("is rahul free tomorrow?")).toMatchObject({ tool: "clarify" });
    expect(one("Assign Rahul to Lumen")).toMatchObject({ tool: "clarify" });
    expect(one("Is anyone free tomorrow?")).toMatchObject({ tool: "availability" });
  });
});

describe("demo planner: work", () => {
  it.each<[string, Partial<Call>]>([
    ["Book a shoot for Lumen on 8 Jan with Kabir and the FX3", { tool: "book", projectId: "p-lumen", start: "2027-01-08", memberIds: ["m-kabir"], equipmentIds: ["e-fx3"] }],
    ["Assign Dev to Serum Launch", { tool: "assign", memberId: "m-dev", projectId: "p-lumen" }],
    ["assign Neha to explainer 2", { tool: "set_owner", memberId: "m-neha", deliverableId: "d-nim-2" }],
    ["send promo video 4 for review", { tool: "deliverable_step", deliverableId: "d-up-4", step: "send" }],
    ["Mark Lumen as production", { tool: "set_status", status: "Production" }],
    ["Paid ₹12,000 to Lightbox Rentals for lights on Urban Plant", { tool: "record_expense", projectId: "p-urban", amount: 1_200_000, paidTo: "Lightbox Rentals", category: "Equipment rental" }],
    ["move nimbus shoot to 12 dec", { tool: "move_booking", bookingId: "b-nim-pickup", start: "2026-12-12" }],
    ["draft an update for Nimbus", { tool: "draft_update", projectId: "p-nimbus" }],
    ["Remember that Urban Plant prefers WhatsApp", { tool: "remember", projectId: "p-urban", text: "Urban Plant prefers WhatsApp" }],
  ])("%s", (command, expected) => {
    expect(one(command)).toMatchObject(expected);
  });

  it("splits two requests and gives each to its own agents", () => {
    expect(planCommand("Assign Dev to Lumen then draft an update for Brew", seedDb(), { scope: null, last: null }).map((c) => c.tool)).toEqual(["assign", "draft_update"]);
  });

  it("uses the workspace it is asked in", () => {
    expect(one("Book a shoot on 8 Jan with Kabir", seedDb(), "p-lumen")).toMatchObject({ tool: "book", projectId: "p-lumen" });
  });

  it("never acts on a negative or a delete", () => {
    expect(one("Don't assign Dev to Lumen").tool).toBe("clarify");
    expect(one("delete the nimbus project").tool).toBe("clarify");
  });
});

describe("dates and amounts", () => {
  it("reads the ways people write dates", () => {
    expect(findDates("15 to 17 dec")).toEqual({ from: "2026-12-15", to: "2026-12-17" });
    expect(findDates("Dec 15")).toEqual({ from: "2026-12-15", to: "2026-12-15" });
    expect(findDates("5 jan")).toEqual({ from: "2027-01-05", to: "2027-01-05" });
    expect(findDates("on monday")).toEqual({ from: "2026-12-14", to: "2026-12-14" });
    expect(findDates("31 feb")).toBe("invalid");
    expect(findDates("soon")).toBeNull();
  });

  it("reads rupees, thousands and lakhs, and ignores project codes", () => {
    expect(findAmount("₹5,000")).toBe(500_000);
    expect(findAmount("5k travel")).toBe(500_000);
    expect(findAmount("1.2 lakh")).toBe(12_000_000);
    expect(findAmount("update FW-106")).toBeNull();
  });
});

describe("conflict resolution", () => {
  it("proposes one move that clears both clashes, and leaves the records alone until it is approved", () => {
    const db = seedDb();
    const before = structuredClone(db);
    const { proposals } = ask("Fix the double booking", { db });
    expect(db).toEqual(before);
    expect(proposals).toHaveLength(1);
    expect(findConflicts(db.bookings)).toHaveLength(2);

    const after = approve(db, proposals[0]);
    expect(findConflicts(after.bookings)).toEqual([]);
    expect(after.bookings.find((b) => b.id === "b-nim-pickup")!.end < "2026-12-15").toBe(true);
    expect(planConflicts(after)).toEqual([]);
  });

  it("refuses to run a proposal that the schedule has overtaken", () => {
    const db = seedDb();
    const { proposals } = ask("Book a shoot for Lumen on 8 Jan with Kabir and the FX3", { db });
    const changed = reducer(db, {
      type: "addBooking",
      at: AT,
      booking: { id: "b-x", projectId: "p-brew", title: "Other", kind: "Shoot", start: "2027-01-08", end: "2027-01-08", location: "", memberIds: ["m-kabir"], equipmentIds: [] },
    });
    expect(problemWith(proposals[0].effect, changed)).toContain("Kabir Singh would be double-booked");
  });

  it("offers the nearest free date instead of double-booking", () => {
    const { run, proposals } = ask("Book a shoot for Urban Plant on 15 Dec with Kabir");
    expect(run.answer).toContain("would double-book Kabir Singh");
    const effect = proposals[0].effect;
    expect(effect.type === "change" && effect.change.type === "addBooking" && effect.change.booking.start).toBe("2026-12-16");
  });

  it("leaves out kit that is in maintenance", () => {
    const { proposals, run } = ask("Book a shoot for Lumen on 8 Jan with Kabir and the drone");
    const effect = proposals[0].effect;
    expect(effect.type === "change" && effect.change.type === "addBooking" && effect.change.booking.equipmentIds).toEqual([]);
    expect(run.steps.some((x) => x.why.includes("in maintenance"))).toBe(true);
  });
});

describe("answers come from the records", () => {
  it("gives the same figures as the Financials screen", () => {
    const { run } = ask("How is the budget for Urban Plant?");
    expect(run.lines.map((l) => l.text)).toEqual(["₹1,20,000 spent of ₹1,30,000", "₹70,000 forecast profit"]);
  });

  it("shows which agents worked on a booking and why", () => {
    const { run } = ask("Book a shoot for Lumen on 8 Jan with Kabir and the FX3");
    expect(run.steps.map((x) => x.agent)).toEqual(["orchestrator", "people", "equipment", "finance", "production"]);
    expect(run.steps.every((x) => x.did && x.why)).toBe(true);
  });

  it("records an approved expense", () => {
    const db = seedDb();
    const { proposals } = ask("Record 5k travel for Brew", { db });
    const after = approve(db, proposals[0]);
    const brew = (d: Db) => projectFinancials(d.projects.find((p) => p.id === "p-brew")!, d.expenses).actual;
    expect(brew(after) - brew(db)).toBe(500_000);
  });
});

describe("briefing", () => {
  it("raises only exceptions, the clash first", () => {
    const items = briefing(seedDb(), EMPTY_AI);
    expect(items[0].title).toContain("double-booked on Tue 15 Dec");
    expect(items.filter((i) => i.urgency === 1)).toHaveLength(1);
    expect(items.some((i) => i.projectId === "p-kalaa")).toBe(false);
  });

  it("shows a clash in both workspaces it touches", () => {
    for (const scope of ["p-brew", "p-nimbus"]) expect(briefing(seedDb(), EMPTY_AI, scope).some((i) => i.id.startsWith("conflict:")), scope).toBe(true);
    expect(briefing(seedDb(), EMPTY_AI, "p-lumen")).toEqual([]);
  });

  it("stops offering a declined move but keeps showing the clash", () => {
    const draft = briefing(seedDb(), EMPTY_AI)[0].draft!;
    const item = briefing(seedDb(), decided(EMPTY_AI, draft, "declined", 1))[0];
    expect(item.title).toContain("double-booked");
    expect(item.draft).toBeUndefined();
  });
});

describe("organisation map", () => {
  it("connects every kind of record", () => {
    const graph = buildGraph(seedDb());
    expect(new Set(graph.nodes.map((n) => n.type))).toEqual(new Set(["client", "project", "person", "equipment", "vendor", "budget", "task", "deliverable"]));
    const known = new Set(graph.nodes.map((n) => n.id));
    expect(graph.edges.every((e) => known.has(e.from) && known.has(e.to))).toBe(true);
  });

  it("recognises a paid supplier as a team member, with evidence", () => {
    const edge = unverified(buildGraph(seedDb())).find((e) => e.from === vendorId("Sana Qureshi"))!;
    expect(edge).toMatchObject({ to: "m-sana", label: "same person" });
    expect(edge.evidence).toContain("Sana Qureshi");
  });

  it("turns a confirmed 'works on' into a team record, and drops a rejected one", () => {
    const db = seedDb();
    const edge = unverified(buildGraph(db)).find((e) => e.assign?.memberId === "m-kabir")!;
    const after = reducer(db, { type: "assignMember", at: AT, ...edge.assign! });
    const now = neighbours(buildGraph(after), "p-lumen").filter((x) => x.node.id === "m-kabir");
    expect(now).toHaveLength(1);
    expect(now[0].edge.inferred).toBe(false);
    expect(buildGraph(db, { [edge.id]: "rejected" }).edges.some((e) => e.id === edge.id)).toBe(false);
  });

  it("notices a deliverable due the day its shoot happens, until the shoot moves", () => {
    const db = seedDb();
    const slack = (d: Db) => buildGraph(d).gaps.some((g) => g.id === "gap:slack:d-nim-3");
    expect(slack(db)).toBe(true);
    expect(slack(approve(db, planConflicts(db)[0].draft!))).toBe(false);
  });

  it("updates itself when the records change", () => {
    const db = seedDb();
    const after = reducer(db, { type: "updateDeliverable", at: AT, id: "d-grf-1", patch: { ownerId: "m-neha" } });
    expect(buildGraph(db).gaps.some((g) => g.id === "gap:owner:d-grf-1")).toBe(true);
    expect(buildGraph(after).gaps.some((g) => g.id === "gap:owner:d-grf-1")).toBe(false);
  });
});

describe("learning", () => {
  it("derives lessons from history and says how much there is", () => {
    const lessons = lessonsFrom(seedDb(), EMPTY_AI);
    expect(lessons.map((l) => l.rule.id)).toEqual([RULE.budgetBuffer, RULE.budgetWarning, RULE.reviewLead]);
    expect(lessons[0]).toMatchObject({ basis: "1 delivered project", rule: { value: 6 } });
  });

  it("changes the briefing once a rule is adopted", () => {
    const lesson = lessonsFrom(seedDb(), EMPTY_AI).find((l) => l.rule.id === RULE.reviewLead)!;
    const draft: Draft = { key: "k", kind: "A studio rule", agent: "workflow", projectId: null, title: lesson.rule.title, why: "", effect: { type: "rule", rule: lesson.rule } };
    const ai = decided(EMPTY_AI, draft, "approved", 1);
    expect(briefing(seedDb(), EMPTY_AI).some((i) => i.id.startsWith("lead:"))).toBe(false);
    expect(briefing(seedDb(), ai).filter((i) => i.id.startsWith("lead:")).map((i) => i.title)).toEqual(["Send Promo video 4: Gifting plants for review by Wed 16 Dec"]);
    expect(openLessons(lessonsFrom(seedDb(), ai), ai).some((l) => l.rule.id === RULE.reviewLead)).toBe(false);
  });

  it("proposes a new value when another finished project changes the evidence", () => {
    let db = seedDb();
    const lesson = lessonsFrom(db, EMPTY_AI)[0];
    const ai: AiState = { ...EMPTY_AI, rules: [{ ...lesson.rule, adoptedAt: AT, adoptedBy: "Owner" }] };
    db = reducer(db, { type: "addExpense", at: AT, expense: { id: "x-n", projectId: URBAN_PLANT_ID, date: "2026-12-11", category: "Location", description: "", paidTo: "", amount: 4_000_000 } });
    db = reducer(db, { type: "setProjectStatus", at: AT, projectId: URBAN_PLANT_ID, status: "Delivered" });
    const updated = openLessons(lessonsFrom(db, ai), ai).find((l) => l.rule.id === RULE.budgetBuffer)!;
    expect(updated.rule.value).toBeGreaterThan(6);
  });

  it("offers to save a repeated request, and to stop a suggestion that keeps being declined", () => {
    const run = ask("What is missing?").run;
    let ai: AiState = { ...EMPTY_AI, runs: [1, 2, 3].map((n) => ({ ...run, id: `run-${n}` })) };
    const owner = briefing(seedDb(), EMPTY_AI).find((i) => i.draft?.kind === "Assigning an owner")!.draft!;
    ai = decided(decided(ai, owner, "declined", 1), { ...owner, key: "owner:other" }, "declined", 2);
    const found = lessonsFrom(seedDb(), ai).map((l) => l.rule.id);
    expect(found).toContain("shortcut:what is missing");
    expect(found).toContain("mute:Assigning an owner");
  });
});

describe("permissions", () => {
  it("removes every money figure from what Crew can read", () => {
    const db = visibleDb(seedDb(), "Crew");
    expect(db.expenses).toEqual([]);
    expect(db.projects.every((p) => p.contractValue === 0 && p.estimatedBudget === 0)).toBe(true);
    expect(db.members.every((m) => m.dayRate === null)).toBe(true);
    expect(JSON.stringify(db)).not.toContain("₹");
  });

  it("gives Crew no money through any agent", () => {
    const db = visibleDb(seedDb(), "Crew");
    for (const command of ["How is the budget for Urban Plant?", "Who did we pay?", "What needs my attention?", "Run the weekly review", "How is Urban Plant going?", "what could we improve", "Assign Dev to Lumen", "What is connected to Urban Plant?", "Book a shoot for Lumen on 8 Jan with Dev"]) {
      const out = ask(command, { db, role: "Crew" });
      expect(JSON.stringify(out), command).not.toMatch(/₹/);
    }
  });

  it("lets Crew see their own proposal, and does not call a freelancer staff", () => {
    const { run, proposals } = ask("Assign Dev to Lumen", { db: visibleDb(seedDb(), "Crew"), role: "Crew" });
    expect(proposals[0]).toMatchObject({ finance: false, why: "Dev Malhotra is a freelancer." });
    expect(run.proposalIds).toEqual([proposals[0].id]);
  });

  it("needs the same permission to approve as to do it by hand", () => {
    const expense = ask("Record 5k travel for Brew").proposals[0];
    expect(capabilityOf(expense.effect)).toBe("finance.write");
    expect(can("Producer", "finance.write")).toBe(false);
    const move = ask("Fix the double booking").proposals[0];
    expect(can("Producer", capabilityOf(move.effect))).toBe(true);
    expect(can("Crew", capabilityOf(move.effect))).toBe(false);
  });

  it("hides runs, proposals, notes and log entries about money", () => {
    const { run, proposals, memories } = ask("Record 5k travel for Brew; remember that Brew has a late payment fee");
    const ai = aiReducer(EMPTY_AI, { type: "ran", run, proposals, memories, log: [{ id: "l", at: AT, agent: "finance", by: "Owner", kind: "request", title: run.command, why: run.answer, projectId: null, finance: run.finance }] });
    expect(visibleAi(ai, true).memories).toHaveLength(1);
    expect(visibleAi(ai, false)).toMatchObject({ runs: [], proposals: [], memories: [], log: [] });
  });
});

describe("organisations", () => {
  it("never share a storage key or a record", () => {
    const keys = ORGS.flatMap((o) => [o.dbKey, o.aiKey]);
    expect(new Set(keys).size).toBe(keys.length);
    const [a, b] = ORGS.map((o) => o.seed());
    const projects = new Set(a.projects.map((p) => p.id));
    expect(b.projects.some((p) => projects.has(p.id))).toBe(false);
  });
});

describe("model output is checked before use", () => {
  it("accepts known tools with real ids", () => {
    expect(parseCalls({ calls: [{ tool: "assign", memberId: "m-dev", projectId: "p-lumen" }] }, seedDb())).toEqual([{ tool: "assign", memberId: "m-dev", projectId: "p-lumen" }]);
  });

  it.each([
    ["an invented tool", { calls: [{ tool: "delete_everything" }] }],
    ["an invented person", { calls: [{ tool: "assign", memberId: "m-rahul", projectId: "p-lumen" }] }],
    ["a date that does not exist", { calls: [{ tool: "move_booking", bookingId: "b-nim-pickup", start: "2026-02-31" }] }],
    ["a negative expense", { calls: [{ tool: "record_expense", projectId: "p-brew", amountRupees: -5 }] }],
    ["one bad call among good ones", { calls: [{ tool: "attention" }, { tool: "status", projectId: "nope" }] }],
    ["no calls", { calls: [] }],
    ["plain text", "hello"],
    ["nothing", null],
  ])("rejects %s", (_, raw) => {
    expect(parseCalls(raw, seedDb())).toBeNull();
  });

  it("is off until a server and a model are both set", () => {
    expect(modelConfig({})).toBeNull();
    expect(modelConfig({ AI_BASE_URL: "http://localhost:11434/v1" })).toBeNull();
    expect(modelConfig({ AI_BASE_URL: "http://localhost:11434/v1/", AI_MODEL: "qwen3" })).toEqual({ baseUrl: "http://localhost:11434/v1", model: "qwen3", apiKey: undefined });
  });
});
