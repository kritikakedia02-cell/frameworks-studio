import Link from "next/link";
import { BrandMark } from "@/components/brand";

const LINKS = [["/#product", "Product"], ["/#features", "Features"], ["/#pricing", "Pricing"], ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]];

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1344px] px-4 pb-8 md:px-8">
      <div className="flex flex-col gap-6 border-t border-base-300 pt-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 text-lg font-semibold tracking-tight">
          <BrandMark size={28} /> INHALT
        </div>
        <nav aria-label="Footer" className="grid grid-cols-3 gap-x-7 text-[15px] text-base-content/75 md:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="flex min-h-11 items-center underline-offset-4 hover:text-base-content hover:underline">{label}</Link>
          ))}
        </nav>
      </div>
      <p className="mt-4 text-[13px] text-base-content/75">
        Prototype. Photographs via <a href="https://unsplash.com/license" target="_blank" rel="noreferrer" className="link">Unsplash</a>. Set photo by{" "}
        <a href="https://unsplash.com/photos/a-group-of-people-standing-around-a-camera-set-up-xKfS7Hll0Ck" target="_blank" rel="noreferrer" className="link">Jakob Owens</a>.
      </p>
    </footer>
  );
}
