"use client";

import { createContext, useContext, useState, useSyncExternalStore } from "react";
import { orgById, type Org } from "./orgs";
import { can, ROLES, type Capability, type Role } from "./roles";

/*
 * Which organisation and role this browser is using. The prototype has no accounts, so both are
 * chosen in the header. With real sign-in, these two values come from the server session instead.
 */

const KEY = "csos-session-v1";
const noop = () => () => {};

interface Session {
  org: Org;
  role: Role;
  can: (capability: Capability) => boolean;
  setOrg: (id: string) => void;
  setRole: (role: Role) => void;
}

const SessionContext = createContext<Session | null>(null);

function load(): { orgId: string; role: Role } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { orgId?: string; role?: string };
    return { orgId: orgById(saved.orgId ?? null).id, role: ROLES.find((r) => r === saved.role) ?? "Owner" };
  } catch {
    return { orgId: orgById(null).id, role: "Owner" };
  }
}

/** Renders the app in the browser only: everything below reads saved data, which the server does not have. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const ready = useSyncExternalStore(noop, () => true, () => false);
  if (!ready) {
    return (
      <p className="flex items-center gap-3 p-8 text-base-content/60">
        <span className="loading loading-spinner loading-sm" aria-hidden="true" /> Loading studio data…
      </p>
    );
  }
  return <ClientSession>{children}</ClientSession>;
}

function ClientSession({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState(load);

  function update(patch: Partial<typeof session>) {
    const next = { ...session, ...patch };
    setSession(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage. The choice still holds for this tab.
    }
  }

  return (
    <SessionContext.Provider
      value={{
        org: orgById(session.orgId),
        role: session.role,
        can: (capability) => can(session.role, capability),
        setOrg: (orgId) => update({ orgId }),
        setRole: (role) => update({ role }),
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
