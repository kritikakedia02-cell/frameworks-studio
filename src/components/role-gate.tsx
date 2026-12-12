"use client";

import { whoCan, type Capability } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { PageHeader } from "./ui";

/** Shows a screen only to roles that may use it. The data layer removes the figures as well. */
export function RoleGate({ needs, children }: { needs: Capability; children: React.ReactNode }) {
  const { can, role } = useSession();
  if (can(needs)) return children;
  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-8">
      <PageHeader title="Not available to your role" subtitle={`You are using the app as ${role}. Ask ${whoCan(needs)} for access.`} />
    </div>
  );
}
