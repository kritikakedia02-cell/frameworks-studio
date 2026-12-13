"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useState } from "react";
import { reducer, type Action, type Change, type DeliverableStep, type NewProject } from "./reducer";
import type { Org } from "./orgs";
import { capabilityFor, visibleDb, whoCan } from "./roles";
import { useSession } from "./session";
import type { Booking, Db, Deliverable, Expense, ProjectStatus } from "./types";

const TOAST: Record<Action["type"], string> = {
  createProject: "Project created.",
  setProjectStatus: "Project status updated.",
  addDeliverable: "Deliverable added.",
  updateDeliverable: "Deliverable updated.",
  deliverableStep: "Deliverable updated.",
  assignMember: "Team member assigned.",
  unassignMember: "Team member removed from the project.",
  addBooking: "Booking added to the schedule.",
  updateBooking: "Booking updated.",
  removeBooking: "Booking removed from the schedule.",
  addExpense: "Expense recorded.",
  removeExpense: "Expense removed.",
  toggleMaintenance: "Equipment status updated.",
  replace: "Demo data reset.",
};

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function load(org: Org): Db {
  try {
    const saved = localStorage.getItem(org.dbKey);
    if (saved) return JSON.parse(saved) as Db;
  } catch {
    // Storage can be blocked or hold old data. The demo falls back to the seed.
  }
  return org.seed();
}

interface Store {
  /** What this role may read. Money is already removed for roles that cannot see it. */
  db: Db;
  /** Runs one change if the role allows it. Returns false, with a message, when it does not. */
  apply(change: Change): boolean;
  notify(text: string): void;
  createProject(project: Omit<NewProject, "id">): string;
  setProjectStatus(projectId: string, status: ProjectStatus): void;
  addDeliverable(d: Omit<Deliverable, "id" | "status" | "approval" | "revisions">): void;
  updateDeliverable(id: string, patch: Partial<Pick<Deliverable, "ownerId" | "dueDate" | "status">>): void;
  deliverableStep(id: string, step: DeliverableStep): void;
  assignMember(projectId: string, memberId: string, role: string): void;
  unassignMember(projectId: string, memberId: string): void;
  addBooking(booking: Omit<Booking, "id">): void;
  removeBooking(id: string): void;
  addExpense(expense: Omit<Expense, "id">): void;
  removeExpense(id: string): void;
  toggleMaintenance(equipmentId: string): void;
  resetDemo(): boolean;
}

const StoreContext = createContext<Store | null>(null);

/** One organisation's records. Mount it with `key={org.id}` so a switch starts from that organisation's data. */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  // SessionProvider renders this in the browser only, so reading saved data here cannot cause a hydration mismatch.
  const { org, role, can } = useSession();
  const [allData, dispatch] = useReducer(reducer, org, load);
  const db = useMemo(() => visibleDb(allData, role), [allData, role]);

  useEffect(() => {
    try {
      localStorage.setItem(org.dbKey, JSON.stringify(allData));
    } catch {
      // Private windows can refuse storage. Changes still hold for this tab.
    }
  }, [allData, org.dbKey]);

  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  const notify = (text: string) => setToast({ id: Date.now(), text });

  const send = (action: Change): boolean => {
    const needed = capabilityFor(action.type);
    if (!can(needed)) {
      notify(`Your role cannot do this. Ask ${whoCan(needed)}.`);
      return false;
    }
    dispatch({ ...action, at: new Date().toISOString() } as Action);
    notify(TOAST[action.type]);
    return true;
  };

  const store: Store = {
    db,
    apply: send,
    notify,
    createProject(project) {
      const id = newId("p");
      send({ type: "createProject", project: { ...project, id } });
      return id;
    },
    setProjectStatus: (projectId, status) => send({ type: "setProjectStatus", projectId, status }),
    addDeliverable: (d) => send({ type: "addDeliverable", deliverable: { ...d, id: newId("d") } }),
    updateDeliverable: (id, patch) => send({ type: "updateDeliverable", id, patch }),
    deliverableStep: (id, step) => send({ type: "deliverableStep", id, step }),
    assignMember: (projectId, memberId, role) => send({ type: "assignMember", projectId, memberId, role }),
    unassignMember: (projectId, memberId) => send({ type: "unassignMember", projectId, memberId }),
    addBooking: (booking) => send({ type: "addBooking", booking: { ...booking, id: newId("b") } }),
    removeBooking: (id) => send({ type: "removeBooking", id }),
    addExpense: (expense) => send({ type: "addExpense", expense: { ...expense, id: newId("x") } }),
    removeExpense: (id) => send({ type: "removeExpense", id }),
    toggleMaintenance: (equipmentId) => send({ type: "toggleMaintenance", equipmentId }),
    resetDemo: () => send({ type: "replace", db: org.seed() }),
  };

  return (
    <StoreContext.Provider value={store}>
      {children}
      {/* daisyUI toast + alert. The region stays mounted so screen readers hear each update. */}
      <div className="toast toast-end toast-bottom z-50 app:bottom-[calc(4rem+env(safe-area-inset-bottom))]" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className="alert border border-base-300 bg-base-content py-2.5 font-medium text-base-100 shadow-lg">
            {toast.text}
          </div>
        )}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

/** Lookups the screens need again and again. */
export function useLookups() {
  const { db } = useStore();
  return {
    project: (id: string) => db.projects.find((p) => p.id === id),
    member: (id: string | null) => db.members.find((m) => m.id === id),
    equipment: (id: string) => db.equipment.find((q) => q.id === id),
  };
}
