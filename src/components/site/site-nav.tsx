import Link from "next/link";
import { BrandMark } from "@/components/brand";

/** Public navigation. Product, Features and Pricing are sections of the landing page. */
export function SiteNav() {
  return (
    <header className="site-nav">
      <Link href="/" className="site-brand" aria-label="FrameWorks Studio home">
        <BrandMark size={32} />
        <span>
          <span className="site-brand-name">FrameWorks Studio</span>
          <span className="site-brand-product">Creative Studio OS</span>
        </span>
      </Link>
      <nav aria-label="Site" className="site-links">
        <Link href="/#product">Product</Link>
        <Link href="/#features">Features</Link>
        <Link href="/#pricing">Pricing</Link>
      </nav>
      <div className="site-actions">
        <Link href="/signin" className="site-signin">Sign in</Link>
        <Link href="/signin?start=1" className="button primary">Get started</Link>
      </div>
    </header>
  );
}
