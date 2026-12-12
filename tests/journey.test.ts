import { describe, expect, it } from "vitest";
import {
  attentionFor,
  compareBreakdown,
  deliverableCounts,
  conflictsFor,
  projectsNeedingAttention,
  upcomingConflicts,
  expenseBreakdown,
  findConflicts,
  portfolioFinancials,
  projectFinancials,
  projectProgress,
} from "@/lib/calc";
import { formatMoney } from "@/lib/format";
import { reducer, type Action } from "@/lib/reducer";
import { seedDb, URBAN_PLANT_ID } from "@/lib/seed";
import type { Db } from "@/lib/types";

const AT = "2026-12-11T10:00:00.000Z";
const r = (rupees: number) => rupees * 100;

function run(db: Db, ...actions: Action[]): Db {
  return actions.reduce(reducer, db);
}

function newProject(db: Db): Db {
  return run(db, {
    type: "createProject",
    at: AT,
    project: {
      id: "p-new",
      name: "January Video Production",
      type: "Social content",
      client: { name: "Urban Plant", contactName: "Ananya Desai", email: "ananya@urbanplant.in", phone: "+91 98100 22334" },
      scope: "Five promotional videos for December.",
      contractValue: r(200000),
      estimatedBudget: r(130000),
      startDate: "2026-12-01",
      deadline: "2026-12-20",
      deliverables: [1, 2, 3, 4, 5].map((n) => ({ id: `d-new-${n}`, name: `Promo video ${n}`, dueDate: "2026-12-20", ownerId: null })),
    },
  });
}

