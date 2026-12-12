import Link from "next/link";
import { BrandMark } from "@/components/brand";

/** Public navigation on daisyUI navbar. Product, Features and Pricing are sections of the landing page. */
export function SiteNav() {
  return (
    <header className="navbar sticky top-0 z-20 gap-5 border-b border-base-300 bg-base-100/85 px-4 backdrop-blur md:px-8">
      <Link href="/" className="flex items-center gap-3 text-base-content no-underline" aria-label="FrameWorks Studio home">
        <BrandMark size={32} />
        <span className="flex flex-col">
          <span className="font-bold tracking-tight">FrameWorks Studio</span>
          <span className="font-mono text-[11px] tracking-wide text-base-content/60">Creative Studio OS</span>
        </span>
      </Link>
      <nav aria-label="Site" className="ml-4 hidden gap-5 md:flex">
        <Link href="/#product" className="font-medium text-base-content/60 hover:text-base-content">Product</Link>
        <Link href="/#features" className="font-medium text-base-content/60 hover:text-base-content">Features</Link>
        <Link href="/#pricing" className="font-medium text-base-content/60 hover:text-base-content">Pricing</Link>
      </nav>
      <div className="ml-auto flex items-center gap-4">
        <Link href="/signin" className="hidden font-medium text-base-content/60 hover:text-base-content md:inline">Sign in</Link>
        <Link href="/signin?start=1" className="btn btn-primary btn-sm">Get started</Link>
      </div>
    </header>
  );
}
