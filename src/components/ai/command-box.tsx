"use client";

import { useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useAi } from "@/lib/ai/store";

/** The one input of the app: ask a question or hand over work. `scope` is the workspace it belongs to. */
export function CommandBox({
  onAsk,
  label,
  placeholder,
  autoFocus = false,
  large = false,
}: {
  onAsk: (command: string) => void;
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  large?: boolean;
}) {
  const { busy } = useAi();
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    onAsk(text);
    setText("");
    input.current?.focus();
  }

  return (
    <form
      onSubmit={submit}
      className={`flex items-center gap-2 rounded-full border border-base-content/20 bg-base-200 transition-[border-color,box-shadow] duration-200 focus-within:border-primary/60 focus-within:shadow-[0_0_0_4px_rgb(173_79_38/0.12)] ${large ? "py-2 pl-6 pr-2" : "py-1 pl-4 pr-1"}`}
    >
      <input
        ref={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={label}
        placeholder={placeholder}
        maxLength={600}
        autoComplete="off"
        autoFocus={autoFocus}
        className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-base-content/70 ${large ? "h-11 text-base md:text-lg" : "h-9 text-base md:text-sm"}`}
      />
      <button type="submit" aria-label="Ask" disabled={busy !== null || !text.trim()} className={`btn btn-primary btn-circle ${large ? "" : "btn-sm"}`}>
        {busy ? <span className="loading loading-spinner loading-xs" aria-hidden="true" /> : <ArrowUp size={large ? 20 : 16} aria-hidden="true" />}
      </button>
    </form>
  );
}
