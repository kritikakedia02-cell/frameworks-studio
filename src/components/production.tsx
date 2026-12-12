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
import { daysBetween, relativeDue, TODAY } from "@/lib/format";
import type { Deliverable, Project } from "@/lib/types";
import { ProgressBar } from "./ui";

/*
 * Production visuals. Everything here is derived from existing data: there are no media files,
 * so a "thumbnail" is a small tile showing the kind of work, never a decorative image.
 */

type Tint = "blue" | "violet" | "amber" | "green" | "grey";

/** Tints on the studio theme's semantic colours: a soft fill and a matching icon colour. */
const TINT: Record<Tint, string> = {
  blue: "bg-info/15 text-info",
  violet: "bg-accent/15 text-accent",
  amber: "bg-warning/15 text-warning",
  green: "bg-success/15 text-success",
  grey: "bg-base-content/10 text-base-content/70",
};
const TONE: Record<Tint, string> = {
  blue: "text-info",
  violet: "text-accent",
  amber: "text-warning",
  green: "text-success",
  grey: "text-base-content/60",
};
const FILL: Record<Tint, string> = {
  blue: "bg-info",
  violet: "bg-accent",
  amber: "bg-warning",
  green: "bg-success",
  grey: "bg-base-content/60",
};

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
    <span
      className={`inline-grid flex-none place-items-center rounded-field border border-base-300 ${TINT[kind.tint]}`}
      style={{ width: size, height: size }}
      title={project.type}
      aria-hidden="true"
    >
      <Glyph size={Math.round(size * 0.48)} strokeWidth={1.75} />
    </span>
  );
}

/** A project name with its cover tile and production type, for compact tables. */
export function ProjectCell({ project, sub }: { project: Pick<Project, "type" | "client" | "name">; sub?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProjectThumb project={project} />
      <div className="min-w-0">
        <div className="font-semibold">{project.name}</div>
        <div className="text-xs text-base-content/60">{sub ?? <>{project.client.name} · {project.type}</>}</div>
      </div>
    </div>
  );
}

/* ---------- Deliverable stages ---------- */

/**
 * The production stage shown for a deliverable, derived from its status and client approval.
 * Revisions is the only derived stage: work the client sent back, whatever status it is in.
 */
export const STAGES = ["Not started", "In production", "Editing", "Client review", "Revisions", "Approved", "Delivered"] as const;
export type Stage = (typeof STAGES)[number];

export function stageOf(d: Pick<Deliverable, "status" | "approval">): Stage {
  if (d.status === "Delivered") return "Delivered";
  if (d.status === "Approved") return "Approved";
  if (d.status === "Client review") return "Client review";
  if (d.approval === "Changes requested") return "Revisions";
  if (d.status === "Editing") return "Editing";
  if (d.status === "In progress") return "In production";
  return "Not started";
}

const STAGE_TINT: Record<Stage, Tint> = {
  "Not started": "grey",
  "In production": "blue",
  Editing: "violet",
  "Client review": "amber",
  Revisions: "amber",
  Approved: "green",
  Delivered: "green",
};

/** A compact seven-step track with the current stage named. */
export function StageTrack({ d }: { d: Pick<Deliverable, "status" | "approval"> }) {
  const stage = stageOf(d);
  const at = STAGES.indexOf(stage);
  return (
    <div className="flex min-w-28 flex-col gap-1" aria-label={`Stage: ${stage}`}>
      <div className="flex gap-[3px]" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span
            key={s}
            title={s}
            className={`h-1 flex-1 rounded-sm ${i < at ? "bg-base-content/75" : i === at ? FILL[STAGE_TINT[stage]] : "bg-base-300"}`}
          />
        ))}
      </div>
      <span className={`text-xs font-medium ${TONE[STAGE_TINT[stage]]}`}>{stage}</span>
    </div>
  );
}

/** A 16:9 thumbnail for a deliverable: a play mark for video, an image mark for stills. */
export function DeliverableThumb({ d }: { d: Pick<Deliverable, "name" | "status" | "approval"> }) {
  const still = /still|image|photo/i.test(d.name);
  const Glyph = still ? ImageIcon : Play;
  return (
    <span className={`inline-grid h-6 w-10 flex-none place-items-center rounded-md border border-base-300 ${TINT[STAGE_TINT[stageOf(d)]]}`} aria-hidden="true">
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
    <div className="min-w-[150px]">
      <ProgressBar ratio={ratio} label={`${counts.delivered}/${counts.total} delivered`} />
      {/* One line in table cells; free to wrap in narrow tiles. */}
      <div className={`text-xs text-base-content/60 ${compact ? "whitespace-nowrap" : ""}`}>
        {compact ? `${counts.inProgress} in progress · ${counts.notStarted} not started` : <CountsLine counts={counts} />}
      </div>
    </div>
  );
}

export function CountsLine({ counts }: { counts: DeliverableCounts }) {
  return (
    <>
      <span className="text-success">{counts.delivered} delivered</span> · <span className="text-info">{counts.inProgress} in progress</span> ·{" "}
      <span className="text-base-content/60">{counts.notStarted} not started</span>
    </>
  );
}

/* ---------- Countdown ---------- */

/** Production countdown: D-4 before the due date, D-DAY on it, D+2 when overdue. */
export function countdown(day: string, done = false): { label: string; tone: "red" | "amber" | "grey" | "green" } {
  if (done) return { label: "DONE", tone: "green" };
  const diff = daysBetween(TODAY, day);
  if (diff < 0) return { label: `D+${-diff}`, tone: "red" };
  if (diff === 0) return { label: "D-DAY", tone: "amber" };
  return { label: `D-${diff}`, tone: diff <= 7 ? "amber" : "grey" };
}

const COUNTDOWN_TONE = { red: "badge-error", amber: "badge-warning", green: "badge-success", grey: "border-base-content/30 text-base-content/70" } as const;

/** daisyUI outline badge in slate type. */
export function Countdown({ day, done = false }: { day: string; done?: boolean }) {
  const cd = countdown(day, done);
  return (
    <span className={`badge badge-outline badge-sm whitespace-nowrap font-mono font-semibold ${COUNTDOWN_TONE[cd.tone]}`} title={done ? "Delivered" : relativeDue(day)}>
      {cd.label}
    </span>
  );
}

/* ---------- Project stage rail ---------- */

const RAIL = ["Planning", "Pre-production", "Production", "Post-production", "Delivered"] as const;

/**
 * Where a production is in its life, read from the project status, on daisyUI steps.
 * Reached stages fill with lime; "On hold" is shown beside the rail, not placed on it.
 */
export function StageRail({ status }: { status: Project["status"] }) {
  const at = RAIL.indexOf(status as (typeof RAIL)[number]);
  return (
    <div className="flex items-center gap-3 overflow-x-auto rounded-box border border-base-300 bg-base-200 px-4 py-3">
      <ul className="steps steps-horizontal w-full min-w-[560px] font-mono text-[11px] uppercase tracking-wider" aria-label={`Production stage: ${status}`}>
        {RAIL.map((stage, i) => (
          <li
            key={stage}
            aria-current={i === at ? "step" : undefined}
            className={`step ${i <= at ? "step-primary" : ""} ${i === at ? "font-semibold text-base-content" : i < at ? "text-base-content/60" : "text-base-content/40"}`}
          >
            {stage}
          </li>
        ))}
      </ul>
      {status === "On hold" && <span className="badge badge-soft badge-error badge-sm">On hold</span>}
    </div>
  );
}
