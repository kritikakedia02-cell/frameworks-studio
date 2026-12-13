"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./brand";
import { ThemeToggle, ViewSwitch } from "./display-controls";

const SCREEN = "inhalt-screen";

/**
 * Mobile view on a computer: the real app in a phone-sized iframe (a page inside the page), so it
 * gets the phone layout. The address bar follows the phone, so leaving this view keeps the same screen.
 */
export function PhoneFrame() {
  const router = useRouter();
  const pathname = usePathname();
  const [start] = useState(pathname);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== SCREEN) return;
      if (e.data.path !== location.pathname) router.replace(e.data.path, { scroll: false });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  return (
    <div className="flex h-dvh flex-col bg-base-300">
      <header className="flex items-center justify-between px-6 py-3">
        <span className="flex w-40 items-center gap-2.5 font-medium tracking-tight"><BrandMark size={28} /> INHALT</span>
        <ViewSwitch />
        <span className="flex w-40 justify-end"><ThemeToggle /></span>
      </header>
      <main className="flex min-h-0 flex-1 justify-center px-4 pb-6">
        <div className="flex h-full max-h-[868px] flex-col rounded-[48px] bg-[#14110f] p-3 shadow-2xl">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[36px] bg-base-100">
            <div className="flex h-8 shrink-0 items-center justify-center" aria-hidden="true">
              <span className="h-4 w-20 rounded-full bg-[#14110f]" />
            </div>
            <iframe ref={frame} src={start} title="INHALT on a phone" className="min-h-0 w-[390px] flex-1" />
          </div>
        </div>
      </main>
    </div>
  );
}

/** Inside the phone: tells the page around it which screen is open. */
export function ReportScreen() {
  const path = usePathname();
  useEffect(() => {
    if (window.parent !== window) window.parent.postMessage({ type: SCREEN, path }, location.origin);
  }, [path]);
  return null;
}
