"use client";

import Link from "next/link";
import { useState } from "react";
import { CommandBox } from "@/components/ai/command-box";
import { ProposalCard } from "@/components/ai/proposal-card";
import { RunView, ToneDot } from "@/components/ai/run-view";
import { isActive } from "@/lib/calc";
import { dayLabel } from "@/lib/ai/actions";
import { briefing, type BriefingItem } from "@/lib/ai/briefing";
import { useAi } from "@/lib/ai/store";
import { AGENTS } from "@/lib/ai/types";
import { TODAY } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";

const FIRST = 4;

/** The way into the app: one input, and only what needs a person today. */
export default function CommandCentre() {
  const { db } = useStore();
  const { org, can } = useSession();
  const { ai, ask, busy } = useAi();
  const [shown, setShown] = useState<string[]>([]);
  const [all, setAll] = useState(false);

  const items = briefing(db, ai).filter((i) => !i.finance || can("finance.view"));
  const urgent = items.filter((i) => i.urgency === 1).length;
  // Answers given since this page was opened. Earlier ones are in Activity.
  const runs = shown.flatMap((id) => ai.runs.find((r) => r.id === id) ?? []);
  const visible = new Set([...runs.flatMap((r) => r.proposalIds)]);
  const offered = new Set(items.flatMap((i) => (i.draft ? [i.draft.key] : [])));
  const waiting = ai.proposals.filter((p) => p.status === "pending" && !visible.has(p.id) && !offered.has(p.key));
  const shortcuts = ai.rules.flatMap((r) => r.command ?? []);

  const troubled = new Set(items.flatMap((i) => [i.projectId, i.otherProjectId]));
  const calm = db.projects.filter((p) => isActive(p) && !troubled.has(p.id));
  const nextShoot = db.bookings.filter((b) => b.kind === "Shoot" && b.end >= TODAY).sort((a, b) => a.start.localeCompare(b.start))[0];

  const examples = [items[0]?.draft?.effect.type === "change" ? "Fix the double booking" : "What needs my attention?", `How is ${db.projects[0]?.client.name ?? "the studio"} going?`, "Who is free next week?", "Run the weekly review"];

  const send = (command: string) =>
    void ask(command).then((run) => {
      if (run) setShown((ids) => [run.id, ...ids]);
    });

  return (
    <div className="mx-auto flex max-w-[820px] flex-col gap-12 pt-2 lg:pt-10">
      <header>
        <p className="mb-3 text-[13px] text-base-content/55">{dayLabel(TODAY)} at {org.name}</p>
        <h1 className="text-balance text-[34px] font-light leading-[1.1] tracking-[-0.03em] sm:text-[48px]">
          {items.length === 0 ? "Nothing needs you today." : `${items.length} ${items.length === 1 ? "thing needs" : "things need"} you${urgent > 0 ? `, ${urgent === items.length ? "all" : urgent} urgent` : ""}.`}
        </h1>
        <div className="mt-8">
          <CommandBox large autoFocus onAsk={send} label="Ask a question or hand over work" placeholder="Ask, or hand over some work" />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 px-2 text-[13px]">
            {[...shortcuts, ...examples.filter((e) => !shortcuts.includes(e))].slice(0, 6).map((command) => (
              <button key={command} type="button" disabled={busy !== null} className="cursor-pointer text-left text-base-content/60 underline-offset-4 hover:text-base-content hover:underline" onClick={() => send(command)}>
                {command}
              </button>
            ))}
          </div>
        </div>
      </header>

      {(runs.length > 0 || busy) && (
        <section aria-label="Answers" aria-live="polite" className="flex flex-col gap-10">
          {busy && (
            <p className="flex items-center gap-3 text-base-content/60">
              <span className="loading loading-dots loading-sm" aria-hidden="true" /> Working on “{busy}”
            </p>
          )}
          {runs.map((run) => <RunView key={run.id} run={run} onAsk={send} />)}
        </section>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="waiting">
          <h2 id="waiting" className="mb-5 text-xl font-light tracking-tight">Waiting for a decision</h2>
          <div className="flex flex-col gap-6">{waiting.map((p) => <ProposalCard key={p.id} item={p} />)}</div>
        </section>
      )}

      <section aria-labelledby="today">
        <h2 id="today" className="text-xl font-light tracking-tight">Today</h2>
        <ul className="mt-2 divide-y divide-white/[0.07]">
          {items.slice(0, all ? undefined : FIRST).map((item) => <Item key={item.id} item={item} onAsk={send} />)}
        </ul>
        {items.length > FIRST && (
          <button type="button" className="btn btn-ghost btn-sm -ml-3 mt-2" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show ${items.length - FIRST} more`}
          </button>
        )}
        <p className="mt-6 max-w-[62ch] text-base-content/55">
          {calm.length > 0 && <>{calm.map((p) => p.client.name).join(", ")} {calm.length === 1 ? "is" : "are"} on track. </>}
          {nextShoot && <>The next shoot is “{nextShoot.title}” on {dayLabel(nextShoot.start)}.</>}
        </p>
      </section>
    </div>
  );
}

/** An exception, its reason, and either the action to approve or where to look. */
function Item({ item, onAsk }: { item: BriefingItem; onAsk: (command: string) => void }) {
  const [open, setOpen] = useState(item.urgency === 1);
  return (
    <li className="py-4">
      <div className="flex gap-3">
        <ToneDot tone={item.urgency === 1 ? "bad" : item.urgency === 2 ? "warn" : undefined} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1 basis-72">
              <h3 className="text-[15px] font-medium">{item.title}</h3>
              <p className="mt-0.5 text-[13px] text-base-content/60">
                {item.why} <span className="text-base-content/50">Raised by {AGENTS[item.agent].name}.</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {item.draft && !open && <button type="button" className="btn btn-neutral btn-sm" onClick={() => setOpen(true)}>{item.draft.effect.type === "message" ? "Read the draft" : "See the fix"}</button>}
              {item.ask && <button type="button" className="btn btn-neutral btn-sm" onClick={() => onAsk(item.ask!)}>Ask Finance</button>}
              {!item.draft && !item.ask && item.href && <Link href={item.href} className="btn btn-neutral btn-sm">Open</Link>}
            </div>
          </div>
          {item.draft && open && <div className="agent-in mt-4"><ProposalCard item={item.draft} /></div>}
        </div>
      </div>
    </li>
  );
}
