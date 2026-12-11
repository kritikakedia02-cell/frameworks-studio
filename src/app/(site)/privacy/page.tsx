import type { Metadata } from "next";
import Link from "next/link";
import { SlateStripe } from "@/components/brand";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export const metadata: Metadata = { title: "Privacy · Creative Studio OS" };

/** Placeholder: no content exists yet, and none is invented. */
export default function PrivacyPage() {
  return (
    <div className="site">
      <SlateStripe />
      <SiteNav />
      <main className="site-section site-placeholder">
        <div className="eyebrow">Coming soon</div>
        <h1>Privacy</h1>
        <p className="muted">The privacy policy will be published here before launch. This prototype stores its demo data only in your browser.</p>
        <Link href="/" className="button">Back to home</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
