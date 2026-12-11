"use client";

import { useState } from "react";
import { CalendarRange, Clapperboard, Film, Gauge, Plus, Users, Wallet, type LucideIcon } from "lucide-react";
import { daysBetween, formatDate, formatPercent, relativeDue, TODAY } from "@/lib/format";
import type { Approval, DeliverableStatus, IsoDate, ProjectStatus } from "@/lib/types";

type Tone = "grey" | "blue" | "amber" | "green" | "red" | "violet";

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
  "Client review": "amber",
  Delivered: "green",
};

const APPROVAL_TONE: Record<Approval, Tone> = {
  "Not sent": "grey",
  Pending: "amber",
  "Changes requested": "red",
  Approved: "green",
};

export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>;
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

export function ProgressBar({ ratio, label, tone }: { ratio: number; label?: string; tone?: "done" | "over" | "risk" }) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const fill = tone ?? (ratio >= 1 ? "done" : undefined);
  return (
    <div className="progress">
      <div className="progress-track" role="progressbar" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`progress-fill ${fill ?? ""}`} style={{ width: `${clamped * 100}%` }} />
      </div>
      <span className="progress-label">{label ?? formatPercent(ratio)}</span>
    </div>
  );
}

/** A date with a plain-language hint. Red when overdue, amber inside a week. */
/** `relative={false}` drops the "In 9 days" line where a countdown chip already shows it. */
export function DueDate({ day, done = false, relative = true }: { day: IsoDate; done?: boolean; relative?: boolean }) {
  const diff = daysBetween(TODAY, day);
  const tone = done ? "" : diff < 0 ? "overdue" : diff <= 7 ? "soon" : "";
  return (
    <div>
      <div className="num nowrap">{formatDate(day)}</div>
      {!done && relative && <div className={`cell-sub due nowrap ${tone}`}>{relativeDue(day)}</div>}
    </div>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: "positive" | "negative" }) {
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value ${tone ?? ""}`}>{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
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
    <header className="page-header">
      <div>
        {breadcrumb && <div className="breadcrumb">{breadcrumb}</div>}
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="toolbar">{actions}</div>}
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

/** The control-room counter row. Each cell can jump to the part of the screen it counts. */
export function StatusStrip({ cells, label }: { cells: StatusCell[]; label: string }) {
  return (
    <section className="status-strip" aria-label={label} style={{ "--cells": cells.length } as React.CSSProperties}>
      {cells.map((c) => {
        const body = (
          <>
            <span className="eyebrow">{c.label}</span>
            <strong className={c.tone ? `tone-${c.tone}` : undefined}>{c.value}</strong>
            {c.sub && <span className="muted small">{c.sub}</span>}
          </>
        );
        return c.href ? (
          <a key={c.label} href={c.href} className="status-cell">{body}</a>
        ) : (
          <div key={c.label} className="status-cell">{body}</div>
        );
      })}
    </section>
  );
}

/** A numbered section head, like a reel or scene number on a slate. */
export function SectionHead({ id, num, title, sub }: { id: string; num: string; title: string; sub?: React.ReactNode }) {
  return (
    <div className="section-head">
      <span className="section-num" aria-hidden="true">{num}</span>
      <h2 id={id}>{title}</h2>
      {sub && <span className="muted small">{sub}</span>}
      <span className="section-rule" aria-hidden="true" />
    </div>
  );
}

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
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === active} onClick={() => onChange(t.id)}>
          {t.label}
          {t.count !== undefined && <span className="tab-count">{t.count}</span>}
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
      <button type="button" className="small ghost" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="toolbar" style={{ gap: "0.3rem" }}>
      <button type="button" className="small danger" onClick={() => { onConfirm(); setAsking(false); }}>
        {confirmLabel}
      </button>
      <button type="button" className="small ghost" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
