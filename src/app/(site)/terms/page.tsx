import type { Metadata } from "next";
import Link from "next/link";
import { SlateStripe } from "@/components/brand";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export const metadata: Metadata = { title: "Terms · Creative Studio OS" };

/** Placeholder: no content exists yet, and none is invented. */
export default function TermsPage() {
  return (
    <div className="site">
      <SlateStripe />
      <SiteNav />
      <main className="site-section site-placeholder">
        <div className="eyebrow">Coming soon</div>
        <h1>Terms</h1>
        <p className="muted">The terms of service will be published here before launch.</p>
        <Link href="/" className="button">Back to home</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
