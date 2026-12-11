"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { formatDate, TODAY } from "@/lib/format";
import { useStore } from "@/lib/store";
import { Clapperboard } from "lucide-react";
import { Icon } from "./ui";

const NAV = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/projects", label: "Projects", icon: "projects" },
  { href: "/deliverables", label: "Deliverables", icon: "deliverables" },
  { href: "/schedule", label: "Schedule", icon: "schedule" },
  { href: "/resources", label: "Resources & Team", icon: "resources" },
  { href: "/financials", label: "Financials", icon: "financials" },
] as const;

function isCurrent(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true"><Clapperboard size={17} strokeWidth={2} /></span>
        <div>
          <div className="brand-name">Creative Studio OS</div>
          <div className="brand-workspace">FrameWorks Studio</div>
        </div>
      </div>
      <nav aria-label="Main">
        <ul className="nav">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer">
        <span className="muted small">Demo date: {formatDate(TODAY)}</span>
        <ResetButton />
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
      <button type="button" className="small" onClick={() => setAsking(true)}>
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
