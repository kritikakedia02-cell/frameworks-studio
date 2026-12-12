import { addDays, parseDay, TODAY } from "../format";
import { vendorId } from "./graph";
import { BOOKING_KINDS, EXPENSE_CATEGORIES, PROJECT_STATUSES, type BookingKind, type Db, type Deliverable, type Equipment, type ExpenseCategory, type IsoDate, type Member, type Paise, type Project, type ProjectStatus } from "../types";

/*
 * Turns a request into tool calls. Two planners produce the same `Call` type:
 *  - planCommand() below, a rule-based planner that needs no model or keys (demo mode);
 *  - an open-weight model behind /api/plan, whose output must pass parseCalls() first.
 * Planners only choose tools. Figures and dates in answers always come from the studio records.
 */

export type Call =
  | { tool: "attention" }
  | { tool: "status"; projectId: string }
  | { tool: "availability"; from: IsoDate; to: IsoDate; memberId?: string; role?: string }
  | { tool: "equipment"; from: IsoDate; to: IsoDate; equipmentId?: string; category?: string }
  | { tool: "finance"; projectId?: string }
  | { tool: "payments"; projectId?: string; vendor?: string }
  | { tool: "deliverables"; projectId?: string; filter: "open" | "overdue" | "review" | "week" }
  | { tool: "schedule"; from: IsoDate; to: IsoDate; projectId?: string }
  | { tool: "connections"; id: string }
  | { tool: "gaps"; projectId?: string }
  | { tool: "improve" }
  | { tool: "recall"; projectId?: string }
  | { tool: "weekly_review" }
  | { tool: "resolve_conflicts" }
  | { tool: "assign"; memberId: string; projectId: string }
  | { tool: "set_owner"; memberId: string; deliverableId: string }
  | { tool: "book"; projectId: string; kind: BookingKind; start: IsoDate; end: IsoDate; memberIds: string[]; equipmentIds: string[] }
  | { tool: "move_booking"; bookingId: string; start: IsoDate }
  | { tool: "deliverable_step"; deliverableId: string; step: "send" | "changes" | "approve" }
  | { tool: "set_status"; projectId: string; status: ProjectStatus }
  | { tool: "record_expense"; projectId: string; amount: Paise; category: ExpenseCategory; paidTo: string; date: IsoDate; note: string }
  | { tool: "draft_update"; projectId: string }
  | { tool: "remember"; projectId?: string; text: string }
  | { tool: "open"; href: string; label: string }
  | { tool: "clarify"; question: string; options: string[] };

export interface PlanContext {
  /** The workspace the person is in, if any. */
  scope: string | null;
  /** The project of the previous request, for "it" and "that project". */
  last: string | null;
}

/* ---------- Finding names in text ---------- */

const GENERIC = new Set(
  "video videos film films production project series campaign launch ads studio studios kit kits camera set pro day annual and the for with promo product sony dji school client work shoot edit".split(" "),
);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

/** The items a text names. A full name beats part of one; equal matches are all returned, so the caller can ask. */
function named<T>(text: string, items: T[], namesOf: (item: T) => string[]): T[] {
  const haystack = ` ${words(text).join(" ")} `;
  const scored = items.map((item) => {
    let score = 0;
    for (const name of namesOf(item)) {
      const parts = words(name);
      if (parts.length === 0) continue;
      if (haystack.includes(` ${parts.join(" ")} `)) score = Math.max(score, 100 + parts.length);
      else score = Math.max(score, parts.filter((w) => w.length > 2 && !GENERIC.has(w) && haystack.includes(` ${w} `)).length);
    }
    return { item, score };
  });
  const best = Math.max(0, ...scored.map((s) => s.score));
  return best === 0 ? [] : scored.filter((s) => s.score === best).map((s) => s.item);
}

const projectNames = (p: Project) => [p.name, p.client.name, p.code];

function deliverableNames(d: Deliverable): string[] {
  const plain = d.name.replace(/\(.*?\)/g, "").trim();
  const [head, tail] = plain.split(":");
  const short = words(head).slice(-2).join(" ");
  return [d.name, plain, head, ...(tail ? [tail] : []), ...(/\d/.test(short) ? [short] : [])];
}

