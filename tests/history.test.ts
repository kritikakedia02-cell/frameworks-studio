import { describe, expect, it } from "vitest";
import { reducer, type Action } from "@/lib/reducer";
import { PERSONAS, seedDb } from "@/lib/seed";
import type { Db } from "@/lib/types";

const AT = "2026-12-11T10:00:00.000Z";
const producer = PERSONAS.find((p) => p.role === "Producer")!;

function run(db: Db, ...actions: Action[]): Db {
  return actions.reduce(reducer, db);
}

describe("decision history", () => {
  it("offers one persona per role, each a real team member", () => {
    const db = seedDb();
    expect(PERSONAS.map((p) => p.role)).toEqual(["Owner", "Producer", "Crew"]);
    for (const p of PERSONAS) expect(db.members.some((m) => m.id === p.memberId)).toBe(true);
  });

  it("records who made a change and in which role", () => {
    const db = run(seedDb(), { type: "deliverableStep", at: AT, id: "d-up-4", step: "send", by: producer });
    expect(db.activity[0]).toMatchObject({ projectId: "p-urban", actorId: producer.memberId, role: "Producer" });
  });

  it("keeps the reason given for a double booking", () => {
    const db = run(seedDb(), {
      type: "addBooking",
      at: AT,
      by: producer,
      reason: "Client moved the shoot; Kabir confirmed he can cover both",
      booking: { id: "b-new", projectId: "p-urban", title: "Pickup shots", kind: "Shoot", start: "2026-12-15", end: "2026-12-15", location: "", memberIds: ["m-kabir"], equipmentIds: [] },
    });
    expect(db.activity[0]).toMatchObject({ reason: "Client moved the shoot; Kabir confirmed he can cover both", role: "Producer" });
  });

  it("attributes every seeded entry to someone", () => {
    for (const a of seedDb().activity) expect(a.actorId).toBeTruthy();
  });
});
