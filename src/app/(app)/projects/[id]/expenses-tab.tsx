"use client";

import { useState } from "react";
import { expenseBreakdown, projectFinancials } from "@/lib/calc";
import { formatDate, formatMoney, formatPercent, rupeesToPaise, TODAY } from "@/lib/format";
import { can } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory, type Project } from "@/lib/types";
import { ConfirmButton, ProgressBar } from "@/components/ui";

export function ExpensesTab({ project, expenses }: { project: Project; expenses: Expense[] }) {
  const { db, viewer, addExpense, removeExpense } = useStore();
  const showProfit = can(viewer.role, "seeProfit");
  const [date, setDate] = useState(TODAY);
  const [category, setCategory] = useState<ExpenseCategory>(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const f = projectFinancials(project, db.expenses);
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const breakdown = expenseBreakdown(expenses);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const rupees = Number(amount);
    if (!description.trim()) return setError("Enter what the expense was for.");
    if (!(rupees > 0)) return setError("Enter an amount above zero.");
    if (!date) return setError("Enter the date.");
    addExpense({ projectId: project.id, date, category, description: description.trim(), paidTo: paidTo.trim(), amount: rupeesToPaise(rupees) });
    setDescription("");
    setPaidTo("");
    setAmount("");
    setError("");
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="card overflow-hidden border border-base-300 bg-base-200">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
          <h2 className="text-[15px] font-semibold">Expenses</h2>
          <span className="text-base-content/60 text-xs tabular-nums">{expenses.length} entries · {formatMoney(f.actual)}</span>
        </div>
        <form className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3 border-b border-base-300 bg-base-300/60 p-4" onSubmit={submit} noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-base-content/60">Date</span>
            <input className="input input-sm w-full" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-base-content/60">Category</span>
            <select className="select select-sm w-full" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-base-content/60">Description</span>
            <input className="input input-sm w-full" value={description} placeholder="e.g. Camera crew, 2 days" onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-base-content/60">Paid to</span>
            <input className="input input-sm w-full" value={paidTo} placeholder="Vendor or person" onChange={(e) => setPaidTo(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-base-content/60">Amount (₹)</span>
            <input className="input input-sm w-full" type="number" min={0} step={500} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <div><button type="submit" className="btn btn-primary btn-sm">Record expense</button></div>
          {error && <span className="text-xs text-error col-span-full" role="alert">{error}</span>}
        </form>
        {sorted.length === 0 ? (
          <p className="p-4 text-base-content/60">No expenses recorded. Add the first one above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead className="bg-base-300 text-base-content/60">
                <tr><th>Date</th><th>Category</th><th>Description</th><th className="text-right">Amount</th><th /></tr>
              </thead>
              <tbody>
                {sorted.map((x) => (
                  <tr key={x.id}>
                    <td className="tabular-nums">{formatDate(x.date)}</td>
                    <td>{x.category}</td>
                    <td>{x.description}{x.paidTo && <div className="text-xs text-base-content/60">{x.paidTo}</div>}</td>
                    <td className="text-right tabular-nums">{formatMoney(x.amount)}</td>
                    <td className="text-right">{can(viewer.role, "removeExpense") && <ConfirmButton label="Remove" confirmLabel="Remove expense" onConfirm={() => removeExpense(x.id)} />}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={3}>Total</td><td className="text-right tabular-nums">{formatMoney(f.actual)}</td><td /></tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="text-[15px] font-semibold">{showProfit ? "Budget and profit" : "Budget"}</h2></div>
          <div className="p-4">
            <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-[max-content_1fr] [&>dt]:text-base-content/60 tabular-nums">
              <dt>Contracted revenue</dt><dd>{formatMoney(f.contract)}</dd>
              <dt>Estimated budget</dt><dd>{formatMoney(f.estimated)}</dd>
              <dt>Current expenses</dt><dd>{formatMoney(f.actual)}</dd>
              <dt>{f.remainingBudget >= 0 ? "Budget left" : "Over budget"}</dt>
              <dd className={f.remainingBudget < 0 ? "negative" : ""}>{formatMoney(Math.abs(f.remainingBudget))}</dd>
              <dt>Forecast expenses</dt><dd>{formatMoney(f.forecastExpenses)}</dd>
              {showProfit && (
                <>
                  <dt>Current profit before overheads</dt>
                  <dd className={f.profit < 0 ? "negative" : "positive"}><strong>{formatMoney(f.profit)} ({formatPercent(f.margin)})</strong></dd>
                  <dt>{project.status === "Delivered" ? "Final project profit" : "Forecast project profit"}</dt>
                  <dd>{formatMoney(f.forecastProfit)} ({formatPercent(f.forecastMargin)})</dd>
                </>
              )}
            </dl>
            <div className="mt-3.5">
              <ProgressBar ratio={f.budgetUsed} tone={f.budgetUsed > 1 ? "over" : undefined} label={`${formatPercent(f.budgetUsed)} utilized`} />
            </div>
          </div>
        </section>
        <section className="card overflow-hidden border border-base-300 bg-base-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 px-4 py-3"><h2 className="text-[15px] font-semibold">By category</h2></div>
          {breakdown.length === 0 ? (
            <p className="p-4 text-base-content/60">No spend yet.</p>
          ) : (
            <div className="p-4">
              <table className="table table-sm">
                <tbody>
                  {breakdown.map((row) => (
                    <tr key={row.category}>
                      <td>{row.category}<div className="text-xs text-base-content/60 tabular-nums">{formatMoney(row.amount)}</div></td>
                      <td className="w-[45%]"><ProgressBar ratio={row.share} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
