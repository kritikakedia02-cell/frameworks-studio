"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatMoney, formatPercent, rupeesToPaise, TODAY } from "@/lib/format";
import { RULE, ruleValue } from "@/lib/ai/learning";
import { useAi } from "@/lib/ai/store";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/ui";

const PROJECT_TYPES = ["Brand campaign", "Social content", "Product film", "Corporate film", "Event coverage", "Music video", "Documentary"];

interface DeliverableDraft {
  key: number;
  name: string;
  dueDate: string;
  ownerId: string;
}

interface Draft {
  clientName: string;
  contactName: string;
  email: string;
  phone: string;
  name: string;
  type: string;
  startDate: string;
  deadline: string;
  scope: string;
  contractValue: string;
  estimatedBudget: string;
  deliverables: DeliverableDraft[];
}

const EMPTY: Draft = {
  clientName: "",
  contactName: "",
  email: "",
  phone: "",
  name: "",
  type: PROJECT_TYPES[0],
  startDate: TODAY,
  deadline: "",
  scope: "",
  contractValue: "",
  estimatedBudget: "",
  deliverables: [{ key: 1, name: "", dueDate: "", ownerId: "" }],
};

/**
 * A follow-on order from Urban Plant, the primary demo client. It is a new project on purpose:
 * the December project is already in the seed data, and filling it again would duplicate it.
 */
const URBAN_PLANT_JANUARY: Draft = {
  clientName: "Urban Plant",
  contactName: "Ananya Desai",
  email: "ananya@urbanplant.in",
  phone: "+91 98100 22334",
  name: "January Video Production",
  type: "Social content",
  startDate: "2027-01-04",
  deadline: "2027-01-20",
  scope: "Five 30-second promotional videos for Urban Plant's January social calendar, following the December series.",
  contractValue: "200000",
  estimatedBudget: "130000",
  deliverables: [
    { key: 1, name: "Promo video 1: Indoor plants for low light", dueDate: "2027-01-12", ownerId: "m-neha" },
    { key: 2, name: "Promo video 2: Repotting basics", dueDate: "2027-01-14", ownerId: "m-neha" },
    { key: 3, name: "Promo video 3: Herb garden kit", dueDate: "2027-01-16", ownerId: "m-sana" },
    { key: 4, name: "Promo video 4: Pet-safe plants", dueDate: "2027-01-18", ownerId: "m-sana" },
    { key: 5, name: "Promo video 5: Customer stories", dueDate: "2027-01-20", ownerId: "m-neha" },
  ],
};

type Errors = Partial<Record<string, string>>;

function validate(d: Draft): Errors {
  const errors: Errors = {};
  if (!d.clientName.trim()) errors.clientName = "Enter the client name.";
  if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) errors.email = "Enter a valid email address.";
  if (!d.name.trim()) errors.name = "Enter the project name.";
  if (!d.startDate) errors.startDate = "Enter the start date.";
  if (!d.deadline) errors.deadline = "Enter the deadline.";
  else if (d.startDate && d.deadline < d.startDate) errors.deadline = "The deadline must be on or after the start date.";
  const contract = Number(d.contractValue);
  const budget = Number(d.estimatedBudget);
  if (!d.contractValue || !(contract > 0)) errors.contractValue = "Enter a contract value above zero.";
  if (!d.estimatedBudget || !(budget > 0)) errors.estimatedBudget = "Enter an estimated budget above zero.";
  if (d.deliverables.length === 0) errors.deliverables = "Add at least one deliverable.";
  d.deliverables.forEach((row) => {
    if (!row.name.trim()) errors[`d-name-${row.key}`] = "Enter a name.";
    if (!row.dueDate) errors[`d-due-${row.key}`] = "Enter a due date.";
    else if (d.deadline && row.dueDate > d.deadline) errors[`d-due-${row.key}`] = "Must be on or before the project deadline.";
  });
  return errors;
}

