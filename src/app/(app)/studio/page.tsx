"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CommandBox } from "@/components/ai/command-box";
import { ProposalCard } from "@/components/ai/proposal-card";
import { RunView } from "@/components/ai/run-view";
import { isActive } from "@/lib/calc";
import { briefing, type BriefingItem } from "@/lib/ai/briefing";
import { useAi } from "@/lib/ai/store";
import { relativeDue } from "@/lib/format";
import { useSession } from "@/lib/session";
import { stillFor } from "@/lib/stills";
import { useStore } from "@/lib/store";

/** The way into the app: one input, and only what needs a person today. */
export default function CommandCentre() {
  const { db } = useStore();
  const { can } = useSession();
  const { ai, ask, busy } = useAi();
  const [shown, setShown] = useState<string[]>([]);
  const [step, setStep] = useState(0);

  const items = briefing(db, ai).filter((i) => !i.finance || can("finance.view"));
  // Answers given since this page was opened. Earlier ones are in Activity.
  const runs = shown.flatMap((id) => ai.runs.find((r) => r.id === id) ?? []);
  const visible = new Set([...runs.flatMap((r) => r.proposalIds)]);
  const offered = new Set(items.flatMap((i) => (i.draft ? [i.draft.key] : [])));
  const waiting = ai.proposals.filter((p) => p.status === "pending" && !visible.has(p.id) && !offered.has(p.key));
  const shortcuts = ai.rules.flatMap((r) => r.command ?? []);



  const send = (command: string) =>
    void ask(command).then((run) => {
      if (run) setShown((ids) => [run.id, ...ids]);
    });

  const at = Math.min(step, Math.max(0, items.length - 1));
  const item = items[at];
  const reel = db.projects.filter(isActive).sort((a, b) => a.deadline.localeCompare(b.deadline));

  return (
    <div className="flex flex-col gap-16 pt-2 lg:gap-20 lg:pt-8">
      <div className="mx-auto flex w-full max-w-[860px] flex-col gap-12">
        <section aria-label="Next decision">
          {item ? (
            <>
              <Decision key={item.id} item={item} onAsk={send} />
              {items.length > 1 && (
                <div className="mt-6 flex items-center gap-3 text-[13px] text-base-content/70">
                  <button type="button" className="btn btn-ghost btn-circle btn-sm" aria-label="Previous" disabled={at === 0} onClick={() => setStep(at - 1)}><ArrowLeft size={16} aria-hidden="true" /></button>
                  <span className="tabular-nums" aria-live="polite">{at + 1} of {items.length}</span>
                  <button type="button" className="btn btn-ghost btn-circle btn-sm" aria-label="Next" disabled={at === items.length - 1} onClick={() => setStep(at + 1)}><ArrowRight size={16} aria-hidden="true" /></button>
                </div>
              )}
            </>
          ) : (
            <h1 className="text-[36px] font-medium leading-[1.08] tracking-[-0.03em] sm:text-[52px]">Nothing needs you today.</h1>
          )}
        </section>

        <div>
          <CommandBox large onAsk={send} label="Ask a question or hand over work" placeholder="Ask, or hand over some work" />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 px-2 text-[13px]">
            {[...shortcuts, "Who is free next week?", "Run the weekly review"].slice(0, 4).map((command) => (
              <button key={command} type="button" disabled={busy !== null} className="cursor-pointer text-left text-base-content/70 underline-offset-4 hover:text-base-content hover:underline" onClick={() => send(command)}>
                {command}
              </button>
            ))}
          </div>
        </div>

        {(runs.length > 0 || busy) && (
          <section aria-label="Answers" aria-live="polite" className="flex flex-col gap-10">
            {busy && <p className="flex items-center gap-3 text-base-content/70"><span className="loading loading-dots loading-sm" aria-hidden="true" /> Working on “{busy}”</p>}
            {runs.map((run) => <RunView key={run.id} run={run} onAsk={send} />)}
          </section>
        )}

        {waiting.length > 0 && (
          <details>
            <summary className="cursor-pointer">{waiting.length} earlier {waiting.length === 1 ? "proposal waits" : "proposals wait"} for a decision</summary>
            <div className="mt-5 flex flex-col gap-6">{waiting.map((p) => <ProposalCard key={p.id} item={p} />)}</div>
          </details>
        )}
      </div>

      {/* The reel: what is in production, the closest deadline first and largest. */}
      <section aria-labelledby="reel">
        <div className="mx-auto mb-5 flex max-w-[1320px] items-baseline justify-between">
          <h2 id="reel" className="text-2xl font-medium tracking-tight">In production</h2>
          <Link href="/projects" className="text-[13px] text-base-content/70 hover:text-base-content hover:underline">All projects</Link>
        </div>
        <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:scroll-px-8 lg:gap-5 lg:px-8">
          {reel.map((p, i) => (
            <li key={p.id} className={`shrink-0 snap-start ${i === 0 ? "w-[82vw] sm:w-[560px]" : "w-[64vw] sm:w-[330px]"}`}>
              <Link href={`/projects/${p.id}`} className="group block">
                <div className="relative h-[220px] overflow-hidden rounded-box bg-base-300 sm:h-[315px]">
                  <Image src={stillFor(p)} alt="" fill sizes="(min-width: 640px) 560px, 82vw" className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]" />
                </div>
                <p className="mt-3 text-[17px] font-medium tracking-tight">{p.name}</p>
                <p className="text-base-content/70">{p.client.name}. {relativeDue(p.deadline).replace("In ", "Due in ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** One thing at a time: what is wrong as a headline, then the fix. */
function Decision({ item, onAsk }: { item: BriefingItem; onAsk: (command: string) => void }) {
  const message = item.draft?.effect.type === "message";
  const [open, setOpen] = useState(!message);
  return (
    <div className="agent-in">
      <h1 className="text-balance text-[32px] font-medium leading-[1.1] tracking-[-0.03em] sm:text-[48px]">{item.title}.</h1>
      <p className="mt-4 text-lg text-base-content/70">{item.why}</p>
      <div className="mt-7">
        {item.draft && open ? (
          <ProposalCard item={item.draft} />
        ) : item.draft ? (
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Read the draft</button>
        ) : item.ask ? (
          <button type="button" className="btn btn-primary" onClick={() => onAsk(item.ask!)}>Ask Finance</button>
        ) : (
          item.href && <Link href={item.href} className="btn btn-primary">Open</Link>
        )}
      </div>
    </div>
  );
}
