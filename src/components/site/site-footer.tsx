import Link from "next/link";
import { BrandMark } from "@/components/brand";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-18 grid max-w-[1200px] gap-4 border-t border-base-300 px-4 py-6 md:grid-cols-[1fr_auto] md:px-8">
      <div className="flex items-center gap-3">
        <BrandMark size={28} />
        <div>
          <div className="font-bold tracking-tight">FrameWorks Studio</div>
          <div className="text-xs text-base-content/60">Creative Studio OS · Creative work. Operational clarity.</div>
        </div>
      </div>
      <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-base-content/60">
        <Link href="/#product" className="link-hover">Product</Link>
        <Link href="/#features" className="link-hover">Features</Link>
        <Link href="/#pricing" className="link-hover">Pricing</Link>
        <Link href="/contact" className="link-hover">Contact</Link>
        <Link href="/privacy" className="link-hover">Privacy</Link>
        <Link href="/terms" className="link-hover">Terms</Link>
      </nav>
      <p className="text-xs text-base-content/60 md:col-span-2">
        Prototype. Hero photo by{" "}
        <a href="https://unsplash.com/@jakobowens1" target="_blank" rel="noreferrer" className="link">Jakob Owens</a> on{" "}
        <a href="https://unsplash.com/photos/a-group-of-people-standing-around-a-camera-set-up-xKfS7Hll0Ck" target="_blank" rel="noreferrer" className="link">Unsplash</a>.
      </p>
    </footer>
  );
}