describe("project journey through the reducer", () => {
  it("creates the project at the top of the list with a new code and five deliverables", () => {
    const db = newProject(seedDb());
    expect(db.projects[0].name).toBe("January Video Production");
    expect(db.projects[0].code).toBe("FW-107");
    expect(db.projects[0].status).toBe("Planning");
    expect(db.deliverables.filter((d) => d.projectId === "p-new")).toHaveLength(5);
    expect(db.activity[0].text).toContain("₹2,00,000");
  });

  it("moves progress as deliverable status changes", () => {
    let db = newProject(seedDb());
    expect(projectProgress("p-new", db.deliverables)).toEqual({ ratio: 0, delivered: 0, total: 5 });

    db = run(db, { type: "updateDeliverable", at: AT, id: "d-new-1", patch: { status: "In progress" } });
    expect(projectProgress("p-new", db.deliverables).ratio).toBeCloseTo(0.08);

    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "send" });
    expect(projectProgress("p-new", db.deliverables).ratio).toBeCloseTo(0.15);

    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "approve" });
    expect(projectProgress("p-new", db.deliverables)).toEqual({ ratio: 0.18, delivered: 0, total: 5 });

    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "deliver" });
    expect(projectProgress("p-new", db.deliverables)).toEqual({ ratio: 0.2, delivered: 1, total: 5 });
  });

  it("counts an Editing deliverable between production and client review", () => {
    let db = newProject(seedDb());
    db = run(db, { type: "updateDeliverable", at: AT, id: "d-new-1", patch: { status: "Editing" } });
    expect(projectProgress("p-new", db.deliverables).ratio).toBeCloseTo(0.12);
    expect(deliverableCounts(db.deliverables.filter((d) => d.projectId === "p-new"))).toMatchObject({ inProgress: 1, delivered: 0 });
  });

  it("refuses review, approval and delivery set directly as a status", () => {
    let db = newProject(seedDb());
    for (const status of ["Client review", "Approved", "Delivered"] as const) {
      db = run(db, { type: "updateDeliverable", at: AT, id: "d-new-1", patch: { status } });
      expect(db.deliverables.find((x) => x.id === "d-new-1")).toMatchObject({ status: "Not started", approval: "Not sent" });
    }
  });

  it("locks the status once a deliverable is with the client", () => {
    let db = newProject(seedDb());
    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "send" });
    db = run(db, { type: "updateDeliverable", at: AT, id: "d-new-1", patch: { status: "Editing", ownerId: "m-neha" } });
    expect(db.deliverables.find((x) => x.id === "d-new-1")).toMatchObject({ status: "Client review", ownerId: "m-neha" });
  });

  it("keeps approval and delivery as separate steps", () => {
    let db = newProject(seedDb());
    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "send" }, { type: "deliverableStep", at: AT, id: "d-new-1", step: "approve" });
    expect(db.deliverables.find((x) => x.id === "d-new-1")).toMatchObject({ status: "Approved", approval: "Approved" });
    db = run(db, { type: "deliverableStep", at: AT, id: "d-new-1", step: "deliver" });
    expect(db.deliverables.find((x) => x.id === "d-new-1")).toMatchObject({ status: "Delivered", approval: "Approved" });
  });

  it("counts a revision each time the client requests changes", () => {
    let db = newProject(seedDb());
    db = run(
      db,
      { type: "deliverableStep", at: AT, id: "d-new-2", step: "send" },
      { type: "deliverableStep", at: AT, id: "d-new-2", step: "changes" },
      { type: "deliverableStep", at: AT, id: "d-new-2", step: "send" },
      { type: "deliverableStep", at: AT, id: "d-new-2", step: "changes" },
    );
    const d = db.deliverables.find((x) => x.id === "d-new-2")!;
    expect(d).toMatchObject({ status: "In progress", approval: "Changes requested", revisions: 2 });
  });

  it("assigns a member once only", () => {
    let db = newProject(seedDb());
    const assign: Action = { type: "assignMember", at: AT, projectId: "p-new", memberId: "m-kabir", role: "Cinematographer" };
    db = run(db, assign, assign);
    expect(db.projects[0].team).toEqual([{ memberId: "m-kabir", role: "Cinematographer" }]);
  });

  it("warns when a new shoot double-books Kabir and the FX6 on 15 Dec", () => {
    const db = newProject(seedDb());
    const draft = {
      id: "b-up",
      projectId: "p-new",
      title: "Promo shoot",
      kind: "Shoot" as const,
      start: "2026-12-15",
      end: "2026-12-16",
      location: "Urban Plant nursery",
      memberIds: ["m-kabir"],
      equipmentIds: ["e-fx6"],
    };
    const found = conflictsFor(draft, db.bookings);
    // Kabir and the FX6 each clash with the Brew & Co. shoot and the Nimbus pick-up.
    expect(found.map((c) => `${c.resourceId}:${c.second.id}`).sort()).toEqual([
      "e-fx6:b-brew-shoot",
      "e-fx6:b-nim-pickup",
      "m-kabir:b-brew-shoot",
      "m-kabir:b-nim-pickup",
    ]);
    expect(conflictsFor({ ...draft, start: "2026-12-17", end: "2026-12-17" }, db.bookings)).toEqual([]);
  });

  it("gives ₹80,000 profit and a 40% margin after ₹1,20,000 of expenses", () => {
    let db = newProject(seedDb());
    const lines: [string, number][] = [
      ["Crew & freelancers", 45000],
      ["Equipment rental", 30000],
      ["Location", 15000],
      ["Post-production", 20000],
      ["Travel & food", 10000],
    ];
    for (const [i, [category, rupees]] of lines.entries()) {
      db = run(db, {
        type: "addExpense",
        at: AT,
        expense: {
          id: `x-new-${i}`,
          projectId: "p-new",
          date: "2026-12-15",
          category: category as never,
          description: category,
          paidTo: "Vendor",
          amount: r(rupees),
        },
      });
    }
    const f = projectFinancials(db.projects[0], db.expenses);
    expect(formatMoney(f.actual)).toBe("₹1,20,000");
    expect(formatMoney(f.profit)).toBe("₹80,000");
    expect(f.margin).toBeCloseTo(0.4);
    expect(formatMoney(f.remainingBudget)).toBe("₹10,000");
    expect(f.forecastMargin).toBeCloseTo(0.35);
    expect(expenseBreakdown(db.expenses.filter((e) => e.projectId === "p-new"))[0]).toMatchObject({
      category: "Crew & freelancers",
      share: 0.375,
    });

    db = run(db, { type: "removeExpense", at: AT, id: "x-new-0" });
    expect(formatMoney(projectFinancials(db.projects[0], db.expenses).actual)).toBe("₹75,000");
  });
});

