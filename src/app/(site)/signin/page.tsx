import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clapperboard, Users, Wallet } from "lucide-react";
import { BrandMark } from "@/components/brand";

export const metadata: Metadata = { title: "Sign in · Creative Studio OS" };

/**
 * Demo sign-in. The prototype has no accounts, so there is no email or password to collect:
 * a form that pretends to check credentials would mislead. One button opens the demo studio.
 */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const starting = (await searchParams).start !== undefined;
  return (
    <div className="grid min-h-screen bg-base-100 md:grid-cols-[1.1fr_1fr]">
      <aside className="relative min-h-56 overflow-hidden">
        <Image src="/hero.jpg" alt="" fill priority sizes="50vw" className="object-cover object-[65%_45%]" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(13,14,16,0.92)_0%,rgba(13,14,16,0.35)_55%,rgba(13,14,16,0.55)_100%)]" aria-hidden="true" />
        <div className="absolute inset-x-6 bottom-6 md:inset-x-12 md:bottom-12">
          <div className="eyebrow text-primary">Creative Studio OS</div>
          <p className="mt-2 text-[22px] font-bold tracking-tight md:text-[30px]">Creative work. Operational clarity.</p>
        </div>
      </aside>

      <main className="flex flex-col gap-8 bg-base-200 px-4 pb-6 md:border-l md:border-base-300 md:px-16">
        <div className="stripe -mx-4 h-1.5 md:-mx-16" aria-hidden="true" />
        <Link href="/" className="flex items-center gap-3 text-base-content no-underline">
          <BrandMark size={32} />
          <span className="flex flex-col">
            <span className="font-bold tracking-tight">FrameWorks Studio</span>
            <span className="font-mono text-[11px] tracking-wide text-base-content/60">Creative Studio OS</span>
          </span>
        </Link>

        <div className="my-auto flex max-w-[440px] flex-col gap-4">
          <div className="eyebrow">{starting ? "Get started" : "Sign in"}</div>
          <h1 className="text-[32px] font-extrabold tracking-tight">{starting ? "Start with the demo studio" : "Sign in to your studio"}</h1>
          <p className="text-base-content/60">
            This prototype has no accounts. Open the FrameWorks Studio demo workspace to try every screen with sample productions,
            including Urban Plant&apos;s Monthly Video Production.
          </p>

          <div className="card card-border flex-row gap-3 border-base-300 bg-base-100 p-4">
            <BrandMark size={40} />
            <div>
              <div className="font-semibold">FrameWorks Studio</div>
              <div className="text-xs text-base-content/60">Demo workspace</div>
              <div className="mt-2 flex flex-wrap gap-3 text-[12.5px] text-base-content/60">
                <span className="inline-flex items-center gap-1"><Clapperboard size={13} strokeWidth={2} aria-hidden="true" /> 6 productions</span>
                <span className="inline-flex items-center gap-1"><Users size={13} strokeWidth={2} aria-hidden="true" /> 9 crew · 8 kit</span>
                <span className="inline-flex items-center gap-1"><Wallet size={13} strokeWidth={2} aria-hidden="true" /> Live financials</span>
              </div>
            </div>
          </div>

          <Link href="/studio" className="btn btn-primary btn-lg">
            Enter demo workspace <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
          <p className="text-xs text-base-content/60">
            Changes you make are saved in this browser only. Use Reset demo data in the app to start again.
          </p>
        </div>

        <Link href="/" className="link-hover text-xs text-base-content/60">← Back to the website</Link>
      </main>
    </div>
  );
}
