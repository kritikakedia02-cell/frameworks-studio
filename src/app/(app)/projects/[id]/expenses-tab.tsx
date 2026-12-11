"use client";

import { useState } from "react";
import { expenseBreakdown, projectFinancials } from "@/lib/calc";
import { formatDate, formatMoney, formatPercent, rupeesToPaise, TODAY } from "@/lib/format";
import { useStore } from "@/lib/store";
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory, type Project } from "@/lib/types";
import { ConfirmButton, ProgressBar } from "@/components/ui";

export function ExpensesTab({ project, expenses }: { project: Project; expenses: Expense[] }) {
  const { db, addExpense, removeExpense } = useStore();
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
    <div className="grid-3">
      <section className="card">
        <div className="card-header">
          <h2>Expenses</h2>
          <span className="muted small num">{expenses.length} entries · {formatMoney(f.actual)}</span>
        </div>
        <form className="inline-form" onSubmit={submit} noValidate>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Description</span>
            <input value={description} placeholder="e.g. Camera crew, 2 days" onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="field">
            <span>Paid to</span>
            <input value={paidTo} placeholder="Vendor or person" onChange={(e) => setPaidTo(e.target.value)} />
          </label>
          <label className="field">
            <span>Amount (₹)</span>
            <input type="number" min={0} step={500} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <div><button type="submit" className="primary">Record expense</button></div>
          {error && <span className="field-error wide" role="alert">{error}</span>}
        </form>
        {sorted.length === 0 ? (
          <p className="empty">No expenses recorded. Add the first one above.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Date</th><th>Category</th><th>Description</th><th className="right">Amount</th><th /></tr>
              </thead>
              <tbody>
                {sorted.map((x) => (
                  <tr key={x.id}>
                    <td className="num">{formatDate(x.date)}</td>
                    <td>{x.category}</td>
                    <td>{x.description}{x.paidTo && <div className="cell-sub">{x.paidTo}</div>}</td>
                    <td className="right num">{formatMoney(x.amount)}</td>
                    <td className="right"><ConfirmButton label="Remove" confirmLabel="Remove expense" onConfirm={() => removeExpense(x.id)} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={3}>Total</td><td className="right num">{formatMoney(f.actual)}</td><td /></tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem", minWidth: 0 }}>
        <section className="card">
          <div className="card-header"><h2>Budget and profit</h2></div>
          <div className="card-body">
            <dl className="details num">
              <dt>Contracted revenue</dt><dd>{formatMoney(f.contract)}</dd>
              <dt>Estimated budget</dt><dd>{formatMoney(f.estimated)}</dd>
              <dt>Current expenses</dt><dd>{formatMoney(f.actual)}</dd>
              <dt>{f.remainingBudget >= 0 ? "Budget left" : "Over budget"}</dt>
              <dd className={f.remainingBudget < 0 ? "negative" : ""}>{formatMoney(Math.abs(f.remainingBudget))}</dd>
              <dt>Forecast expenses</dt><dd>{formatMoney(f.forecastExpenses)}</dd>
              <dt>Current profit before overheads</dt>
              <dd className={f.profit < 0 ? "negative" : "positive"}><strong>{formatMoney(f.profit)} ({formatPercent(f.margin)})</strong></dd>
              <dt>{project.status === "Delivered" ? "Final project profit" : "Forecast project profit"}</dt>
              <dd>{formatMoney(f.forecastProfit)} ({formatPercent(f.forecastMargin)})</dd>
            </dl>
            <div style={{ marginTop: "0.9rem" }}>
              <ProgressBar ratio={f.budgetUsed} tone={f.budgetUsed > 1 ? "over" : undefined} label={`${formatPercent(f.budgetUsed)} utilized`} />
            </div>
          </div>
        </section>
        <section className="card">
          <div className="card-header"><h2>By category</h2></div>
          {breakdown.length === 0 ? (
            <p className="empty">No spend yet.</p>
          ) : (
            <div className="card-body">
              <table>
                <tbody>
                  {breakdown.map((row) => (
                    <tr key={row.category}>
                      <td>{row.category}<div className="cell-sub num">{formatMoney(row.amount)}</div></td>
                      <td style={{ width: "45%" }}><ProgressBar ratio={row.share} /></td>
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