describe("financial consistency", () => {
  it("portfolio totals equal the sum of the project rows, for every money figure", () => {
    const db = newProject(seedDb());
    const rows = db.projects.map((p) => projectFinancials(p, db.expenses));
    const total = portfolioFinancials(db.projects, db.expenses);
    for (const key of ["contract", "recognized", "estimated", "actual", "forecastExpenses", "overrun", "profit", "forecastProfit", "realizedProfit"] as const) {
      expect(total[key], key).toBe(rows.reduce((s, f) => s + f[key], 0));
    }
    expect(total.actual).toBe(db.expenses.reduce((s, e) => s + e.amount, 0));
    // Margins are weighted by contract value, not averaged.
    expect(total.margin).toBeCloseTo(total.profit / total.contract);
  });

  it("sums forecast expenses per project, so one project's overrun is not hidden by another's spare budget", () => {
    const db = seedDb();
    const total = portfolioFinancials(db.projects, db.expenses);
    // Kalaa is delivered and over its estimate: its actuals are final.
    const kalaa = projectFinancials(db.projects.find((p) => p.id === "p-kalaa")!, db.expenses);
    expect(kalaa.forecastExpenses).toBe(kalaa.actual);
    expect(formatMoney(kalaa.overrun)).toBe("₹15,000");
    expect(formatMoney(total.recognized)).toBe("₹4,20,000");
  });

  it("returns zero ratios instead of NaN when a project has no contract or budget", () => {
    const f = portfolioFinancials([], []);
    expect(f.margin).toBe(0);
    expect(f.budgetUsed).toBe(0);
  });
});

describe("realized against forecast", () => {
  it("counts only delivered projects as realized", () => {
    const db = seedDb();
    const total = portfolioFinancials(db.projects, db.expenses);
    // Kalaa is the only delivered project: ₹4,20,000 − ₹3,05,000.
    expect(formatMoney(total.recognized)).toBe("₹4,20,000");
    expect(formatMoney(total.realizedProfit)).toBe("₹1,15,000");
    expect(total.realizedMargin).toBeCloseTo(115000 / 420000);
    expect(projectFinancials(db.projects.find((p) => p.id === URBAN_PLANT_ID)!, db.expenses).realizedProfit).toBe(0);
  });
});

describe("dashboard counts reconcile with project records", () => {
  it("the studio deliverable counts are the sum of each project's counts", () => {
    const db = seedDb();
    const perProject = db.projects.map((p) => deliverableCounts(db.deliverables.filter((d) => d.projectId === p.id)));
    const all = deliverableCounts(db.deliverables);
    for (const key of ["total", "delivered", "inProgress", "notStarted"] as const) {
      expect(all[key], key).toBe(perProject.reduce((s, c) => s + c[key], 0));
    }
    expect(all.delivered + all.inProgress + all.notStarted).toBe(all.total);
  });

  it("puts every alert in Production, Delivery or Financial, and conflict alerts carry their clashes", () => {
    const rows = projectsNeedingAttention(seedDb());
    const nimbus = rows.find((r) => r.project.id === "p-nimbus")!.reasons;
    expect(nimbus.map((r) => r.category)).toEqual(["Production", "Financial", "Delivery", "Delivery"]);
    const conflict = nimbus.find((r) => r.category === "Production")!;
    expect(conflict.conflicts!.map((c) => c.resourceId).sort()).toEqual(["e-fx6", "m-kabir"]);
    expect(rows.find((r) => r.project.id === "p-kalaa")!.reasons[0].category).toBe("Financial");
  });
});

