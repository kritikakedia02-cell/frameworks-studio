"use client";

import { useState } from "react";
import { CalendarRange, Clapperboard, Film, Gauge, Plus, Users, Wallet, type LucideIcon } from "lucide-react";
import { daysBetween, formatDate, formatPercent, relativeDue, TODAY } from "@/lib/format";
import type { Approval, DeliverableStatus, IsoDate, ProjectStatus } from "@/lib/types";

/*
 * Shared building blocks on daisyUI 5. The props are the ones the screens already use;
 * only the markup moved to daisyUI components (badge, progress, stat/stats, tabs, btn).
 */

type Tone = "grey" | "blue" | "amber" | "green" | "red" | "violet";

/**
 * Brand tones onto daisyUI's semantic colours (see the "studio" theme in globals.css).
 * A see-through tint, not badge-soft: badge-soft mixes into the page black, which reads darker than the cards and hides the chip.
 */
const BADGE_TONE: Record<Tone, string> = {
  grey: "bg-base-content/10 text-base-content/70",
  blue: "bg-info/15 text-info",
  amber: "bg-warning/15 text-warning",
  green: "bg-success/15 text-success",
  red: "bg-error/15 text-error",
  violet: "bg-accent/15 text-accent",
};

const PROJECT_TONE: Record<ProjectStatus, Tone> = {
  Planning: "grey",
  "Pre-production": "violet",
  Production: "blue",
  "Post-production": "amber",
  Delivered: "green",
  "On hold": "red",
};

const DELIVERABLE_TONE: Record<DeliverableStatus, Tone> = {
  "Not started": "grey",
  "In progress": "blue",
  Editing: "violet",
  "Client review": "amber",
  Approved: "green",
  Delivered: "green",
};

const APPROVAL_TONE: Record<Approval, Tone> = {
  "Not sent": "grey",
  Pending: "amber",
  "Changes requested": "red",
  Approved: "green",
};

/** A status badge: tinted fill and a dot, so colour marks meaning without shouting. */
export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`badge badge-sm gap-1.5 rounded-full border-transparent font-medium whitespace-nowrap ${BADGE_TONE[tone]}`}>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function ProjectStatusPill({ status }: { status: ProjectStatus }) {
  return <Pill tone={PROJECT_TONE[status]}>{status}</Pill>;
}

export function DeliverableStatusPill({ status }: { status: DeliverableStatus }) {
  return <Pill tone={DELIVERABLE_TONE[status]}>{status}</Pill>;
}

export function ApprovalPill({ approval }: { approval: Approval }) {
  return <Pill tone={APPROVAL_TONE[approval]}>{approval}</Pill>;
}

const PROGRESS_TONE = { done: "progress-success", over: "progress-error", risk: "progress-warning" } as const;

/** daisyUI progress with its value beside it. Neutral by default; colour only for done, risk and over. */
export function ProgressBar({ ratio, label, tone }: { ratio: number; label?: string; tone?: "done" | "over" | "risk" }) {
  const fill = tone ?? (ratio >= 1 ? "done" : undefined);
  const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  return (
    <div className="flex min-w-36 items-center gap-2.5">
      <progress
        className={`progress h-1.5 flex-1 ${fill ? PROGRESS_TONE[fill] : "text-base-content/60"}`}
        value={pct}
        max={100}
        aria-label={label ?? formatPercent(ratio)}
      />
      <span className="min-w-10 text-right text-xs tabular-nums text-base-content/60">{label ?? formatPercent(ratio)}</span>
    </div>
  );
}

/** A date with a plain-language hint. Red when overdue, amber inside a week. */
/** `relative={false}` drops the "In 9 days" line where a countdown chip already shows it. */
export function DueDate({ day, done = false, relative = true }: { day: IsoDate; done?: boolean; relative?: boolean }) {
  const diff = daysBetween(TODAY, day);
  const tone = done ? "" : diff < 0 ? "text-error font-medium" : diff <= 7 ? "text-warning font-medium" : "text-base-content/60";
  return (
    <div>
      <div className="whitespace-nowrap tabular-nums">{formatDate(day)}</div>
      {!done && relative && <div className={`whitespace-nowrap text-xs ${tone}`}>{relativeDue(day)}</div>}
    </div>
  );
}

