"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useAi } from "@/lib/ai/store";
import { useStore } from "@/lib/store";
import { CommandBox } from "./command-box";
import { RunView } from "./run-view";

/** The command box on every screen (Cmd or Ctrl + K). On a project page it speaks to that workspace's agent. */
export function AskAnywhere() {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const { db } = useStore();
  const { ai, ask } = useAi();
  const [runId, setRunId] = useState<string | null>(null);
  const project = db.projects.find((p) => pathname === `/projects/${p.id}`);
  const run = ai.runs.find((r) => r.id === runId);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const close = () => dialog.current?.close();
  const send = (command: string) =>
    void ask(command, project?.id ?? null).then((result) => {
      setRunId(result?.id ?? null);
      if (result?.answer.startsWith("Opening ")) close();
    });

  return (
    <>
      <button type="button" className="btn btn-neutral btn-sm gap-3" onClick={() => dialog.current?.showModal()}>
        Ask <kbd className="hidden font-mono text-[11px] text-base-content/50 sm:inline">⌘K</kbd>
      </button>
      <dialog ref={dialog} aria-label="Ask the studio" className="modal items-start pt-[10vh]">
        <div className="modal-box max-h-[78vh] max-w-2xl bg-base-100 p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] text-base-content/60">{project ? `${project.client.name} workspace` : "Whole studio"}</p>
            <button type="button" className="btn btn-ghost btn-circle btn-xs" aria-label="Close" onClick={close}><X size={14} aria-hidden="true" /></button>
          </div>
          <CommandBox onAsk={send} label="Ask the studio" placeholder={project ? `Ask about ${project.client.name}` : "Ask, or hand over some work"} autoFocus />
          {run && <div className="mt-6" aria-live="polite"><RunView run={run} onAsk={send} onNavigate={close} /></div>}
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" tabIndex={-1}>Close</button></form>
      </dialog>
    </>
  );
}