describe("overrun breakdown", () => {
  it("shows which categories take a larger share of an over-budget project than elsewhere", () => {
    const db = seedDb();
    const rows = compareBreakdown(
      db.expenses.filter((e) => e.projectId === "p-kalaa"),
      db.expenses.filter((e) => e.projectId !== "p-kalaa"),
    );
    const location = rows.find((r) => r.category === "Location")!;
    expect(formatMoney(location.amount)).toBe("₹90,000");
    expect(location.gap).toBeGreaterThan(0);
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
  });
});

describe("seed data", () => {
  it("holds exactly the deliberate 15 Dec conflict", () => {
    const pairs = findConflicts(seedDb().bookings).map((c) => `${c.resourceId}@${c.from}`);
    expect(pairs.sort()).toEqual(["e-fx6@2026-12-15", "m-kabir@2026-12-15"]);
  });
});

describe("Urban Plant, the primary demo project", () => {
  const db = seedDb();
  const project = db.projects.find((p) => p.id === URBAN_PLANT_ID)!;

  it("leads the project list with the agreed figures", () => {
    expect(db.projects[0].id).toBe(URBAN_PLANT_ID);
    expect(project.client.name).toBe("Urban Plant");
    expect(project.name).toBe("Monthly Video Production");
    expect(project.deadline).toBe("2026-12-20");
    expect(db.deliverables.filter((d) => d.projectId === URBAN_PLANT_ID)).toHaveLength(5);
    const f = projectFinancials(project, db.expenses);
    expect(formatMoney(f.contract)).toBe("₹2,00,000");
    expect(formatMoney(f.actual)).toBe("₹1,20,000");
    expect(formatMoney(f.profit)).toBe("₹80,000");
    expect(f.margin).toBeCloseTo(0.4);
  });

  it("is open, so no revenue is recognized and profit is a forecast", () => {
    const f = projectFinancials(project, db.expenses);
    expect(f.recognized).toBe(0);
    expect(formatMoney(f.forecastExpenses)).toBe("₹1,30,000");
    expect(formatMoney(f.forecastProfit)).toBe("₹70,000");
    expect(f.forecastMargin).toBeCloseTo(0.35);
    expect(f.overrun).toBe(0);
  });

  it("recognizes the full contract once delivered", () => {
    const f = projectFinancials({ ...project, status: "Delivered" }, db.expenses);
    expect(formatMoney(f.recognized)).toBe("₹2,00,000");
    expect(formatMoney(f.forecastProfit)).toBe("₹80,000");
  });

  it("has one deliverable count: 1 delivered, 3 in progress, 1 not started", () => {
    expect(deliverableCounts(db.deliverables.filter((d) => d.projectId === URBAN_PLANT_ID))).toEqual({
      total: 5,
      delivered: 1,
      inProgress: 3,
      notStarted: 1,
    });
  });

  it("flags the budget at risk and the client changes, nothing else", () => {
    expect(attentionFor(project, db).map((r) => r.label)).toEqual(["92% of budget used", "Client changes on 1 deliverable"]);
  });
});

describe("needs attention", () => {
  it("puts high-severity problems first: conflicts and overruns before budget risk", () => {
    const rows = projectsNeedingAttention(seedDb()).map((r) => [r.project.client.name, r.reasons.map((x) => x.label)]);
    expect(rows).toEqual([
      ["Nimbus Fintech", ["Resource conflict on 15 Dec", "90% of budget used", "Due in 4 days, 77% done", "Client changes on 1 deliverable"]],
      ["Brew & Co. Coffee", ["Resource conflict on 15 Dec"]],
      ["Kalaa Jewellers", ["Over budget by ₹15,000"]],
      ["Urban Plant", ["92% of budget used", "Client changes on 1 deliverable"]],
    ]);
  });

  it("drops a conflict from the upcoming list once it has ended", () => {
    expect(upcomingConflicts(seedDb().bookings, 14)).toHaveLength(2);
    expect(upcomingConflicts(seedDb().bookings, 14, "2026-12-16")).toHaveLength(0);
  });
});