/** A daisyUI stat in a card frame. `tone` colours the value: mint for good, red for bad. */
export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: "positive" | "negative" }) {
  return (
    <div className="stat kpi rounded-box border border-white/[0.06] bg-linear-to-b from-base-200 to-[#151719] px-4 py-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]">
      <div className="stat-title text-xs font-medium text-base-content/60">{label}</div>
      <div className={`stat-value mt-1 text-2xl font-light tracking-tight tabular-nums ${tone === "positive" ? "text-success" : tone === "negative" ? "text-error" : ""}`}>
        {value}
      </div>
      {sub && <div className="stat-desc whitespace-normal text-xs text-base-content/60">{sub}</div>}
    </div>
  );
}

/** Every screen's header: a slate-style dateline, a confident title, and the screen's actions. */
export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  eyebrow,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  /** A short monospaced dateline above the title, e.g. "FW-106 · Social content". */
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 pb-2">
      <div>
        {breadcrumb && <div className="breadcrumbs py-0 text-xs text-base-content/60">{breadcrumb}</div>}
        {eyebrow && <div className="eyebrow mb-3">{eyebrow}</div>}
        <h1 className="mb-2 text-[44px] font-light leading-[1.05] tracking-[-0.03em] lg:text-[56px]">{title}</h1>
        {subtitle && <p className="text-[15px] text-base-content/55">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export interface StatusCell {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "lime" | "amber" | "red" | "green";
  href?: string;
}

const STAT_TONE = { lime: "text-primary", amber: "text-warning", red: "text-error", green: "text-success" } as const;

/** The control-room counter row: daisyUI stats. Each cell can jump to the part of the screen it counts. */
export function StatusStrip({ cells, label }: { cells: StatusCell[]; label: string }) {
  return (
    <section
      aria-label={label}
      className="stats w-full grid-flow-row grid-cols-2 overflow-hidden rounded-box border border-white/[0.06] bg-linear-to-b from-base-200 to-[#151719] shadow-[inset_0_1px_0_rgb(255_255_255/0.05),0_12px_32px_-16px_rgb(0_0_0/0.7)] sm:grid-cols-3 xl:grid-flow-col xl:grid-cols-none"
    >
      {cells.map((c) => {
        const body = (
          <>
            <span className="stat-title eyebrow">{c.label}</span>
            <span className={`stat-value mt-2 text-[44px] font-extralight leading-none tracking-tight tabular-nums ${c.tone ? STAT_TONE[c.tone] : ""}`}>{c.value}</span>
            {c.sub && <span className="stat-desc mt-1.5 whitespace-normal">{c.sub}</span>}
          </>
        );
        return c.href ? (
          <a key={c.label} href={c.href} className="stat px-6 py-5 text-base-content no-underline transition-colors hover:bg-white/[0.03]">{body}</a>
        ) : (
          <div key={c.label} className="stat px-6 py-5">{body}</div>
        );
      })}
    </section>
  );
}

/** A numbered section head, like a reel or scene number on a slate. */
export function SectionHead({ id, num, title, sub }: { id: string; num: string; title: string; sub?: React.ReactNode }) {
  return (
    <div className="mt-8 flex items-baseline gap-4">
      <span className="font-mono text-sm text-primary" aria-hidden="true">{num}</span>
      <h2 id={id} className="whitespace-nowrap text-[28px] font-light tracking-[-0.02em]">{title}</h2>
      {sub && <span className="text-[13px] text-base-content/50">{sub}</span>}
      <span className="h-px flex-1 self-center bg-base-300" aria-hidden="true" />
    </div>
  );
}

/** daisyUI bordered tabs. The active tab is marked in lime, the rest stay quiet. */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: React.ReactNode; count?: number }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs tabs-border flex-nowrap overflow-x-auto border-b border-base-300" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === active}
          onClick={() => onChange(t.id)}
          className={`tab gap-2 whitespace-nowrap ${t.id === active ? "tab-active text-base-content [--tab-border-color:var(--color-primary)]" : "text-base-content/60"}`}
        >
          {t.label}
          {t.count !== undefined && <span className="badge badge-ghost badge-xs">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

const ICONS = {
  overview: Gauge,
  projects: Clapperboard,
  deliverables: Film,
  schedule: CalendarRange,
  resources: Users,
  financials: Wallet,
  plus: Plus,
} satisfies Record<string, LucideIcon>;

/** Lucide outline icons, one stroke weight across the product. */
export function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} strokeWidth={1.75} aria-hidden="true" />;
}

/** A destructive action that asks once, inline, before it runs. */
export function ConfirmButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex gap-1">
      <button type="button" className="btn btn-error btn-soft btn-xs" onClick={() => { onConfirm(); setAsking(false); }}>
        {confirmLabel}
      </button>
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
