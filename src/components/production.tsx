import {
  Aperture,
  Briefcase,
  Camera,
  Clapperboard,
  Film,
  Image as ImageIcon,
  Lightbulb,
  Megaphone,
  Mic,
  Move,
  Music,
  Package,
  PartyPopper,
  Play,
  Plane,
  Smartphone,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { DeliverableCounts } from "@/lib/calc";
import type { Deliverable, Project } from "@/lib/types";
import { ProgressBar } from "./ui";

/*
 * Production visuals. Everything here is derived from existing data: there are no media files,
 * so a "thumbnail" is a small tile showing the kind of work, never a decorative image.
 */

type Tint = "blue" | "violet" | "amber" | "green" | "grey";

const PROJECT_TYPE: Record<string, { icon: LucideIcon; tint: Tint }> = {
  "Brand campaign": { icon: Megaphone, tint: "amber" },
  "Social content": { icon: Smartphone, tint: "violet" },
  "Product film": { icon: Package, tint: "blue" },
  "Corporate film": { icon: Briefcase, tint: "grey" },
  "Event coverage": { icon: PartyPopper, tint: "green" },
  "Music video": { icon: Music, tint: "violet" },
  Documentary: { icon: Film, tint: "grey" },
};

/** A small cover tile for a project, from its production type. */
export function ProjectThumb({ project, size = 36 }: { project: Pick<Project, "type" | "client">; size?: number }) {
  const kind = PROJECT_TYPE[project.type] ?? { icon: Clapperboard, tint: "grey" as Tint };
  const Glyph = kind.icon;
  return (
    <span className={`thumb tint-${kind.tint}`} style={{ width: size, height: size }} title={project.type} aria-hidden="true">
      <Glyph size={Math.round(size * 0.48)} strokeWidth={1.75} />
    </span>
  );
}

/** A project name with its cover tile and production type, for compact tables. */
export function ProjectCell({ project, sub }: { project: Pick<Project, "type" | "client" | "name">; sub?: React.ReactNode }) {
  return (
    <div className="project-cell">
      <ProjectThumb project={project} />
      <div style={{ minWidth: 0 }}>
        <div className="cell-title">{project.name}</div>
        <div className="cell-sub">{sub ?? <>{project.client.name} · {project.type}</>}</div>
      </div>
    </div>
  );
}

/* ---------- Deliverable stages ---------- */

/**
 * The production stage shown for a deliverable, derived from its status and client approval.
 * The data has no separate "Editing" or "Approved" step, so those are not shown.
 */
export const STAGES = ["Not started", "In production", "Client review", "Revisions", "Delivered"] as const;
export type Stage = (typeof STAGES)[number];

export function stageOf(d: Pick<Deliverable, "status" | "approval">): Stage {
  if (d.status === "Delivered") return "Delivered";
  if (d.status === "Client review") return "Client review";
  if (d.approval === "Changes requested") return "Revisions";
  if (d.status === "In progress") return "In production";
  return "Not started";
}

const STAGE_TINT: Record<Stage, Tint> = {
  "Not started": "grey",
  "In production": "blue",
  "Client review": "amber",
  Revisions: "amber",
  Delivered: "green",
};

/** A compact five-step track with the current stage named. */
export function StageTrack({ d }: { d: Pick<Deliverable, "status" | "approval"> }) {
  const stage = stageOf(d);
  const at = STAGES.indexOf(stage);
  return (
    <div className="stage-track" aria-label={`Stage: ${stage}`}>
      <div className="stage-steps" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span key={s} className={`stage-step ${i < at ? "past" : ""} ${i === at ? `now tint-${STAGE_TINT[stage]}` : ""}`} title={s} />
        ))}
      </div>
      <span className={`stage-label tone-${STAGE_TINT[stage]}`}>{stage}</span>
    </div>
  );
}

/** A 16:9 thumbnail for a deliverable: a play mark for video, an image mark for stills. */
export function DeliverableThumb({ d }: { d: Pick<Deliverable, "name" | "status" | "approval"> }) {
  const still = /still|image|photo/i.test(d.name);
  const Glyph = still ? ImageIcon : Play;
  return (
    <span className={`thumb video tint-${STAGE_TINT[stageOf(d)]}`} aria-hidden="true">
      <Glyph size={13} strokeWidth={2} />
    </span>
  );
}

/* ---------- Equipment ---------- */

const KIT: Record<string, LucideIcon> = {
  Camera,
  Lenses: Aperture,
  Lighting: Lightbulb,
  Audio: Mic,
  Support: Move,
  Aerial: Plane,
};

export function KitIcon({ category, size = 16 }: { category: string; size?: number }) {
  const Glyph = KIT[category] ?? Wrench;
  return <Glyph size={size} strokeWidth={1.75} aria-hidden="true" />;
}

/* ---------- Deliverable counts ---------- */

/**
 * The one way a project's deliverables are summarised. The bar is weighted progress;
 * the counts are whole deliverables, so "delivered" never means "partly done".
 */
export function DeliverableSummary({ counts, ratio, compact = false }: { counts: DeliverableCounts; ratio: number; compact?: boolean }) {
  return (
    <div style={{ minWidth: 150 }}>
      <ProgressBar ratio={ratio} label={`${counts.delivered}/${counts.total} delivered`} />
      <div className="cell-sub nowrap">
        {compact ? `${counts.inProgress} in progress · ${counts.notStarted} not started` : <CountsLine counts={counts} />}
      </div>
    </div>
  );
}

export function CountsLine({ counts }: { counts: DeliverableCounts }) {
  return (
    <>
      <span className="tone-green">{counts.delivered} delivered</span> · <span className="tone-blue">{counts.inProgress} in progress</span> ·{" "}
      <span className="muted">{counts.notStarted} not started</span>
    </>
  );
}
