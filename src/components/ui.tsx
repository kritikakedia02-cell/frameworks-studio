"use client";

import { useState } from "react";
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
export function DueDate({ day, done = false }: { day: IsoDate; done?: boolean }) {
  const diff = daysBetween(TODAY, day);
  const tone = done ? "" : diff < 0 ? "overdue" : diff <= 7 ? "soon" : "";
  return (
    <div>
      <div className="num">{formatDate(day)}</div>
      {!done && <div className={`cell-sub due ${tone}`}>{relativeDue(day)}</div>}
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

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        {breadcrumb && <div className="breadcrumb">{breadcrumb}</div>}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="toolbar">{actions}</div>}
    </header>
  );
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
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

const ICONS: Record<string, string> = {
  overview: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
  projects: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  deliverables: "M4 4h16v16H4zM8 12l3 3 5-6",
  schedule: "M4 6h16v14H4zM4 10h16M9 3v5M15 3v5",
  resources: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6",
  financials: "M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  plus: "M12 5v14M5 12h14",
};

export function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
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
