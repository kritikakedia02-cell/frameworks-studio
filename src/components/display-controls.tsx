"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { promptInstall, useCanInstall, useTheme, useView } from "@/lib/display";

function Choice<T extends string>({ label, hideLabel = false, value, options, onChange }: { label: string; hideLabel?: boolean; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="flex items-center justify-between gap-3 text-[13px]">
      <legend className={hideLabel ? "sr-only" : "float-left text-base-content/70"}>{label}</legend>
      <div className="flex rounded-full bg-base-content/10 p-0.5">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
            className={`min-w-[68px] cursor-pointer rounded-full px-3 py-1.5 ${o.value === value ? "bg-base-100 font-medium text-base-content shadow-sm" : "text-base-content/70 hover:text-base-content"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Website or mobile. In the header on a computer, in the account menu on smaller screens. */
export function ViewSwitch() {
  const [view, setView] = useView();
  return <Choice label="View" hideLabel value={view} onChange={setView} options={[{ value: "website", label: "Website" }, { value: "app", label: "Mobile" }]} />;
}

/** Theme, view and install, for the account menu. */
export function DisplaySettings() {
  const [theme, setTheme] = useTheme();
  const canInstall = useCanInstall();
  const [hint, setHint] = useState(false);
  return (
    <div className="flex flex-col gap-3 border-t border-base-content/10 pt-4">
      <Choice label="Theme" value={theme} onChange={setTheme} options={[{ value: "paper", label: "Light" }, { value: "ink", label: "Dark" }]} />
      <div className="flex items-center justify-between text-[13px] text-base-content/70 xl:hidden">
        <span aria-hidden="true">View</span> <ViewSwitch />
      </div>
      {canInstall && <button type="button" className="btn btn-neutral btn-sm" onClick={() => setHint(!promptInstall())}>Install INHALT</button>}
      {hint && (
        <p className="text-[13px] text-base-content/70" role="status">
          Use your browser&apos;s own menu. Chrome or Edge: Install INHALT. Safari on iPhone: Share, then Add to Home Screen. Safari on Mac: File, then Add to Dock.
        </p>
      )}
    </div>
  );
}

/** One button for the public pages. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === "ink";
  return (
    <button type="button" className={`btn btn-ghost btn-circle size-11 ${className}`} aria-label={dark ? "Use the light theme" : "Use the dark theme"} onClick={() => setTheme(dark ? "paper" : "ink")}>
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
