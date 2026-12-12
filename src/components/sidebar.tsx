"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { parseDay, TODAY } from "@/lib/format";
import { useLookups, useStore } from "@/lib/store";
import { canOpen } from "@/lib/roles";
import { PERSONAS } from "@/lib/seed";
import { BrandMark } from "./brand";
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

/** Active item: ivory text on a faint lime wash, a lime rail and a lime icon. Lime stays rare. */
const ACTIVE =
  "menu-active bg-white/[0.06] text-base-content shadow-[inset_2px_0_0_var(--color-primary)] [&>svg]:text-primary";

/**
 * The app shell's navigation, on daisyUI menu. A column with the production-day slate on desktop;
 * a top bar on tablet and phone (interactions unchanged from before the migration).
 */
export function Sidebar() {
  const pathname = usePathname();
  const { db, viewer } = useStore();
  // Each role sees only the screens it may open (lib/roles.ts).
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((item) => canOpen(viewer.role, item.href)) })).filter((g) => g.items.length > 0);
  const today = db.bookings.filter((b) => b.start <= TODAY && TODAY <= b.end);
  const shootsToday = today.filter((b) => b.kind === "Shoot").length;
  const crewToday = new Set(today.flatMap((b) => b.memberIds)).size;

  return (
    <aside className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 bg-base-200 px-4 pb-3 pt-4 lg:h-screen lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-8 lg:border-b-0 lg:border-r lg:border-white/[0.06] lg:bg-[#111215] lg:px-3 lg:pb-6 2xl:px-4 lg:pt-9">
      <div className="stripe absolute inset-x-0 top-0 h-1 lg:h-1.5" aria-hidden="true" />

      <div className="flex items-center gap-3 px-2">
        <BrandMark size={34} />
        <div>
          <div className="text-[15px] font-semibold tracking-tight">Creative Studio OS</div>
          <div className="mt-0.5 font-mono text-[11px] tracking-wide text-base-content/60">FrameWorks Studio</div>
        </div>
      </div>

      <nav aria-label="Main" className="lg:w-full">
        <ul className="menu menu-horizontal menu-sm gap-0.5 p-0 lg:menu-vertical lg:menu-md lg:w-full lg:gap-1">
          {groups.map((group) => (
            <li key={group.label} className="contents lg:block">
              <h2 className="menu-title hidden pb-2 pt-4 font-mono text-[10.5px] font-normal uppercase tracking-widest text-base-content/35 lg:block">
                {group.label}
              </h2>
              <ul className="contents lg:m-0 lg:flex lg:flex-col lg:gap-0.5 lg:p-0 lg:before:hidden">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                      className={`gap-3 rounded-field py-2 text-[14.5px] ${isCurrent(pathname, item.href) ? ACTIVE : "text-base-content/60 hover:bg-white/[0.03] hover:text-base-content"}`}
                    >
                      <Icon name={item.icon} />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto flex flex-col gap-2 lg:ml-0 lg:mt-auto lg:px-2">
        <div className="hidden rounded-box border border-white/[0.06] bg-linear-to-b from-base-200 to-[#151719] p-4 font-mono shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] lg:block" aria-label="Production day">
          <div className="flex justify-between text-[10.5px] uppercase tracking-widest text-base-content/60">
            <span>Production day</span>
            <span>{WEEKDAY.format(parseDay(TODAY)).toUpperCase()}</span>
          </div>
          <div className="mb-3 mt-2 text-[28px] font-light tracking-wider">{slateDate(TODAY)}</div>
          <div className="flex justify-between text-[11px] text-base-content/60">
            <span><strong className="font-semibold text-primary">{shootsToday}</strong> on set</span>
            <span><strong className="font-semibold text-primary">{crewToday}</strong> crew booked</span>
          </div>
        </div>
        <ViewingAs />
        <div className="flex items-center justify-between gap-2">
          <ResetButton />
          <Link href="/" className="btn btn-ghost btn-xs">Sign out</Link>
        </div>
      </div>
    </aside>
  );
}

/** The demo's stand-in for signing in: pick a team member and role. Every change is recorded against them. */
function ViewingAs() {
  const { viewer, setViewer } = useStore();
  const { member } = useLookups();
  return (
    <label className="flex flex-col gap-1" htmlFor="viewing-as">
      <span className="font-mono text-[10.5px] uppercase tracking-widest text-base-content/50">Viewing as</span>
      <select
        id="viewing-as"
        className="select select-sm w-full"
        value={viewer.memberId}
        onChange={(e) => setViewer(PERSONAS.find((p) => p.memberId === e.target.value) ?? PERSONAS[0])}
      >
        {PERSONAS.map((p) => (
          <option key={p.memberId} value={p.memberId}>
            {member(p.memberId)?.name} · {p.role}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Asks inline rather than with a browser dialog. */
function ResetButton() {
  const { resetDemo } = useStore();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAsking(true)}>
        Reset demo data
      </button>
    );
  }
  return (
    <span className="inline-flex gap-1">
      <button
        type="button"
        className="btn btn-error btn-soft btn-xs"
        onClick={() => {
          resetDemo();
          setAsking(false);
        }}
      >
        Yes, reset
      </button>
      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
