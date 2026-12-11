"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { parseDay, TODAY } from "@/lib/format";
import { useStore } from "@/lib/store";
import { BrandMark, SlateStripe } from "./brand";
import { Icon } from "./ui";

const NAV_GROUPS = [
  {
    label: "Production",
    items: [
      { href: "/studio", label: "Overview", icon: "overview" },
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/deliverables", label: "Deliverables", icon: "deliverables" },
      { href: "/schedule", label: "Schedule", icon: "schedule" },
    ],
  },
  {
    label: "Studio",
    items: [
      { href: "/resources", label: "Resources & Team", icon: "resources" },
      { href: "/financials", label: "Financials", icon: "financials" },
    ],
  },
] as const;

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });

function isCurrent(pathname: string, href: string): boolean {
  return pathname.startsWith(href);
}

/** "11.12.26": the date the way it is chalked on a slate. */
function slateDate(day: string): string {
  return `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(2, 4)}`;
}

export function Sidebar() {
  const pathname = usePathname();
  const { db } = useStore();
  const today = db.bookings.filter((b) => b.start <= TODAY && TODAY <= b.end);
  const shootsToday = today.filter((b) => b.kind === "Shoot").length;
  const crewToday = new Set(today.flatMap((b) => b.memberIds)).size;

  return (
    <aside className="sidebar">
      <SlateStripe />
      <div className="brand">
        <BrandMark size={34} />
        <div>
          <div className="brand-name">Creative Studio OS</div>
          <div className="brand-workspace">FrameWorks Studio</div>
        </div>
      </div>
      <nav aria-label="Main" className="nav-groups">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="nav-group-label">{group.label}</div>
            <ul className="nav">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined}>
                    <Icon name={item.icon} />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="day-slate" aria-label="Production day">
          <div className="day-slate-head">
            <span>Production day</span>
            <span>{WEEKDAY.format(parseDay(TODAY)).toUpperCase()}</span>
          </div>
          <div className="day-slate-date">{slateDate(TODAY)}</div>
          <div className="day-slate-stats">
            <span><strong>{shootsToday}</strong> on set</span>
            <span><strong>{crewToday}</strong> crew booked</span>
          </div>
        </div>
        <div className="toolbar" style={{ justifyContent: "space-between" }}>
          <ResetButton />
          <Link href="/" className="small">Sign out</Link>
        </div>
      </div>
    </aside>
  );
}

/** Asks inline rather than with a browser dialog. */
function ResetButton() {
  const { resetDemo } = useStore();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="small ghost" onClick={() => setAsking(true)}>
        Reset demo data
      </button>
    );
  }
  return (
    <div className="toolbar">
      <button
        type="button"
        className="small danger"
        onClick={() => {
          resetDemo();
          setAsking(false);
        }}
      >
        Yes, reset
      </button>
      <button type="button" className="small ghost" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </div>
  );
}
