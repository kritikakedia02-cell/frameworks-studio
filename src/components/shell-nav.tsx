"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarDays, ChevronDown, Film, Ellipsis, Sparkles, Waypoints } from "lucide-react";
import { useAi } from "@/lib/ai/store";
import { ORGS } from "@/lib/orgs";
import { ROLES, type Capability, type Role } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";
import { AskAnywhere } from "./ai/ask-anywhere";
import { BrandMark } from "./brand";
import { DisplaySettings, ViewSwitch } from "./display-controls";

const MAIN = [
  { href: "/studio", label: "Command" },
  { href: "/map", label: "Map" },
  { href: "/workflows", label: "Workflows" },
  { href: "/activity", label: "Activity" },
];

/** The record screens. Still one click away, but no longer the way into the app. */
const RECORDS: { href: string; label: string; needs?: Capability }[] = [
  { href: "/projects", label: "Projects" },
  { href: "/deliverables", label: "Deliverables" },
  { href: "/schedule", label: "Schedule" },
  { href: "/resources", label: "Resources & Team" },
  { href: "/financials", label: "Financials", needs: "finance.view" },
];

/** Mobile view: four tabs within thumb reach, and everything else under More. */
const TABS = [
  { href: "/studio", label: "Command", icon: Sparkles },
  { href: "/projects", label: "Projects", icon: Film },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/map", label: "Map", icon: Waypoints },
];

const MENU = "dropdown-content menu z-30 mt-2 w-56 rounded-box border border-base-content/10 bg-base-200 p-2 shadow-2xl";

/** A slim top bar instead of a sidebar: the work gets the full width. */
export function ShellNav() {
  const pathname = usePathname();
  const { org, can } = useSession();
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const record = RECORDS.find((r) => isOn(r.href));
  const link = (on: boolean) => `whitespace-nowrap rounded-full px-2 py-1.5 text-[13px] transition-colors sm:px-3 sm:text-sm ${on ? "bg-base-content/10 text-base-content" : "text-base-content/70 hover:text-base-content"}`;

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-base-content/10 bg-base-100/90 backdrop-blur">
        <div className="stripe h-1" aria-hidden="true" />
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2.5 lg:px-8">
          <Link href="/studio" className="flex items-center gap-2.5 font-medium tracking-tight">
            <BrandMark size={28} /> INHALT
            <span className="hidden text-[13px] font-normal text-base-content/70 sm:inline">{org.name}</span>
          </Link>
          <nav aria-label="Main" className="order-last -mx-1 flex w-full app:hidden items-center gap-0.5 md:order-none md:mx-0 md:w-auto">
            {MAIN.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isOn(item.href) ? "page" : undefined} className={link(isOn(item.href))}>{item.label}</Link>
            ))}
            {/* Remounting on navigation closes the menu. */}
            <details key={pathname} className="dropdown dropdown-end md:dropdown-start">
              <summary className={`flex cursor-pointer list-none items-center gap-1 ${link(record !== undefined)}`}>
                <span className="sm:hidden">Records</span><span className="hidden sm:inline">{record?.label ?? "Records"}</span> <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <ul className={MENU}>
                {RECORDS.filter((r) => !r.needs || can(r.needs)).map((r) => (
                  <li key={r.href}><Link href={r.href} aria-current={isOn(r.href) ? "page" : undefined}>{r.label}</Link></li>
                ))}
              </ul>
            </details>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <div className="mr-2 hidden xl:block"><ViewSwitch /></div>
            <AskAnywhere />
            <Account />
          </div>
        </div>
      </header>
      <TabBar />
    </>
  );
}

/** The bottom bar of mobile view. */
function TabBar() {
  const pathname = usePathname();
  const { can } = useSession();
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const more = [...MAIN, ...RECORDS].filter((item) => !TABS.some((t) => t.href === item.href));
  const tab = (on: boolean) => `flex h-14 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-field text-[11px] font-medium ${on ? "text-primary" : "text-base-content/70 hover:text-base-content"}`;
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-20 hidden border-t border-base-content/10 bg-base-200 px-2 pb-[env(safe-area-inset-bottom)] app:block">
      <div className="grid grid-cols-5">
        {TABS.map(({ href, label, icon: Glyph }) => (
          <Link key={href} href={href} aria-current={isOn(href) ? "page" : undefined} className={tab(isOn(href))}>
            <Glyph size={20} strokeWidth={1.75} aria-hidden="true" /> {label}
          </Link>
        ))}
        {/* Remounting on navigation closes the menu. */}
        <details key={pathname} className="dropdown dropdown-top dropdown-end">
          <summary className={tab(more.some((item) => isOn(item.href)))}>
            <Ellipsis size={20} strokeWidth={1.75} aria-hidden="true" /> More
          </summary>
          <ul className={`${MENU} mb-2`}>
            {more.filter((item) => !("needs" in item) || !item.needs || can(item.needs as Capability)).map((item) => (
              <li key={item.href}><Link href={item.href} className="py-2.5" aria-current={isOn(item.href) ? "page" : undefined}>{item.label}</Link></li>
            ))}
          </ul>
        </details>
      </div>
    </nav>
  );
}

/** Organisation, role, agent mode, reset and sign out. */
function Account() {
  const { org, role, setOrg, setRole } = useSession();
  const { model } = useAi();
  return (
    <details className="dropdown dropdown-end">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full px-3 py-1.5 text-base-content/70 hover:text-base-content">
        {role} <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div className={`${MENU} w-72 gap-4 p-4`}>
        <label className="flex flex-col gap-1.5 text-[13px] text-base-content/70">
          Organisation
          <select className="select select-sm w-full text-base-content" value={org.id} onChange={(e) => setOrg(e.target.value)}>
            {ORGS.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-base-content/70">
          Your role in this demo
          <select className="select select-sm w-full text-base-content" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <DisplaySettings />
        <p className="text-[13px] text-base-content/70">
          {model ? <>Requests are read by <span className="text-base-content">{model}</span>.</> : "Demo mode. No AI model is connected, so a built-in planner reads your requests."}
        </p>
        <div className="flex items-center justify-between border-t border-base-content/10 pt-3">
          <ResetButton />
          <Link href="/" target="_top" className="btn btn-ghost btn-xs">Sign out</Link>
        </div>
      </div>
    </details>
  );
}

/** Asks inline rather than with a browser dialog. */
function ResetButton() {
  const { resetDemo } = useStore();
  const { resetAgents } = useAi();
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
          if (resetDemo()) resetAgents();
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
