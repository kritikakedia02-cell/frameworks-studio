"use client";

import { createContext, useContext, useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { reducer, type Action, type DeliverableStep, type NewProject } from "./reducer";
import { PERSONAS, seedDb } from "./seed";
import type { Actor, Booking, Db, Deliverable, Expense, ProjectStatus } from "./types";

// v3: seven deliverable stages and attributed activity. A new key stops browsers from showing the old seed.
const STORAGE_KEY = "frameworks-studio-v3";
// The demo persona lives apart from studio data, so resetting the demo keeps who you are viewing as.
const VIEWER_KEY = "frameworks-studio-viewer";

const TOAST: Record<Action["type"], string> = {
  createProject: "Project created.",
  setProjectStatus: "Project status updated.",
  addDeliverable: "Deliverable added.",
  updateDeliverable: "Deliverable updated.",
  deliverableStep: "Deliverable updated.",
  assignMember: "Team member assigned.",
  unassignMember: "Team member removed from the project.",
  addBooking: "Booking added to the schedule.",
  removeBooking: "Booking removed from the schedule.",
  addExpense: "Expense recorded.",
  removeExpense: "Expense removed.",
  toggleMaintenance: "Equipment status updated.",
  replace: "Demo data reset.",
};

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

const noop = () => () => {};

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function load(): Db {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Db;
  } catch {
    // Storage can be blocked or hold old data. The demo falls back to the seed.
  }
  return seedDb();
}

function loadViewer(): Actor {
  try {
    const saved = localStorage.getItem(VIEWER_KEY);
    const match = PERSONAS.find((p) => p.memberId === saved);
    if (match) return match;
  } catch {
    // Blocked storage: start as the owner.
  }
  return PERSONAS[0];
}

interface Store {
  db: Db;
  /** The "Viewing as" persona. Every change is recorded against it. */
  viewer: Actor;
  setViewer(viewer: Actor): void;
  createProject(project: Omit<NewProject, "id">): string;
  setProjectStatus(projectId: string, status: ProjectStatus): void;
  addDeliverable(d: Omit<Deliverable, "id" | "status" | "approval" | "revisions">): void;
  updateDeliverable(id: string, patch: Partial<Pick<Deliverable, "ownerId" | "dueDate" | "status">>): void;
  deliverableStep(id: string, step: DeliverableStep): void;
  assignMember(projectId: string, memberId: string, role: string): void;
  unassignMember(projectId: string, memberId: string): void;
  /** `reason` is required by the form when the booking clashes; it is kept in the activity log. */
  addBooking(booking: Omit<Booking, "id">, reason?: string): void;
  removeBooking(id: string): void;
  addExpense(expense: Omit<Expense, "id">): void;
  removeExpense(id: string): void;
  toggleMaintenance(equipmentId: string): void;
  resetDemo(): void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // On the server and during hydration `ready` is false and nothing reads `db`, so loading
  // saved data in the initializer cannot cause a hydration mismatch.
  const [db, dispatch] = useReducer(reducer, undefined, () => (typeof window === "undefined" ? seedDb() : load()));
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [viewer, setViewerState] = useState<Actor>(() => (typeof window === "undefined" ? PERSONAS[0] : loadViewer()));
  const setViewer = (next: Actor) => {
    setViewerState(next);
    try {
      localStorage.setItem(VIEWER_KEY, next.memberId);
    } catch {
      // The choice still holds for this tab.
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Private windows can refuse storage. Changes still hold for this tab.
    }
  }, [db]);

  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  const notify = (text: string) => setToast({ id: Date.now(), text });

  const send = (action: DistributiveOmit<Action, "at" | "by">) => {
    dispatch({ ...action, at: new Date().toISOString(), by: viewer } as Action);
    notify(TOAST[action.type]);
  };

  const store: Store = {
    db,
    viewer,
    setViewer,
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
    addBooking: (booking, reason) => send({ type: "addBooking", booking: { ...booking, id: newId("b") }, reason }),
    removeBooking: (id) => send({ type: "removeBooking", id }),
    addExpense: (expense) => send({ type: "addExpense", expense: { ...expense, id: newId("x") } }),
    removeExpense: (id) => send({ type: "removeExpense", id }),
    toggleMaintenance: (equipmentId) => {
      dispatch({ type: "toggleMaintenance", equipmentId });
      notify(TOAST.toggleMaintenance);
    },
    resetDemo: () => {
      dispatch({ type: "replace", db: seedDb() });
      notify(TOAST.replace);
    },
  };

  return (
    <StoreContext.Provider value={store}>
      {ready ? (
        children
      ) : (
        <p className="flex items-center gap-3 p-8 text-base-content/60">
          <span className="loading loading-spinner loading-sm" aria-hidden="true" /> Loading studio data…
        </p>
      )}
      {/* daisyUI toast + alert. The region stays mounted so screen readers hear each update. */}
      <div className="toast toast-end toast-bottom z-50" role="status" aria-live="polite">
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
