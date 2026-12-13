import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { ThemeToggle } from "@/components/display-controls";

const WORD = "font-medium text-base-content/75 underline-offset-8 hover:text-base-content hover:underline";

/** Public navigation. Product, Features and Pricing are sections of the landing page. */
export function SiteNav() {
  return (
    <header className="sticky top-0 z-20 border-b border-base-300 bg-base-100">
      <a href="#top" className="btn btn-primary btn-sm absolute left-4 top-3 z-10 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <div className="mx-auto flex h-16 max-w-[1344px] items-center gap-8 px-4 text-[15px] md:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-3 text-lg font-semibold tracking-tight text-base-content no-underline" aria-label="INHALT home">
          <BrandMark size={32} /> INHALT
        </Link>
        <nav aria-label="Site" className="hidden gap-7 md:flex">
          <Link href="/#product" className={WORD}>Product</Link>
          <Link href="/#features" className={WORD}>Features</Link>
          <Link href="/#pricing" className={WORD}>Pricing</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:gap-5">
          <ThemeToggle />
          <Link href="/signin" className={`hidden md:inline ${WORD}`}>Sign in</Link>
          <Link href="/studio" className="btn btn-primary h-11">Open the demo</Link>
        </div>
      </div>
    </header>
  );
}
