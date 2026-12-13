"use client";

import { usePhoneFrame } from "@/lib/display";
import { AiProvider } from "@/lib/ai/store";
import { SessionProvider, useSession } from "@/lib/session";
import { StoreProvider } from "@/lib/store";
import { PhoneFrame, ReportScreen } from "./phone-frame";
import { ShellNav } from "./shell-nav";

/** Everything below is keyed by organisation: switching remounts it, so no state carries over. */
function Organisation({ children }: { children: React.ReactNode }) {
  const { org } = useSession();
  return (
    <StoreProvider key={org.id}>
      <AiProvider>
        <ShellNav />
        <main className="min-w-0 px-4 pb-20 pt-8 app:pb-28 lg:px-8 lg:pt-12">{children}</main>
      </AiProvider>
    </StoreProvider>
  );
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  if (usePhoneFrame()) return <PhoneFrame />;
  return (
    <div className="min-h-screen bg-base-100 text-base-content">
      <ReportScreen />
      <SessionProvider>
        <Organisation>{children}</Organisation>
      </SessionProvider>
    </div>
  );
}
