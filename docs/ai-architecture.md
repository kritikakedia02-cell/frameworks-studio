# AI architecture

## How a request runs

1. **Plan.** A planner turns the request into tool calls (`Call` in `src/lib/ai/planner.ts`). Either the built-in demo planner or an open-weight model does this.
2. **Check.** Model output goes through `parseCalls`. An unknown tool or an id that is not in this organisation rejects the whole plan, and the demo planner takes over.
3. **Work.** The orchestrator (`engine.ts`) passes each call to the specialists: Production, People, Equipment, Finance and Workflow. They read the records and return an answer, the steps they took, and proposals.
4. **Approve.** A person approves or declines. The proposal is checked again against the current records, then runs through the same reducer as the rest of the app.

The model only chooses tools. Figures and dates in answers come from `src/lib/calc.ts` and the records, so a model cannot invent them.

| File | What it holds |
|---|---|
| `planner.ts` | Demo planner, date and amount parsing, checks on model output |
| `engine.ts` | Orchestrator and specialists |
| `actions.ts` | Conflict planning, date search, client drafts, the check before approval |
| `briefing.ts` | The exceptions on the Command screen |
| `graph.ts` | Organisation map: facts, inferred connections, missing information |
| `learning.ts` | Lessons from history and the rules they become |
| `state.ts`, `store.tsx` | Memory, proposals, rules and the log |
| `model.ts`, `app/api/plan` | The model adapter (server only) |

## Connecting a model

Copy `.env.example` to `.env.local` and set `AI_BASE_URL` and `AI_MODEL`. Any server with the OpenAI-compatible chat API works, including Ollama and vLLM, so Qwen, Llama and Mistral are swapped by changing one value. The model receives names, ids, dates and the request itself. It is not sent budgets, expenses, phone numbers, emails or saved notes.

`/api/plan` has no sign-in, because the app has none. Add sign-in before connecting a paid model to a public deployment.

## Limits of this version

- **No server database.** Records, memory and the log are in the browser's `localStorage`. They are not shared between people or devices.
- **Roles and organisations are separated in the app, not secured.** Someone with browser developer tools can read or change their own stored data. Real isolation needs sign-in and a server.
- **Nothing is sent.** An approved client message opens in the person's mail app.
- **Lessons use simple counting, not machine learning.** Each one states how many records support it.

## When to add the larger pieces

| Piece | Add it when | Replaces |
|---|---|---|
| PostgreSQL with row-level security | More than one person uses the app. Do this first, with sign-in | `localStorage`, `lib/roles.ts` as the only guard |
| pgvector | There are too many notes to list per workspace, or documents to search | The per-workspace memory list |
| LangGraph | Runs need to wait for hours, resume after a failure, or loop on model output | The plain function in `engine.ts` |
| Apache AGE | Questions need many hops over a large map. It runs inside PostgreSQL | `buildGraph` |
| Neo4j | AGE is not enough. It is a second database to run and keep in step | Apache AGE |

The planner, the tools and the approval step stay the same in every case.
