import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clapperboard, Users, Wallet } from "lucide-react";
import { BrandMark, SlateStripe } from "@/components/brand";

export const metadata: Metadata = { title: "Sign in · Creative Studio OS" };

/**
 * Demo sign-in. The prototype has no accounts, so there is no email or password to collect:
 * a form that pretends to check credentials would mislead. One button opens the demo studio.
 */
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const starting = (await searchParams).start !== undefined;
  return (
    <div className="signin">
      <aside className="signin-visual">
        <Image src="/hero.jpg" alt="" fill priority sizes="50vw" className="site-hero-photo" />
        <div className="signin-shade" aria-hidden="true" />
        <div className="signin-quote">
          <div className="eyebrow">Creative Studio OS</div>
          <p>Creative work. Operational clarity.</p>
        </div>
      </aside>

      <main className="signin-panel">
        <SlateStripe />
        <Link href="/" className="site-brand">
          <BrandMark size={32} />
          <span>
            <span className="site-brand-name">FrameWorks Studio</span>
            <span className="site-brand-product">Creative Studio OS</span>
          </span>
        </Link>

        <div className="signin-body">
          <div className="eyebrow">{starting ? "Get started" : "Sign in"}</div>
          <h1>{starting ? "Start with the demo studio" : "Sign in to your studio"}</h1>
          <p className="muted">
            This prototype has no accounts. Open the FrameWorks Studio demo workspace to try every screen with sample productions,
            including Urban Plant&apos;s Monthly Video Production.
          </p>

          <div className="workspace-tile">
            <BrandMark size={40} />
            <div>
              <div className="cell-title">FrameWorks Studio</div>
              <div className="cell-sub">Demo workspace</div>
              <div className="workspace-facts">
                <span><Clapperboard size={13} strokeWidth={2} aria-hidden="true" /> 6 productions</span>
                <span><Users size={13} strokeWidth={2} aria-hidden="true" /> 9 crew · 8 kit</span>
                <span><Wallet size={13} strokeWidth={2} aria-hidden="true" /> Live financials</span>
              </div>
            </div>
          </div>

          <Link href="/studio" className="button primary large signin-enter">
            Enter demo workspace <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
          <p className="muted small">
            Changes you make are saved in this browser only. Use Reset demo data in the app to start again.
          </p>
        </div>

        <Link href="/" className="small">← Back to the website</Link>
      </main>
    </div>
  );
}
