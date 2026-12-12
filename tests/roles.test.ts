import { describe, expect, it } from "vitest";
import { can, canOpen, landingFor, visibleBookings, visibleDeliverables } from "@/lib/roles";
import { seedDb } from "@/lib/seed";

describe("what each role may see", () => {
  it("shows profit, margins and day rates to the owner only", () => {
    expect(can("Owner", "seeProfit")).toBe(true);
    expect(can("Producer", "seeProfit")).toBe(false);
    expect(can("Crew", "seeProfit")).toBe(false);
    expect(can("Owner", "seeDayRates")).toBe(true);
    expect(can("Producer", "seeDayRates")).toBe(false);
  });

  it("lets owners and producers see budgets and add expenses, but only owners remove them", () => {
    expect(can("Producer", "seeBudget")).toBe(true);
    expect(can("Crew", "seeBudget")).toBe(false);
    expect(can("Producer", "addExpense")).toBe(true);
    expect(can("Producer", "removeExpense")).toBe(false);
    expect(can("Owner", "removeExpense")).toBe(true);
  });

  it("keeps client approval and booking with owners and producers", () => {
    expect(can("Producer", "clientSteps")).toBe(true);
    expect(can("Crew", "clientSteps")).toBe(false);
    expect(can("Crew", "book")).toBe(false);
  });

  it("opens screens by role", () => {
    expect(canOpen("Owner", "/financials")).toBe(true);
    expect(canOpen("Producer", "/financials")).toBe(false);
    expect(canOpen("Producer", "/projects/p-urban")).toBe(true);
    expect(canOpen("Crew", "/deliverables")).toBe(true);
    expect(canOpen("Crew", "/schedule")).toBe(true);
    expect(canOpen("Crew", "/studio")).toBe(false);
    expect(canOpen("Crew", "/projects/p-urban")).toBe(false);
    expect(landingFor("Crew")).toBe("/deliverables");
    expect(landingFor("Producer")).toBe("/studio");
  });

  it("shows crew only their own deliverables and bookings", () => {
    const db = seedDb();
    const mine = visibleDeliverables(db.deliverables, { memberId: "m-neha", role: "Crew" });
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((d) => d.ownerId === "m-neha")).toBe(true);
    const shoots = visibleBookings(db.bookings, { memberId: "m-kabir", role: "Crew" });
    expect(shoots.every((b) => b.memberIds.includes("m-kabir"))).toBe(true);
    expect(visibleDeliverables(db.deliverables, { memberId: "m-riya", role: "Producer" })).toHaveLength(db.deliverables.length);
  });
});
