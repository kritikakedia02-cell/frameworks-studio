"use client";

import { useSyncExternalStore } from "react";

/*
 * How INHALT looks in this browser: light or dark, website or mobile ("app"). Both live on <html> as data
 * attributes, so CSS does the rest. DISPLAY_SCRIPT (display-script.ts) sets them before the first paint.
 */

export type Theme = "paper" | "ink";
export type View = "website" | "app";

const CHANGED = "inhalt-display";
const THEME_COLOR: Record<Theme, string> = { paper: "#f5f0e7", ink: "#1b1815" };

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}
declare global {
  interface Window {
    inhaltInstall?: InstallPrompt | null;
  }
}

const WIDE = "(min-width: 768px)";

function apply(key: "theme" | "view", value: string) {
  document.documentElement.dataset[key] = value;
  if (key === "theme") document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[value as Theme]);
}

function subscribe(onChange: () => void) {
  // Fires when another tab, or the phone screen inside this page, saves a choice.
  function onStorage(e: StorageEvent) {
    if (e.key === "inhalt-theme") apply("theme", e.newValue === "ink" ? "ink" : "paper");
    else if (e.key === "inhalt-view") apply("view", e.newValue === "app" ? "app" : "website");
    else return;
    onChange();
  }
  const wide = window.matchMedia(WIDE);
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onStorage);
  wide.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onStorage);
    wide.removeEventListener("change", onChange);
  };
}

function save(key: "theme" | "view", value: string) {
  apply(key, value);
  try {
    localStorage.setItem(`inhalt-${key}`, value);
  } catch {
    // Private windows can refuse storage. The choice still holds for this tab.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore<Theme>(subscribe, () => (document.documentElement.dataset.theme === "ink" ? "ink" : "paper"), () => "paper");
  return [theme, (next) => save("theme", next)];
}

export function useView(): [View, (view: View) => void] {
  const view = useSyncExternalStore<View>(subscribe, () => (document.documentElement.dataset.view === "app" ? "app" : "website"), () => "website");
  return [view, (next) => save("view", next)];
}

/** True when this page is the phone screen inside PhoneFrame. */
const inPhone = () => window.self !== window.top;

/** True when mobile view needs a phone drawn around it: a wide window that is not itself the phone screen. */
export function usePhoneFrame(): boolean {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.view === "app" && !inPhone() && window.matchMedia(WIDE).matches, () => false);
}

/** False when INHALT is already installed, or is the phone screen, where browsers do not offer it. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribe, () => !inPhone() && !window.matchMedia("(display-mode: standalone)").matches, () => false);
}

/** Shows the browser's own install dialog. False when this browser does not offer one. */
export function promptInstall(): boolean {
  const offer = window.inhaltInstall;
  if (!offer) return false;
  window.inhaltInstall = null; // A prompt can be used once.
  void offer.prompt();
  return true;
}
