"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { problemWith } from "@/lib/ai/actions";
import { capabilityOf } from "@/lib/ai/state";
import { useAi } from "@/lib/ai/store";
import { AGENTS, isProposal, type Draft, type Proposal } from "@/lib/ai/types";
import { whoCan } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";

/** One thing an agent wants to do, with its reason. The change runs only when a person approves it here. */
export function ProposalCard({ item }: { item: Proposal | Draft }) {
  const { approve, decline } = useAi();
  const { can } = useSession();
  const { db } = useStore();
  const { effect } = item;
  const status = isProposal(item) ? item.status : "pending";
  const capability = capabilityOf(effect);
  const allowed = can(capability);
  const problem = status === "pending" ? problemWith(effect, db) : null;

  return (
    <div className={`border-l-2 py-1 pl-4 ${status === "approved" ? "border-success" : status === "declined" ? "border-base-300" : "border-primary"}`}>
      <p className={`font-medium ${status === "declined" ? "text-base-content/70 line-through" : ""}`}>{item.title}</p>
      <p className="mt-0.5 text-[13px] text-base-content/70">
        {item.why} <span className="text-base-content/70">Suggested by {AGENTS[item.agent].name}.</span>
      </p>

      {effect.type === "message" && status !== "declined" && <Message to={effect.to} subject={effect.subject} body={effect.body} approved={status === "approved"} />}

      {status === "pending" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {problem ? (
            <p className="text-[13px] text-warning">This no longer works. {problem}</p>
          ) : !allowed ? (
            <p className="text-[13px] text-warning">Needs approval from {whoCan(capability)}.</p>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => approve(item)}>
              <Check size={14} aria-hidden="true" /> Approve
            </button>
          )}
          {allowed && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => decline(item)}>
              <X size={14} aria-hidden="true" /> Decline
            </button>
          )}
        </div>
      )}
      {isProposal(item) && status !== "pending" && (
        <p className={`mt-1.5 text-[13px] ${status === "approved" ? "text-success" : "text-base-content/70"}`}>
          {status === "approved" ? "Approved" : "Declined"} by {item.decidedBy}
        </p>
      )}
    </div>
  );
}

/** The whole message is shown before approval. Sending always happens in the person's own mail app. */
function Message({ to, subject, body, approved }: { to: string; subject: string; body: string; approved: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 max-w-xl rounded-box bg-base-content/5 p-4 text-[13px]">
      <p className="text-base-content/70">To {to || "a client with no email saved"}</p>
      <p className="mb-3 font-medium">{subject}</p>
      <p className="whitespace-pre-wrap leading-relaxed text-base-content/80">{body}</p>
      {approved && (
        <div className="mt-4 flex gap-2">
          {to && (
            <a className="btn btn-primary btn-sm" href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
              Open in mail app
            </a>
          )}
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            onClick={() => navigator.clipboard.writeText(body).then(() => setCopied(true), () => setCopied(false))}
          >
            {copied ? "Copied" : "Copy text"}
          </button>
        </div>
      )}
    </div>
  );
}
