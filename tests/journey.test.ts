import { describe, expect, it } from "vitest";
import {
  attentionFor,
  compareBreakdown,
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
    expect(projectProgress("p-new", db.deliverables)).toEqual({ ratio: 0.2, delivered: 1, total: 5 });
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
    for (const key of ["contract", "recognized", "estimated", "actual", "forecastExpenses", "overrun", "profit", "forecastProfit"] as const) {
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

  it("flags the budget at risk and the client changes, nothing else", () => {
    expect(attentionFor(project, db).map((r) => r.label)).toEqual(["92% of budget used", "Client changes on 1 deliverable"]);
  });
});

describe("needs attention", () => {
  it("puts high-severity problems first: conflicts and overruns before budget risk", () => {
    const rows = projectsNeedingAttention(seedDb()).map((r) => [r.project.client.name, r.reasons.map((x) => x.label)]);
    expect(rows).toEqual([
      ["Nimbus Fintech", ["Resource conflict on 15 Dec", "90% of budget used", "Due in 4 days, 72% done", "Client changes on 1 deliverable"]],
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
