"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { canOpen, landingFor } from "@/lib/roles";
import { useLookups, useStore } from "@/lib/store";
import { CARD, PAGE } from "./ds";

/**
 * Shows a screen only to the roles that may open it (see lib/roles.ts). Anyone else gets a short
 * explanation and a way to their own starting screen, so switching "Viewing as" never strands the demo.
 */
export function RoleGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { viewer } = useStore();
  const { member } = useLookups();
  if (canOpen(viewer.role, pathname)) return <>{children}</>;
  return (
    <div className={PAGE}>
      <section className={`${CARD} items-start gap-3 p-8`} role="status">
        <div className="eyebrow">Viewing as {member(viewer.memberId)?.name} · {viewer.role}</div>
        <h1 className="text-2xl font-light tracking-tight">This screen is not part of the {viewer.role} view</h1>
        <p className="max-w-prose text-base-content/60">
          {viewer.role === "Crew"
            ? "Crew see their own deliverables and bookings. Money and other people's work stay with producers and the owner."
            : "Profit, margins and day rates stay with the owner."}{" "}
          Switch &quot;Viewing as&quot; in the sidebar to see it.
        </p>
        <Link href={landingFor(viewer.role)} className="btn btn-primary btn-sm">Go to my start screen</Link>
      </section>
    </div>
  );
}
