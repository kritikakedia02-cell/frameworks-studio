# FrameWorks Studio: operations prototype

A clickable prototype of an operations platform for small video production houses. It covers projects, deliverables, team and equipment, the shoot schedule, and project profitability. Agents answer questions, find problems and propose changes, and a person approves every change. Data lives in the browser (`localStorage`), and **Reset demo data** in the account menu restores the seed. It runs without an AI model or any keys; see [docs/ai-architecture.md](docs/ai-architecture.md) to connect one.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # journey and financial-consistency tests
npm run build
```

Routes: `/` is the public landing page, `/signin` the demo sign-in (no accounts: it opens the demo workspace), and `/studio` the Command screen. `/map` shows how records connect, `/workflows` what the studio has learned, and `/activity` everything the agents did. The earlier Studio Overview is at `/overview`. The other screens keep their paths: `/projects`, `/deliverables`, `/schedule`, `/resources`, `/financials`. `/contact`, `/privacy` and `/terms` are placeholders.

Pricing on the landing page is indicative prototype pricing; nothing is billed. Showcase images in `public/showcase/` are screenshots of this app with its demo data. The hero photo is by Jakob Owens on Unsplash (Unsplash License).

The demo date is pinned to **11 Dec 2026** (`src/lib/format.ts`, `TODAY`). Seeded deadlines and "overdue" flags stay coherent whenever you show it.

## Demo script

### Part 0: the agents

1. **Command.** The clash on 15 Dec is first, with a fix ready. Choose **Approve** and it is gone from the list and the schedule.
2. **Hand over work.** Type `Book a shoot for Lumen on 8 Jan with Kabir and the FX3`. Open **How this was worked out** to see each agent's check, then approve.
3. **Map.** Choose a project to see what it touches. Confirm a dashed connection under **to verify**.
4. **Workspace agent.** Open a project, then its **Agent** tab. Give it something to remember.
5. **Workflows.** Approve the 6% budget buffer. New project now suggests it.
6. **Roles.** Switch to Crew in the account menu. Money disappears and approvals are refused.

After step 1, Part 2 step 4 below still shows a warning for 15 Dec, because of the Brew & Co. shoot.

### Part 1: Urban Plant, the primary project (pre-loaded)

Monthly Video Production (FW-106): ₹2,00,000 contract, five promotional videos, ₹1,20,000 actual expenses, ₹80,000 current profit before overheads, 40% margin.

1. **Overview** (Records → Studio overview). Urban Plant appears in Needs attention (92% of budget used, client changes on one video) and in Upcoming deliverables.
2. **Project workspace.** Projects → Monthly Video Production. Deliverables show one delivered, one in client review, one with client changes. Team, Schedule, Expenses and Activity tabs hold its history.
3. **Financials.** Its row reads ₹2,00,000 contracted, ₹1,20,000 actual, ₹80,000 (40%) current profit and ₹70,000 (35%) forecast profit. Revenue is not recognized yet, because the project is not delivered.
4. **Overrun.** The banner names Wedding Season Ads as over budget by ₹15,000. Choose **Over-budget projects** in the scope menu. Location is 30% of its spend, against about 18% on other projects.

### Part 2: the full flow on a new project

1. **Create project.** Projects → New project → **Fill example: Urban Plant January order** → Create project.
2. **Define deliverables.** The five videos come from the form. Add more from the Deliverables tab.
3. **Assign resources.** Team & resources tab → assign Kabir Singh, Neha Iyer, Sana Qureshi and Vikram Joshi.
4. **Schedule production.** Schedule tab → book a shoot on **15 Dec** with Kabir and the Sony FX6. A double-booking warning appears, because both are on the Brew & Co. shoot. Move it to **7 Jan** and the warning clears. The booking appears on the Schedule screen.
5. **Update deliverable progress.** Deliverables tab → Send for review → Approve, or Request changes, which counts a revision. Progress updates on the workspace, the Projects list and the Overview.
6. **Record expenses.** Expenses tab. These five lines total ₹1,20,000:
   Crew & freelancers ₹45,000 · Equipment rental ₹30,000 · Location ₹15,000 · Post-production ₹20,000 · Travel & food ₹10,000.
7. **View profitability.** Financials → ₹80,000 (40%) current profit, ₹70,000 (35%) forecast profit.

## How the numbers work (`src/lib/calc.ts`)

Money is integer paise, formatted only for display. Revenue is recognized when a project is delivered. The prototype has no invoices, so delivery is the only signal.

| Term | Formula |
|---|---|
| Contracted revenue | Signed contract value |
| Recognized revenue | Contract value of delivered projects. ₹0 while open |
| Actual expenses | Every expense recorded so far |
| Forecast expenses | Delivered: actual. Open: estimated budget, or actual if higher |
| Current profit before overheads | Contracted revenue − actual expenses |
| Forecast project profit | Contracted revenue − forecast expenses |
| Project margin | Profit ÷ contracted revenue. Totals divide summed profit by summed revenue, so they are weighted by contract value |
| Budget utilization | Actual expenses ÷ estimated budget. Above 100% is over budget |

Studio totals are the sum of the project figures, so they always match the project rows. Tests check this for every money figure.

Other rules:

- **Deliverable progress** weights each status: Not started 0, In progress 0.4, Client review 0.75, Delivered 1.
- A **conflict** is the same person or kit in two bookings on an overlapping day.
- **Needs attention** flags a project past its deadline, over budget, with an overdue deliverable, or with an upcoming conflict. It also flags 90% or more of the budget used, a deadline within 7 days with work open, and client-requested changes.

## Working on this project

`main` always holds the latest reviewed version. Make changes on a branch and merge them through a pull request:

```bash
git clone https://github.com/kritikakedia02-cell/frameworks-studio.git
cd frameworks-studio
npm install
npm run dev                         # http://localhost:3000

git checkout -b your-change         # one branch per change
# ...edit, then check before you push:
npm run lint && npx tsc --noEmit && npm test && npm run build
git push -u origin your-change      # then open a pull request on GitHub
```

Every pull request runs the same checks on GitHub (`.github/workflows/ci.yml`). Merge when they pass and the change has been reviewed. Keep `main` up to date with `git pull` before you start a new branch.

Rules that keep the numbers right: money is integer paise, business logic lives in `src/lib/`, and every calculation change needs a test in `tests/`.