export default function NewProjectPage() {
  const { db, createProject } = useStore();
  const { ai } = useAi();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  /** The budget after the studio's buffer was applied, so it is not offered twice. */
  const [buffered, setBuffered] = useState<number | null>(null);
  const buffer = ruleValue(ai, RULE.budgetBuffer);
  const withBuffer = Math.round((Number(draft.estimatedBudget) * (100 + (buffer ?? 0))) / 100);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (submitted) setErrors(validate(next));
  }

  function setRow(key: number, patch: Partial<DeliverableDraft>) {
    set("deliverables", draft.deliverables.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow() {
    const key = Math.max(0, ...draft.deliverables.map((r) => r.key)) + 1;
    set("deliverables", [...draft.deliverables, { key, name: "", dueDate: draft.deadline, ownerId: "" }]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const id = createProject({
      name: draft.name.trim(),
      type: draft.type,
      client: { name: draft.clientName.trim(), contactName: draft.contactName.trim(), email: draft.email.trim(), phone: draft.phone.trim() },
      scope: draft.scope.trim(),
      contractValue: rupeesToPaise(Number(draft.contractValue)),
      estimatedBudget: rupeesToPaise(Number(draft.estimatedBudget)),
      startDate: draft.startDate,
      deadline: draft.deadline,
      deliverables: draft.deliverables.map((r) => ({
        id: `d-${crypto.randomUUID().slice(0, 8)}`,
        name: r.name.trim(),
        dueDate: r.dueDate,
        ownerId: r.ownerId || null,
      })),
    });
    router.push(`/projects/${id}?created=1`);
  }

  const contract = Number(draft.contractValue) || 0;
  const budget = Number(draft.estimatedBudget) || 0;
  const plannedProfit = contract - budget;
  const errorCount = Object.keys(errors).length;

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5">
      <PageHeader
        breadcrumb={<><Link href="/projects" className="link-hover">Projects</Link> / New project</>}
        eyebrow="New production"
        title="New project"
        subtitle="Set up the client, the scope, the money and the deliverables."
        actions={
          <button type="button" className="btn btn-neutral border-base-300" onClick={() => { setDraft(URBAN_PLANT_JANUARY); setErrors({}); setSubmitted(false); }}>
            Fill example: Urban Plant January order
          </button>
        }
      />

      <form className="flex max-w-[920px] flex-col gap-4" onSubmit={submit} noValidate>
        {errorCount > 0 && (
          <div className="alert alert-error alert-soft border border-error/40" role="alert">
            Fix {errorCount} {errorCount === 1 ? "field" : "fields"} before you create the project.
          </div>
        )}

        <div className="card overflow-hidden border border-base-300 bg-base-200">
          <section className="grid gap-3 p-5 xl:grid-cols-[220px_1fr] xl:gap-6 [&+&]:border-t [&+&]:border-base-300">
            <div>
              <h2 className="text-[15px] font-semibold">Client</h2>
              <p className="text-base-content/60 text-xs">Who the work is for and who approves it.</p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Client name" error={errors.clientName}>
                <input className="input input-sm w-full" value={draft.clientName} onChange={(e) => set("clientName", e.target.value)} />
              </Field>
              <Field label="Contact person">
                <input className="input input-sm w-full" value={draft.contactName} onChange={(e) => set("contactName", e.target.value)} />
              </Field>
              <Field label="Email" error={errors.email}>
                <input className="input input-sm w-full" type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
              <Field label="Phone">
                <input className="input input-sm w-full" type="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="grid gap-3 p-5 xl:grid-cols-[220px_1fr] xl:gap-6 [&+&]:border-t [&+&]:border-base-300">
            <div>
              <h2 className="text-[15px] font-semibold">Project</h2>
              <p className="text-base-content/60 text-xs">What you will make and by when.</p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Project name" error={errors.name}>
                <input className="input input-sm w-full" value={draft.name} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field label="Project type">
                <select className="select select-sm w-full" value={draft.type} onChange={(e) => set("type", e.target.value)}>
                  {PROJECT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Start date" error={errors.startDate}>
                <input className="input input-sm w-full" type="date" value={draft.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </Field>
              <Field label="Final deadline" error={errors.deadline}>
                <input className="input input-sm w-full" type="date" value={draft.deadline} onChange={(e) => set("deadline", e.target.value)} />
              </Field>
              <Field label="Scope of work" wide>
                <textarea className="textarea textarea-sm w-full" rows={3} value={draft.scope} onChange={(e) => set("scope", e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="grid gap-3 p-5 xl:grid-cols-[220px_1fr] xl:gap-6 [&+&]:border-t [&+&]:border-base-300">
            <div>
              <h2 className="text-[15px] font-semibold">Budget</h2>
              <p className="text-base-content/60 text-xs">Amounts in rupees, without GST.</p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Contract value (₹)" error={errors.contractValue}>
                <input className="input input-sm w-full" type="number" min={0} step={1000} inputMode="numeric" value={draft.contractValue} onChange={(e) => set("contractValue", e.target.value)} />
              </Field>
              <Field label="Estimated budget (₹)" error={errors.estimatedBudget}>
                <input className="input input-sm w-full" type="number" min={0} step={1000} inputMode="numeric" value={draft.estimatedBudget} onChange={(e) => set("estimatedBudget", e.target.value)} />
              </Field>
              <p className="col-span-full text-base-content/60 text-xs">
                {contract > 0 && budget > 0 ? (
                  <>
                    Forecast project profit:{" "}
                    <strong className={plannedProfit < 0 ? "negative" : "positive"}>{formatMoney(plannedProfit * 100)}</strong> (
                    {formatPercent(plannedProfit / contract)} margin, if spend stays within the estimate)
                  </>
                ) : (
                  "Enter both amounts to see the planned profit."
                )}
              </p>
              {buffer !== undefined && budget > 0 && budget !== buffered && (
                <p className="col-span-full flex flex-wrap items-center gap-3 text-xs text-base-content/60">
                  Your studio rule adds {buffer}% to new budgets, because finished projects ran over.
                  <button type="button" className="btn btn-neutral btn-xs" onClick={() => { set("estimatedBudget", String(withBuffer)); setBuffered(withBuffer); }}>
                    Use {formatMoney(withBuffer * 100)}
                  </button>
                </p>
              )}
            </div>
          </section>

          <section className="grid gap-3 p-5 xl:grid-cols-[220px_1fr] xl:gap-6 [&+&]:border-t [&+&]:border-base-300">
            <div>
              <h2 className="text-[15px] font-semibold">Deliverables</h2>
              <p className="text-base-content/60 text-xs">Each video or asset the client receives. You can add more later.</p>
            </div>
            <div className="flex flex-col gap-2">
              {errors.deliverables && <span className="text-xs text-error">{errors.deliverables}</span>}
              {draft.deliverables.map((row, i) => (
                <div className="grid grid-cols-2 items-start gap-2 lg:grid-cols-[1fr_160px_180px_auto]" key={row.key}>
                  <Field label={i === 0 ? "Deliverable" : ""} error={errors[`d-name-${row.key}`]}>
                    <input className="input input-sm w-full" aria-label={`Deliverable ${i + 1} name`} placeholder="e.g. Promo video 1" value={row.name} onChange={(e) => setRow(row.key, { name: e.target.value })} />
                  </Field>
                  <Field label={i === 0 ? "Due date" : ""} error={errors[`d-due-${row.key}`]}>
                    <input className="input input-sm w-full" aria-label={`Deliverable ${i + 1} due date`} type="date" value={row.dueDate} onChange={(e) => setRow(row.key, { dueDate: e.target.value })} />
                  </Field>
                  <Field label={i === 0 ? "Owner" : ""}>
                    <select className="select select-sm w-full" aria-label={`Deliverable ${i + 1} owner`} value={row.ownerId} onChange={(e) => setRow(row.key, { ownerId: e.target.value })}>
                      <option value="">Unassigned</option>
                      {db.members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                      ))}
                    </select>
                  </Field>
                  <button
                    type="button"
                    className={`btn btn-ghost btn-sm ${i === 0 ? "lg:mt-6" : ""}`}
                    aria-label={`Remove deliverable ${i + 1}`}
                    onClick={() => set("deliverables", draft.deliverables.filter((r) => r.key !== row.key))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div>
                <button type="button" className="btn btn-neutral btn-sm border-base-300" onClick={addRow}>Add deliverable</button>
              </div>
            </div>
          </section>
        </div>

        <div className="flex justify-end gap-2">
          <Link href="/projects" className="btn btn-neutral btn-sm">Cancel</Link>
          <button type="submit" className="btn btn-primary btn-sm">Create project</button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, error, wide, children }: { label: string; error?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1.5 ${wide ? "wide" : ""}`}>
      {label && <span className="text-xs font-medium text-base-content/60">{label}</span>}
      {children}
      {error && <span className="text-xs text-error">{error}</span>}
    </label>
  );
}
