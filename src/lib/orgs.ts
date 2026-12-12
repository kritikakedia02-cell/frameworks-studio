import { seedDb } from "./seed";
import type { Db } from "./types";

/*
 * Organisations. Each one has its own storage keys for records and for agent state, and the
 * providers remount when the organisation changes, so nothing from one is in memory for another.
 */

export interface Org {
  id: string;
  name: string;
  dbKey: string;
  aiKey: string;
  seed: () => Db;
}

const r = (rupees: number) => rupees * 100;

/** A second, much smaller studio. It exists to show that organisations are kept apart. */
function northlightDb(): Db {
  return {
    projects: [
      {
        id: "p-harbour",
        code: "FW-101",
        name: "Harbour Stories",
        type: "Documentary",
        client: { name: "Konkan Trust", contactName: "Farah Dalvi", email: "farah@konkantrust.example", phone: "" },
        scope: "A 12-minute documentary on three fishing families.",
        contractValue: r(240000),
        estimatedBudget: r(150000),
        startDate: "2026-12-01",
        deadline: "2027-01-30",
        status: "Pre-production",
        team: [{ memberId: "m-ira", role: "Director" }],
        createdAt: "2026-11-30T09:00:00.000Z",
      },
    ],
    deliverables: [
      { id: "d-har-1", projectId: "p-harbour", name: "Documentary (12 min)", ownerId: null, dueDate: "2027-01-28", status: "Not started", approval: "Not sent", revisions: 0 },
    ],
    members: [
      { id: "m-ira", name: "Ira Fernandes", role: "Director", kind: "Team", dayRate: null, phone: "" },
      { id: "m-joel", name: "Joel Thomas", role: "Cinematographer", kind: "Freelancer", dayRate: r(8000), phone: "" },
      { id: "m-zoya", name: "Zoya Khan", role: "Editor", kind: "Freelancer", dayRate: r(7000), phone: "" },
    ],
    equipment: [
      { id: "e-c70", name: "Canon C70 camera kit", category: "Camera", inMaintenance: false },
      { id: "e-lav", name: "Rode lavalier audio kit", category: "Audio", inMaintenance: false },
    ],
    bookings: [
      { id: "b-har-shoot", projectId: "p-harbour", title: "Harbour shoot", kind: "Shoot", start: "2026-12-21", end: "2026-12-23", location: "Ratnagiri", memberIds: ["m-ira", "m-joel"], equipmentIds: ["e-c70", "e-lav"] },
    ],
    expenses: [
      { id: "x-har-1", projectId: "p-harbour", date: "2026-12-08", category: "Travel & food", description: "Recce travel", paidTo: "Petty cash", amount: r(9000) },
    ],
    activity: [{ id: "act-seed-harbour", projectId: "p-harbour", at: "2026-11-30T09:00:00.000Z", text: "Project created for Konkan Trust" }],
  };
}

export const ORGS: Org[] = [
  // The first key predates organisations. Keeping it means nobody loses their saved demo data.
  { id: "frameworks", name: "FrameWorks Studio", dbKey: "frameworks-studio-v2", aiKey: "csos-frameworks-ai-v1", seed: seedDb },
  { id: "northlight", name: "Northlight Films", dbKey: "csos-northlight-db-v1", aiKey: "csos-northlight-ai-v1", seed: northlightDb },
];

export function orgById(id: string | null): Org {
  return ORGS.find((o) => o.id === id) ?? ORGS[0];
}
