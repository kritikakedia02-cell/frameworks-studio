"use client";

import Link from "next/link";
import { useAi } from "@/lib/ai/store";
import { AGENTS, type Line, type Run, type Step } from "@/lib/ai/types";
import { ProposalCard } from "./proposal-card";

const TONE = { good: "bg-success", warn: "bg-warning", bad: "bg-error" } as const;
const TONE_LABEL = { good: "Good", warn: "Check", bad: "Problem" } as const;

/** A coloured dot that also says what it means to a screen reader. */
export function ToneDot({ tone }: { tone?: Line["tone"] }) {
  return (
    <span className={`mt-[7px] size-1.5 shrink-0 rounded-full ${tone ? TONE[tone] : "bg-base-content/25"}`}>
      {tone && <span className="sr-only">{TONE_LABEL[tone]}: </span>}
    </span>
  );
}

/** What each agent did, and why. Shown under every answer. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="mt-3 flex flex-col gap-2.5 text-[13px]">
      {steps.map((step, i) => (
        <li key={i} className="grid gap-x-4 sm:grid-cols-[104px_1fr]">
          <span className="text-base-content/70">{AGENTS[step.agent].name}</span>
          <span>
            {step.did}. <span className="text-base-content/70">{step.why}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One answer: the sentence, the records behind it, anything to approve, and how it was worked out. */
export function RunView({ run, onAsk, onNavigate }: { run: Run; onAsk: (command: string) => void; onNavigate?: () => void }) {
  const { ai } = useAi();
  const proposals = run.proposalIds.flatMap((id) => ai.proposals.find((p) => p.id === id) ?? []);
  return (
    <article className="agent-in" aria-label={`Answer to: ${run.command}`}>
      <p className="text-[13px] text-base-content/70">{run.command}</p>
      <p className="mt-1.5 max-w-[60ch] text-lg leading-snug">{run.answer}</p>

      {run.lines.length > 0 && (
        <ul className="mt-4 divide-y divide-base-content/10">
          {run.lines.map((line, i) => (
            <li key={i} className="flex gap-3 py-2.5">
              <ToneDot tone={line.tone} />
              <div className="min-w-0">
                {line.href ? (
                  <Link href={line.href} onClick={onNavigate} className="hover:underline">{line.text}</Link>
                ) : (
                  <span>{line.text}</span>
                )}
                {line.sub && <p className="text-[13px] text-base-content/70">{line.sub}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {proposals.length > 0 && (
        <div className="mt-5 flex flex-col gap-5">
          {proposals.map((p) => <ProposalCard key={p.id} item={p} />)}
        </div>
      )}

      {run.next.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {run.next.map((command) => (
            <button key={command} type="button" className="btn btn-neutral btn-sm h-auto min-h-8 whitespace-normal py-1.5 text-left" onClick={() => onAsk(command)}>
              {command}
            </button>
          ))}
        </div>
      )}

      <details className="mt-4 text-base-content/80">
        <summary className="cursor-pointer text-[13px] text-base-content/70 hover:text-base-content">How this was worked out</summary>
        <Steps steps={run.steps} />
      </details>
    </article>
  );
}
