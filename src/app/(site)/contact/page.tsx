import type { Metadata } from "next";
import Link from "next/link";
import { SlateStripe } from "@/components/brand";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export const metadata: Metadata = { title: "Contact · INHALT" };

/** Placeholder: no content exists yet, and none is invented. */
export default function ContactPage() {
  return (
    <div className="min-h-screen bg-base-100 text-base-content">
      <SlateStripe />
      <SiteNav />
      <main className="mx-auto flex min-h-[50vh] max-w-[1344px] flex-col items-start gap-3 px-4 pt-16 md:px-8 md:pt-22">
        <div className="eyebrow">Coming soon</div>
        <h1 className="text-[40px] font-medium tracking-[-0.03em]">Contact</h1>
        <p className="text-base text-base-content/80">Contact details for INHALT will be published here.</p>
        <Link href="/" className="btn btn-neutral border-base-300">Back to home</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
