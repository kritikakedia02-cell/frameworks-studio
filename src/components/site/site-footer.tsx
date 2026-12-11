import Link from "next/link";
import { BrandMark } from "@/components/brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-brand">
        <BrandMark size={28} />
        <div>
          <div className="site-brand-name">FrameWorks Studio</div>
          <div className="muted small">Creative Studio OS · Creative work. Operational clarity.</div>
        </div>
      </div>
      <nav aria-label="Footer" className="site-footer-links">
        <Link href="/#product">Product</Link>
        <Link href="/#features">Features</Link>
        <Link href="/#pricing">Pricing</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
      <p className="muted small site-credit">
        Prototype. Hero photo by{" "}
        <a href="https://unsplash.com/@jakobowens1" target="_blank" rel="noreferrer">Jakob Owens</a> on{" "}
        <a href="https://unsplash.com/photos/a-group-of-people-standing-around-a-camera-set-up-xKfS7Hll0Ck" target="_blank" rel="noreferrer">Unsplash</a>.
      </p>
    </footer>
  );
}
