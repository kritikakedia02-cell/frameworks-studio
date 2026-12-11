"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * Real screenshots of the running prototype with its demo data, captured from a production build.
 * Every caption describes something the screen actually does.
 */
const VIEWS = [
  {
    id: "overview",
    label: "Studio Overview",
    images: [{ src: "/showcase/overview.webp", alt: "Studio Overview: status strip, Needs attention control centre and upcoming deliverables" }],
    points: [
      "A status strip for the studio day: shoots, work in production, client approvals, due dates and conflicts.",
      "Needs attention, grouped into Production, Delivery and Financial, each alert linked to the fix.",
      "Deliverables due, with countdowns and their production stage.",
    ],
  },
  {
    id: "workspace",
    label: "Project Workspace",
    images: [{ src: "/showcase/workspace.webp", alt: "Project workspace for Urban Plant's Monthly Video Production" }],
    points: [
      "One place per production: client brief, scope, team, shoots, deliverables, expenses and activity.",
      "A stage rail from planning to delivery, and a timeline of shoot days and due dates.",
      "Contract value against spend, with current and forecast profit.",
    ],
  },
  {
    id: "deliverables",
    label: "Deliverables",
    images: [{ src: "/showcase/deliverables.webp", alt: "Deliverables board with stages, client approval and revisions" }],
    points: [
      "Every video across every project, with owner, due date and stage.",
      "Send for review, approve, or log client changes; revision rounds are counted.",
      "Filters by project, stage, approval and owner.",
    ],
  },
  {
    id: "operations",
    label: "Schedule & Resources",
    images: [
      { src: "/showcase/schedule.webp", alt: "Shoot calendar with bookings, deadlines and conflicts" },
      { src: "/showcase/resources.webp", alt: "Crew, freelancers and equipment with availability" },
    ],
    points: [
      "A shoot calendar with crew and kit bookings, deliverable due dates and project deadlines.",
      "Double bookings flagged when you schedule, and on the calendar.",
      "Crew, freelancers and equipment, with who is free today and the next 14 days booked.",
    ],
  },
  {
    id: "financials",
    label: "Financials",
    images: [{ src: "/showcase/financials.webp", alt: "Financials: recognized and contracted revenue, expenses and project profitability" }],
    points: [
      "Contracted against recognized revenue; current against forecast expenses.",
      "Profitability per project, with budget utilization and overruns flagged.",
      "An expense breakdown that compares categories to point at the cause of an overrun.",
    ],
  },
] as const;

export function Showcase() {
  const [active, setActive] = useState<(typeof VIEWS)[number]["id"]>("overview");
  const view = VIEWS.find((v) => v.id === active)!;
  return (
    <div className="showcase">
      <div className="showcase-tabs" role="tablist" aria-label="Product screens">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={v.id === active} onClick={() => setActive(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      <div className="showcase-body" role="tabpanel" aria-label={view.label}>
        <div className={`showcase-frame ${view.images.length > 1 ? "two" : ""}`}>
          {view.images.map((img) => (
            <Image key={img.src} src={img.src} alt={img.alt} width={1440} height={900} sizes="(max-width: 900px) 100vw, 900px" />
          ))}
        </div>
        <ul className="showcase-points">
          {view.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