/** Each person named on their own, so "Kabir and Neha" finds both. */
function everyMember(text: string, db: Db): Member[] {
  const haystack = ` ${words(text).join(" ")} `;
  const full = db.members.filter((m) => haystack.includes(` ${words(m.name).join(" ")} `));
  const first = db.members.filter((m) => !full.includes(m) && haystack.includes(` ${words(m.name)[0]} `) && !full.some((f) => words(f.name)[0] === words(m.name)[0]));
  return [...full, ...first];
}

/** Every piece of kit named by its model or type. "The camera" alone is too vague to book. */
function everyKit(text: string, db: Db): Equipment[] {
  const haystack = ` ${words(text).join(" ")} `;
  return db.equipment.filter((q) => words(q.name).some((w) => w.length > 2 && !GENERIC.has(w) && haystack.includes(` ${w} `)));
}

/* ---------- Dates and amounts ---------- */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/** Null for a date that does not exist, such as 31 Feb. Without a year, the next such date is meant. */
function makeDay(day: number, month: string, today: IsoDate): IsoDate | null {
  const m = MONTHS.indexOf(month.slice(0, 3));
  const build = (year: number) => `${year}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const year = Number(today.slice(0, 4));
  // A date up to a month back is this year's, for expenses and "what happened on".
  const iso = build(year) < addDays(today, -31) ? build(year + 1) : build(year);
  const at = parseDay(iso);
  return Number.isNaN(at.getTime()) || at.getUTCDate() !== day ? null : iso;
}

export interface DateSpan {
  from: IsoDate;
  to: IsoDate;
}

export function findDates(text: string, today: IsoDate = TODAY): DateSpan | null | "invalid" {
  const t = text.toLowerCase();
  const iso = [...t.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map((m) => m[1]);
  if (iso.length > 0) {
    if (iso.some((d) => Number.isNaN(parseDay(d).getTime()) || parseDay(d).toISOString().slice(0, 10) !== d)) return "invalid";
    return span(iso[0], iso[1] ?? iso[0]);
  }

  const range = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|-|–|until|and)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`));
  if (range) {
    const [from, to] = [makeDay(Number(range[1]), range[3], today), makeDay(Number(range[2]), range[3], today)];
    return from && to ? span(from, to) : "invalid";
  }
  const found: { at: number; day: IsoDate | null }[] = [];
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b`, "g"))) found.push({ at: m.index, day: makeDay(Number(m[1]), m[2], today) });
  if (found.length === 0) {
    for (const m of t.matchAll(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "g"))) found.push({ at: m.index, day: makeDay(Number(m[2]), m[1], today) });
  }
  if (found.length > 0) {
    if (found.some((f) => f.day === null)) return "invalid";
    return span(found[0].day!, found[1]?.day ?? found[0].day!);
  }

  if (/\bday after tomorrow\b/.test(t)) return span(addDays(today, 2));
  if (/\btomorrow\b/.test(t)) return span(addDays(today, 1));
  if (/\byesterday\b/.test(t)) return span(addDays(today, -1));
  if (/\btoday\b|\bright now\b/.test(t)) return span(today);
  const weekday = parseDay(today).getUTCDay();
  const monday = addDays(today, -((weekday + 6) % 7));
  if (/\bnext week\b/.test(t)) return span(addDays(monday, 7), addDays(monday, 13));
  if (/\bthis week\b|\bweek\b/.test(t)) return span(today, addDays(monday, 6));
  const named = DAYS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (named >= 0) return span(addDays(today, (named - weekday + 7) % 7 || 7));
  return null;
}

function span(from: IsoDate, to: IsoDate = from): DateSpan {
  return from <= to ? { from, to } : { from: to, to: from };
}

/** "₹5,000", "5k", "1.2 lakh" or a bare number of three digits or more. Returns paise. */
export function findAmount(text: string): Paise | null {
  const t = text.toLowerCase().replace(/fw-\d+/g, " ").replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ");
  const scale: Record<string, number> = { k: 1_000, lakh: 100_000, lakhs: 100_000 };
  const m = t.match(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?)?\b/) ?? t.match(/\b(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?)\b/) ?? t.match(/\b(\d[\d,]{2,}(?:\.\d+)?)\b()/);
  if (!m) return null;
  const rupees = Number(m[1].replace(/,/g, "")) * (scale[m[2]] ?? 1);
  return rupees > 0 ? Math.round(rupees * 100) : null;
}

const CATEGORY_WORDS: [RegExp, ExpenseCategory][] = [
  [/travel|food|meal|lunch|dinner|cab|taxi|fuel|flight|hotel/, "Travel & food"],
  [/crew|freelanc|talent|stylist|actor|payroll/, "Crew & freelancers"],
  [/rental|equipment|\bkit\b|lens|light|camera|gear/, "Equipment rental"],
  [/location|venue|permit|floor/, "Location"],
  [/edit|grade|colou?r|music|voice|post/, "Post-production"],
  [/prop|set dressing|costume/, "Props & set"],
];

const KIT_WORDS: [RegExp, string][] = [
  [/\bcameras?\b/, "Camera"],
  [/\blens(es)?\b/, "Lenses"],
  [/\b(lights?|lighting)\b/, "Lighting"],
  [/\baudio\b/, "Audio"],
  [/\bdrones?\b/, "Aerial"],
];

/* ---------- The demo planner ---------- */

const PAGES: [RegExp, string, string][] = [
  [/workflow|lesson/, "/workflows", "Workflows"],
  [/\bmap\b|graph/, "/map", "Map"],
  [/activity|\blog\b/, "/activity", "Activity"],
  [/overview|dashboard/, "/overview", "Overview"],
  [/deliverables/, "/deliverables", "Deliverables"],
  [/schedule|calendar/, "/schedule", "Schedule"],
  [/resources|team|equipment/, "/resources", "Resources & Team"],
  [/financials|finance|money/, "/financials", "Financials"],
  [/projects/, "/projects", "Projects"],
];

export const EXAMPLES = ["What needs my attention?", "Who is free on 15 Dec?", "Book a shoot for Lumen on 8 Jan with Kabir and the FX3", "Run the weekly review"];

export function planCommand(command: string, db: Db, context: PlanContext, today: IsoDate = TODAY): Call[] {
  // "Assign Dev to Lumen then draft an update for Brew" is two requests for two sets of agents.
  const parts = command.split(/\s*(?:;|\band then\b|\bthen\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return [{ tool: "clarify", question: "What would you like to do?", options: EXAMPLES }];
  let last = context.last;
  return parts.slice(0, 4).map((part) => {
    const call = planOne(part, db, { ...context, last }, today);
    if ("projectId" in call && call.projectId) last = call.projectId;
    return call;
  });
}

function planOne(command: string, db: Db, context: PlanContext, today: IsoDate): Call {
  const polite = command.replace(/^\s*(please|can you|could you|would you|i want to|i need to|let'?s)\s+/i, "").replace(/\s+please\b/i, "").trim();
  const t = polite.toLowerCase();
  const question = /\?\s*$/.test(polite) || /^(who|what|which|when|where|why|how|is|are|do|does|did|has|have|any|show|list|tell|can|should)\b/.test(t);

  const remember = polite.match(/^(?:remember|note|keep in mind)\b[:,]?\s*(?:that\s+)?(.+)$/i);
  const matches = named(polite, db.projects, projectNames);
  const mentioned = matches.length === 1 ? matches[0] : undefined;
  const refersBack = /\b(it|its|same project|this project|that project|here)\b/.test(t);
  const projectId = mentioned?.id ?? context.scope ?? (refersBack ? context.last : null) ?? undefined;
  const askProject = (what: string): Call => ({
    tool: "clarify",
    question: matches.length > 1 ? `Which project do you mean?` : `Which project is this for?`,
    options: (matches.length > 1 ? matches : db.projects.filter((p) => p.status !== "Delivered")).slice(0, 5).map((p) => `${polite.replace(/[?.!]+$/, "")} ${what} ${p.name}`),
  });

  if (remember) return { tool: "remember", projectId, text: remember[1].trim() };
  if (/\b(don'?t|do not|never|stop|cancel|undo|delete|remove)\b/.test(t) && !question) {
    return { tool: "clarify", question: "I only take on work you ask for, so nothing has changed. To cancel or remove something, open its record. To make this a standing note, start with \"Remember\".", options: [`Remember that ${polite}`] };
  }

  const dates = findDates(polite, today);
  if (dates === "invalid") return { tool: "clarify", question: "That date does not exist. Which day do you mean?", options: [] };
  const people = everyMember(polite, db);
  const kit = everyKit(polite, db);
  const scoped = projectId && (mentioned || context.scope) ? db.deliverables.filter((d) => d.projectId === projectId) : db.deliverables;
  const deliverables = named(polite, scoped, deliverableNames);

  const open = t.match(/^(?:open|go to|take me to)\s+(.+)$/);
  if (open) {
    const page = PAGES.find(([re]) => re.test(open[1]));
    if (mentioned) return { tool: "open", href: `/projects/${mentioned.id}`, label: mentioned.name };
    if (page) return { tool: "open", href: page[1], label: page[2] };
  }

  if (/\b(conflicts?|clash(es)?|double.?book(ed|ing|ings)?)\b/.test(t)) return { tool: "resolve_conflicts" };
  if (/weekly review|review (the|my|this) week|plan (the|my|this) week|check everything|full review/.test(t)) return { tool: "weekly_review" };

  if (!question) {
    if (/\b(draft|write|prepare|email|message|remind)\b/.test(t) || /\bsend\b.*\b(update|email|message|reminder)\b/.test(t)) {
      return projectId ? { tool: "draft_update", projectId } : askProject("for");
    }

    const step = /\b(send|share|submit)\b.*\b(review|client|approval)\b/.test(t) ? "send" : /\bchanges?\b.*\brequest|\brequest(ed)?\b.*\bchanges?\b|\bwants? changes\b/.test(t) ? "changes" : /\b(approved?|mark)\b/.test(t) && /\b(approved?|delivered|done)\b/.test(t) ? "approve" : null;
    if (step && deliverables.length > 0) {
      if (deliverables.length > 1) return { tool: "clarify", question: "Which deliverable do you mean?", options: deliverables.slice(0, 5).map((d) => (step === "send" ? `Send ${d.name} for review` : step === "approve" ? `Mark ${d.name} as approved` : `Client requested changes on ${d.name}`)) };
      return { tool: "deliverable_step", deliverableId: deliverables[0].id, step };
    }

    const status = PROJECT_STATUSES.find((s) => new RegExp(`\\b(to|as|in|into|on)\\s+${s.toLowerCase().replace("-", "[- ]?")}\\b`).test(t));
    if (status && /\b(set|change|mark|move|put)\b/.test(t)) return projectId ? { tool: "set_status", projectId, status } : askProject("for");

    const amount = findAmount(polite);
    if (amount && /\b(record|add|log|spent|paid|pay|expense)\b/.test(t)) {
      if (!projectId) return askProject("for");
      const paidTo = polite.match(/\b(?:to|at)\s+([A-Z][\w&.' ]*?)(?=\s+(?:for|on|from|in)\b|[,.]|$)/)?.[1]?.trim();
      const isProject = paidTo && named(paidTo, db.projects, projectNames).length > 0;
      return {
        tool: "record_expense",
        projectId,
        amount,
        category: CATEGORY_WORDS.find(([re]) => re.test(t))?.[1] ?? "Miscellaneous",
        paidTo: (!isProject && paidTo) || people[0]?.name || "",
        date: dates?.from ?? today,
        note: polite,
      };
    }

    if (/\b(move|reschedule|shift|push|postpone)\b/.test(t)) {
      const pool = db.bookings.filter((b) => b.end >= today && (!projectId || b.projectId === projectId));
      // "the Nimbus shoot" names a project and a kind rather than a title.
      const kind = BOOKING_KINDS.find((k) => t.includes(k.toLowerCase()));
      const byTitle = named(polite, pool, (b) => [b.title]);
      const byKind = kind ? pool.filter((b) => b.kind === kind) : pool;
      const found = byTitle.length === 1 ? byTitle : mentioned || context.scope ? byKind : byTitle;
      if (found.length !== 1) return { tool: "clarify", question: found.length > 1 ? "Which booking should move?" : "I could not find that booking. Which one should move?", options: (found.length > 1 ? found : pool).slice(0, 5).map((b) => `Move "${b.title}" to ${dates ? dates.from : "…"}`) };
      if (!dates) return { tool: "clarify", question: `Which day should "${found[0].title}" move to?`, options: [] };
      return { tool: "move_booking", bookingId: found[0].id, start: dates.from };
    }

    if (/\b(book|schedule|plan)\b/.test(t)) {
      if (!projectId) return askProject("for");
      if (!dates) return { tool: "clarify", question: "Which day should I book?", options: [] };
      const kind = BOOKING_KINDS.find((k) => t.includes(k.toLowerCase())) ?? "Shoot";
      return { tool: "book", projectId, kind, start: dates.from, end: dates.to, memberIds: people.map((m) => m.id), equipmentIds: kit.map((q) => q.id) };
    }

    if (/^(assign|put)\b/.test(t) && people.length === 0) {
      return { tool: "clarify", question: "I could not find that person in your team list. Who should I assign?", options: mentioned ? db.members.slice(0, 5).map((m) => `Assign ${m.name} to ${mentioned.name}`) : [] };
    }
    if (/\b(assign|add|put|give|make)\b/.test(t) && people.length > 0) {
      if (people.length > 1) return { tool: "clarify", question: "I assign one person at a time. Who first?", options: people.map((m) => `Assign ${m.name} to ${mentioned?.name ?? "…"}`) };
      const exact = deliverables.length === 1 && !(mentioned && named(polite, scoped, deliverableNames).length !== 1) ? deliverables[0] : undefined;
      if (exact && (/\bowner\b/.test(t) || deliverableNames(exact).some((n) => ` ${words(polite).join(" ")} `.includes(` ${words(n).join(" ")} `)))) return { tool: "set_owner", memberId: people[0].id, deliverableId: exact.id };
      return projectId ? { tool: "assign", memberId: people[0].id, projectId } : askProject("to");
    }
  }

  if (/\b(free|available|availability|busy|who can|booked)\b/.test(t)) {
    // "When is Kabir free?" asks for days, so it looks two weeks ahead.
    const when = dates ?? { from: today, to: /^when\b/.test(t) ? addDays(today, 13) : today };
    if (kit.length > 0) return { tool: "equipment", ...when, equipmentId: kit.length === 1 ? kit[0].id : undefined };
    if (people.length === 0 && /\b(kit|equipment|gear|cameras?|lens(es)?|lights?|lighting|audio|drones?)\b/.test(t)) {
      const category = KIT_WORDS.find(([re]) => re.test(t))?.[1];
      return { tool: "equipment", ...when, category: db.equipment.some((q) => q.category === category) ? category : undefined };
    }
    const role = [...new Set(db.members.map((m) => m.role))].find((r) => t.includes(r.toLowerCase())) ?? (/\b(shoot|film|camera ?(man|person|operator))\b/.test(t) && people.length === 0 ? "Cinematographer" : undefined);
    const unknown = polite.match(/^(?:when\s+)?is\s+(?!any|some|every|the\b|there\b|it\b|my\b|our\b|a\b)([a-z]+)/i)?.[1];
    if (people.length === 0 && unknown && !role) return { tool: "clarify", question: `There is no ${unknown} in your team list. Who do you mean?`, options: db.members.slice(0, 4).map((m) => `Is ${m.name} free ${dates ? `on ${dates.from}` : "today"}?`) };
    return { tool: "availability", ...when, memberId: people.length === 1 ? people[0].id : undefined, role };
  }

  if (/\b(improve|learn(ed|t)?|bottlenecks?|optimi[sz]e|lessons?|slow(ing)?|better)\b/.test(t)) return { tool: "improve" };
  if (/\b(remember|memory|what do you know|recall)\b/.test(t)) return { tool: "recall", projectId };
  if (/\b(missing|gaps?|incomplete|unassigned|without an? owner|no owner)\b/.test(t)) return { tool: "gaps", projectId };
  if (/\b(paid|pay|payments?|vendors?|suppliers?|invoices?|owe)\b/.test(t)) {
    const vendors = [...new Set(db.expenses.map((e) => e.paidTo))];
    return { tool: "payments", projectId, vendor: named(polite, vendors, (v) => [v])[0] };
  }
  if (/\b(budgets?|profits?|margins?|money|spend(ing)?|spent|costs?|revenue|financ\w*)\b/.test(t)) return { tool: "finance", projectId };
  if (/\b(connect(ed|ions?)?|relat(ed|ionships?)|depends?|dependenc(y|ies)|linked)\b/.test(t)) {
    const vendor = named(polite, [...new Set(db.expenses.map((e) => e.paidTo).filter(Boolean))], (v) => [v]);
    const target = people[0]?.id ?? (vendor.length === 1 && !mentioned ? vendorId(vendor[0]) : undefined) ?? kit[0]?.id ?? (deliverables.length === 1 && !mentioned ? deliverables[0].id : undefined) ?? projectId;
    return target ? { tool: "connections", id: target } : { tool: "clarify", question: "Connections of what? Name a person, project or piece of kit.", options: db.projects.slice(0, 3).map((p) => `What is connected to ${p.name}?`) };
  }
  if (/\b(attention|urgent|priorit\w+|focus|important|risks?|problems?|issues?|wrong|worry|brief(ing)?)\b/.test(t)) return projectId ? { tool: "status", projectId } : { tool: "attention" };
  if (/\b(deliverables?|due|overdue|late|reviews?|cuts?|waiting)\b/.test(t)) {
    return { tool: "deliverables", projectId, filter: /\b(overdue|late)\b/.test(t) ? "overdue" : /\b(review|waiting)\b/.test(t) ? "review" : /\bweek\b/.test(t) ? "week" : "open" };
  }
  if (/\b(schedule|shoots?|calendar|on set|happening|week|today|tomorrow)\b/.test(t) || dates) {
    const when = dates ?? { from: today, to: addDays(today, 14) };
    return { tool: "schedule", ...when, projectId };
  }
  if (people.length > 0) return { tool: "connections", id: people[0].id };
  if (mentioned || (context.scope && /\b(status|how|update|progress|going)\b/.test(t))) return { tool: "status", projectId: projectId! };
  if (kit.length > 0) return { tool: "connections", id: kit[0].id };
  if (matches.length > 1) return { tool: "clarify", question: "Which project do you mean?", options: matches.map((p) => `How is ${p.name} going?`) };
  return { tool: "clarify", question: "I did not understand that. You can ask about projects, people, kit, dates or money, or give me work to do.", options: EXAMPLES };
}

/* ---------- Checking what a model returns ---------- */

const isDay = (v: unknown): v is IsoDate => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(parseDay(v).getTime()) && parseDay(v).toISOString().slice(0, 10) === v;

/**
 * Accepts only known tools with ids that exist in this organisation. A model cannot invent a person,
 * a booking or a tool: one bad call rejects the whole plan, and the demo planner takes over.
 */
export function parseCalls(raw: unknown, db: Db): Call[] | null {
  const list = (raw as { calls?: unknown } | null)?.calls;
  if (!Array.isArray(list) || list.length === 0 || list.length > 4) return null;
  const calls = list.map((c) => parseCall(c as Record<string, unknown>, db));
  return calls.every((c): c is Call => c !== null) ? calls : null;
}

function parseCall(c: Record<string, unknown> | null, db: Db): Call | null {
  if (!c || typeof c !== "object") return null;
  const has = (list: { id: string }[], v: unknown): v is string => typeof v === "string" && list.some((x) => x.id === v);
  const text = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const optional = (list: { id: string }[], v: unknown): string | undefined | null => (v === undefined || v === null || v === "" ? undefined : has(list, v) ? v : null);
  const projectId = optional(db.projects, c.projectId);
  if (projectId === null) return null;
  const when = isDay(c.from) ? span(c.from, isDay(c.to) ? c.to : c.from) : null;

  switch (c.tool) {
    case "attention":
    case "improve":
    case "weekly_review":
    case "resolve_conflicts":
      return { tool: c.tool };
    case "status":
    case "draft_update":
      return projectId ? { tool: c.tool, projectId } : null;
    case "finance":
    case "gaps":
    case "recall":
      return { tool: c.tool, projectId };
    case "payments":
      return { tool: "payments", projectId, vendor: text(c.vendor) || undefined };
    case "availability": {
      const memberId = optional(db.members, c.memberId);
      return when && memberId !== null ? { tool: "availability", ...when, memberId, role: text(c.role) || undefined } : null;
    }
    case "equipment": {
      const equipmentId = optional(db.equipment, c.equipmentId);
      return when && equipmentId !== null ? { tool: "equipment", ...when, equipmentId } : null;
    }
    case "schedule":
      return when ? { tool: "schedule", ...when, projectId } : null;
    case "deliverables": {
      const filter = (["open", "overdue", "review", "week"] as const).find((f) => f === c.filter) ?? "open";
      return { tool: "deliverables", projectId, filter };
    }
    case "connections":
      return has([...db.projects, ...db.members, ...db.equipment, ...db.deliverables, ...db.bookings], c.id) ? { tool: "connections", id: c.id } : null;
    case "assign":
      return projectId && has(db.members, c.memberId) ? { tool: "assign", memberId: c.memberId, projectId } : null;
    case "set_owner":
      return has(db.members, c.memberId) && has(db.deliverables, c.deliverableId) ? { tool: "set_owner", memberId: c.memberId, deliverableId: c.deliverableId } : null;
    case "book": {
      const kind = BOOKING_KINDS.find((k) => k === c.kind);
      const memberIds = Array.isArray(c.memberIds) ? c.memberIds : [];
      const equipmentIds = Array.isArray(c.equipmentIds) ? c.equipmentIds : [];
      if (!projectId || !kind || !isDay(c.start) || !memberIds.every((m) => has(db.members, m)) || !equipmentIds.every((q) => has(db.equipment, q))) return null;
      const { from, to } = span(c.start, isDay(c.end) ? c.end : c.start);
      return { tool: "book", projectId, kind, start: from, end: to, memberIds, equipmentIds };
    }
    case "move_booking":
      return has(db.bookings, c.bookingId) && isDay(c.start) ? { tool: "move_booking", bookingId: c.bookingId, start: c.start } : null;
    case "deliverable_step": {
      const step = (["send", "changes", "approve"] as const).find((s) => s === c.step);
      return step && has(db.deliverables, c.deliverableId) ? { tool: "deliverable_step", deliverableId: c.deliverableId, step } : null;
    }
    case "set_status": {
      const status = PROJECT_STATUSES.find((s) => s === c.status);
      return projectId && status ? { tool: "set_status", projectId, status } : null;
    }
    case "record_expense": {
      const rupees = Number(c.amountRupees);
      const category = EXPENSE_CATEGORIES.find((x) => x === c.category) ?? "Miscellaneous";
      if (!projectId || !(rupees > 0) || !Number.isFinite(rupees)) return null;
      return { tool: "record_expense", projectId, amount: Math.round(rupees * 100), category, paidTo: text(c.paidTo, 80), date: isDay(c.date) ? c.date : TODAY, note: text(c.note) || category };
    }
    case "remember":
      return text(c.text) ? { tool: "remember", projectId, text: text(c.text) } : null;
    case "clarify":
      return text(c.question) ? { tool: "clarify", question: text(c.question), options: Array.isArray(c.options) ? c.options.map((o) => text(o, 120)).filter(Boolean).slice(0, 4) : [] } : null;
    default:
      return null;
  }
}
