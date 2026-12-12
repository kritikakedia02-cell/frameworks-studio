import { describe, expect, it } from "vitest";
import { STAGES, stageOf } from "@/components/production";

describe("deliverable stages", () => {
  it("shows the seven production stages in order", () => {
    expect(STAGES).toEqual(["Not started", "In production", "Editing", "Client review", "Revisions", "Approved", "Delivered"]);
  });

  it("derives each stage from status and client approval", () => {
    expect(stageOf({ status: "Not started", approval: "Not sent" })).toBe("Not started");
    expect(stageOf({ status: "In progress", approval: "Not sent" })).toBe("In production");
    expect(stageOf({ status: "Editing", approval: "Not sent" })).toBe("Editing");
    expect(stageOf({ status: "Client review", approval: "Pending" })).toBe("Client review");
    expect(stageOf({ status: "Editing", approval: "Changes requested" })).toBe("Revisions");
    expect(stageOf({ status: "Approved", approval: "Approved" })).toBe("Approved");
    expect(stageOf({ status: "Delivered", approval: "Approved" })).toBe("Delivered");
  });
});
