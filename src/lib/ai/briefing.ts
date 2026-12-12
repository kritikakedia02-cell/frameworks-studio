import { BUDGET_RISK, isActive, isDeliverableOverdue, isOverdue, projectFinancials, projectProgress } from "../calc";
import { addDays, daysBetween, formatMoney, formatPercent, formatShortDate, relativeDue, TODAY } from "../format";
import type { Db, IsoDate } from "../types";
import { dayLabel, draftClientMessage, listOf, ownerReason, planConflicts, problemWith, resourceNames, suggestOwner } from "./actions";
import { isMuted, RULE, ruleValue } from "./learning";
import type { AgentId, AiState, Draft } from "./types";

/**
 * The short list a person should look at today. Only exceptions are here; work that is on track is not.
 * Recomputed from the records, so an item goes away when its cause does.
 */
export interface BriefingItem {
  id: string;
  agent: AgentId;
  projectId: string | null;
  /** The other project in a clash, so both workspaces see it. */
  otherProjectId?: string;
  urgency: 1 | 2 | 3;
  title: string;
  why: string;
  /** The recommended action, ready for approval. */
  draft?: Draft;
  /** A follow-up request to hand to the agents instead. */
  ask?: string;
  href?: string;
  finance: boolean;
}

export function briefing(db: Db, ai: AiState, scope: string | null = null, today: IsoDate = TODAY): BriefingItem[] {
  const items: BriefingItem[] = [];
  const declined = new Set(ai.proposals.filter((p) => p.status === "declined").map((p) => p.key));
  const approved = new Set(ai.proposals.filter((p) => p.status === "approved").map((p) => p.key));
  /** A recommendation is offered unless it was declined, its kind was muted, or it no longer applies. */
  const offer = (draft: Draft | null | undefined) => (draft && !declined.has(draft.key) && !isMuted(ai, draft.kind) && !problemWith(draft.effect, db, today) ? draft : undefined);

  for (const plan of planConflicts(db, today)) {
    const draft = offer(plan.draft);
    const from = plan.conflicts[0].from;
    items.push({
      id: `conflict:${plan.first.id}:${plan.second.id}`,
      agent: plan.conflicts.some((c) => c.resourceType === "member") ? "people" : "equipment",
      projectId: plan.first.projectId,
      otherProjectId: plan.second.projectId,
      urgency: 1,
      title: `${resourceNames(plan.conflicts, db)} ${plan.conflicts.length > 1 ? "are" : "is"} double-booked on ${dayLabel(from)}`,
      why: `"${plan.first.title}" and "${plan.second.title}" overlap.${draft ? "" : ` ${plan.stuck ?? "You declined the suggested move, so this still needs a decision."}`}`,
      draft,
      href: "/schedule",
      finance: false,
    });
  }

  const lead = ruleValue(ai, RULE.reviewLead);
  const warnAt = (ruleValue(ai, RULE.budgetWarning) ?? BUDGET_RISK * 100) / 100;

  for (const p of db.projects.filter(isActive)) {
    const own = db.deliverables.filter((d) => d.projectId === p.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const href = `/projects/${p.id}?tab=deliverables`;

    const late = own.filter((d) => isDeliverableOverdue(d, today));
    if (isOverdue(p, today) || late.length > 0) {
      items.push({
        id: `late:${p.id}`,
        agent: "production",
        projectId: p.id,
        urgency: 1,
        title: late.length > 0 ? `${listOf(late.map((d) => d.name))} ${late.length > 1 ? "are" : "is"} overdue` : `${p.name} is past its deadline`,
        why: `${p.client.name} expected this by ${formatShortDate(late[0]?.dueDate ?? p.deadline)}.`,
        draft: offer(draftClientMessage(p, db, today)),
        href,
        finance: false,
      });
    }

    const waiting = own.filter((d) => d.status === "Client review" && !isDeliverableOverdue(d, today) && daysBetween(today, d.dueDate) <= 3);
    if (waiting.length > 0) {
      const message = draftClientMessage(p, db, today);
      if (!declined.has(message.key) && !approved.has(message.key)) {
        items.push({
          id: `review:${p.id}`,
          agent: "production",
          projectId: p.id,
          urgency: 2,
          title: `${p.client.name} has not reviewed ${listOf(waiting.map((d) => d.name))}`,
          why: `${relativeDue(waiting[0].dueDate, today)}. A reminder is drafted for ${p.client.contactName || p.client.name}.`,
          draft: offer(message),
          href,
          finance: false,
        });
      }
    }

    const changes = own.filter((d) => d.approval === "Changes requested" && d.status !== "Delivered" && daysBetween(today, d.dueDate) <= 7);
    if (changes.length > 0) {
      const owner = db.members.find((m) => m.id === changes[0].ownerId)?.name;
      items.push({
        id: `changes:${p.id}`,
        agent: "production",
        projectId: p.id,
        urgency: 2,
        title: `${p.client.name} asked for changes to ${listOf(changes.map((d) => d.name))}`,
        why: `${relativeDue(changes[0].dueDate, today)}. ${owner ? `${owner} owns it.` : "Nobody owns it."}`,
        href,
        finance: false,
      });
    }

    if (lead !== undefined) {
      const unsent = own.filter((d) => d.approval === "Not sent" && d.dueDate >= today && addDays(d.dueDate, -lead) <= addDays(today, 5));
      if (unsent.length > 0) {
        items.push({
          id: `lead:${p.id}`,
          agent: "workflow",
          projectId: p.id,
          urgency: 2,
          title: `Send ${unsent[0].name} for review by ${dayLabel(addDays(unsent[0].dueDate, -lead))}`,
          why: `Your studio rule allows ${lead} days for client changes before the ${formatShortDate(unsent[0].dueDate)} due date.${unsent.length > 1 ? ` ${unsent.length - 1} more on this project.` : ""}`,
          href,
          finance: false,
        });
      }
    }

    const f = projectFinancials(p, db.expenses);
    if (f.budgetUsed >= warnAt) {
      items.push({
        id: `budget:${p.id}`,
        agent: "finance",
        projectId: p.id,
        urgency: f.overrun > 0 ? 1 : 2,
        title: f.overrun > 0 ? `${p.name} is over budget by ${formatMoney(f.overrun)}` : `${p.name} has ${formatMoney(f.remainingBudget)} of its budget left`,
        why: `${formatPercent(f.budgetUsed)} is spent and ${formatPercent(projectProgress(p.id, db.deliverables).ratio)} of the work is done.`,
        ask: `How is the budget for ${p.client.name}?`,
        href: `/projects/${p.id}?tab=expenses`,
        finance: true,
      });
    }

    for (const d of own.filter((x) => !x.ownerId && x.status !== "Delivered")) {
      const owner = suggestOwner(d, db);
      const draft = offer(
        owner && {
          key: `owner:${d.id}:${owner.id}`,
          kind: "Assigning an owner",
          agent: "people",
          projectId: p.id,
          title: `Make ${owner.name} the owner of ${d.name}`,
          why: ownerReason(owner, db),
          effect: { type: "change", change: { type: "updateDeliverable", id: d.id, patch: { ownerId: owner.id } } },
        },
      );
      if (!draft && owner) continue;
      items.push({ id: `owner:${d.id}`, agent: "people", projectId: p.id, urgency: 3, title: `${d.name} has no owner`, why: `${p.client.name}, due ${formatShortDate(d.dueDate)}.`, draft, href, finance: false });
    }
  }

  return items.filter((i) => scope === null || i.projectId === scope || i.otherProjectId === scope).sort((a, b) => a.urgency - b.urgency);
}
