import type { Metadata } from "next";
import { Funnel_Display } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { Shot } from "@/components/site/shot";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

/** Headlines on this page only. Text stays in Inter, like the app. */
const display = Funnel_Display({ subsets: ["latin"], weight: ["400", "500"] });

const DESCRIPTION = "INHALT finds double bookings, late edits and thin budgets across a video studio's projects, and proposes one fix at a time for you to approve.";

export const metadata: Metadata = {
  title: "INHALT: production software for video studios",
  description: DESCRIPTION,
  openGraph: { title: "INHALT: production software for video studios", description: DESCRIPTION, type: "website" },
};

const RULES = [
  { title: "It shows its reasons", text: "Each proposal says which records it read and why it chose that date, person or amount." },
  { title: "Roles set the limits", text: "Crew never see budgets. Producers can propose an expense, and only an owner can approve it." },
  { title: "The log keeps everything", text: "Every question, proposal and approval stays in Activity, with the role that decided." },
];

/** Indicative prototype pricing. Plan limits are proposals; nothing here is billed. */
const PLANS = [
  {
    name: "Solo Studio",
    price: "₹999",
    for: "For an owner-operator running a few productions.",
    features: ["Up to 3 active projects", "Up to 10 crew, freelancers and kit items", "Projects, deliverables and shoot schedule", "Double-booking warnings", "Expense tracking and project profit"],
  },
  {
    name: "Studio Pro",
    price: "₹2,999",
    for: "For a studio with a regular crew and steady client work.",
    recommended: true,
    features: ["Up to 15 active projects", "Up to 50 crew, freelancers and kit items", "Everything in Solo Studio", "Forecast and realized financials", "Overrun breakdown by expense category"],
  },
  {
    name: "Studio Growth",
    price: "₹6,999",
    for: "For production houses running many productions at once.",
    features: ["Unlimited active projects", "Unlimited crew, freelancers and kit items", "Everything in Studio Pro"],
  },
];

const QUESTIONS = [
  { q: "Is INHALT on sale yet?", a: "No. This is a working prototype, so there are no accounts and no payments. The button opens a demo studio with sample projects." },
  { q: "Where does my data go?", a: "Into your own browser. Nothing you type in the demo is shared with other visitors, and Reset puts the sample data back. Please keep real client details out of it." },
  { q: "Can I use it as an app?", a: "Yes. On a phone, the demo can be installed with its own icon. On a computer, choose Mobile at the top of the demo to see the phone version. It still needs an internet connection." },
  { q: "Which AI model does it use?", a: "The demo answers from built-in rules and the studio's records. INHALT can also connect to a model your studio hosts." },
  { q: "Can it change a booking by itself?", a: "No. It drafts the change, checks for clashes, and waits until someone with the right role approves." },
];

/* One scale for the page: every section fills a screen on desktop and shares the same edges. */
const WRAP = "mx-auto w-full max-w-[1344px] px-4 md:px-8";
const SECTION = "scroll-mt-16 py-20 lg:flex lg:min-h-[calc(100svh-64px)] lg:flex-col lg:justify-center lg:py-24";
const H2 = `${display.className} max-w-[18ch] text-balance text-[34px] font-medium leading-[1.05] tracking-[-0.03em] lg:text-[52px]`;
const LEAD = "max-w-[46ch] text-[17px] leading-relaxed text-base-content/80 lg:text-lg";
const SHOT = "overflow-hidden rounded-box border border-base-300 bg-base-100";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-base-100 text-base-content">
      <SiteNav />
      <main id="top">
        {/* The product itself leads: the Command screen, cut by its frame. */}
        <section className="lg:h-[calc(100svh-65px)] lg:min-h-[620px]">
          <div className={`${WRAP} grid h-full gap-10 py-10 lg:grid-cols-12 lg:gap-6 lg:py-12`}>
            <div className="rise flex flex-col justify-center lg:col-span-5 lg:pr-6">
              <h1 className={`${display.className} text-balance text-[42px] font-medium leading-[1.02] tracking-[-0.04em] lg:text-[clamp(52px,4.9vw,72px)]`}>
                Production software for video studios
              </h1>
              <p className={`mt-6 ${LEAD}`}>
                INHALT reads your projects, bookings and budgets, finds what is about to go wrong, and brings you one fix at a time to approve.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/studio" className="btn btn-primary btn-lg">Open the demo</Link>
                <Link href="/#pricing" className="btn btn-neutral btn-lg">See the prices</Link>
              </div>
              <p className="mt-6 text-[15px] text-base-content/85">6 projects, 9 people and 8 kit items are loaded. No account needed.</p>
            </div>
            <div className="relative h-[430px] overflow-hidden rounded-box bg-[#d9c3a5] dark:bg-[#4a3a2b] sm:h-[560px] lg:col-span-7 lg:h-full">
              <div className="absolute bottom-0 left-5 right-0 top-5 overflow-hidden rounded-tl-box bg-base-100 shadow-[0_24px_60px_-20px_rgb(38_34_30/0.45)] sm:left-12 sm:top-12">
                <Shot name="decision" alt="The Command screen: a double booking on 15 December, with a proposed new date and an Approve button" width={1520} height={1720} sizes="(min-width: 1024px) 700px, 100vw" className="hidden h-auto w-full sm:block" />
                <Shot name="decision-phone" alt="The Command screen: a double booking on 15 December, with a proposed new date and an Approve button" width={780} height={1400} sizes="100vw" className="h-auto w-full sm:hidden" />
              </div>
            </div>
          </div>
        </section>

        <section id="product" className={SECTION}>
          <div className={`${WRAP} grid items-center gap-10 lg:grid-cols-12 lg:gap-6`}>
            <div className="flex flex-col gap-5 lg:col-span-5 lg:pr-6">
              <h2 className={H2}>Crew questions, answered from the bookings</h2>
              <p className={LEAD}>Ask who is free next week and INHALT checks every shoot, edit and review. Red marks anyone with more than one booking.</p>
            </div>
            <div className={`${SHOT} lg:col-span-7`}>
              <Shot name="crew-answer" alt="The answer to “Who is free next week?”: nobody, with each person's bookings listed" width={1760} height={1292} sizes="(min-width: 1024px) 840px, 620px" className="h-[440px] w-full object-cover object-left-top sm:h-auto" />
            </div>
          </div>
        </section>

        {/* The one scroll moment: a lens iris opens on the set. Without scroll timelines the photo simply shows. */}
        <section className="bg-[#26221e] text-[#f5f0e7]">
          <div className={`${WRAP} grid gap-10 py-20 lg:min-h-svh lg:content-center lg:gap-12 lg:py-20`}>
            <h2 className={H2}>Every change waits for your approval</h2>
            <div className="relative h-[260px] overflow-clip rounded-box bg-black/30 sm:h-[360px] lg:h-[min(46svh,460px)]">
              <Image src="/hero.jpg" alt="A crew filming an interview on a warehouse set" fill sizes="(min-width: 1344px) 1280px, 100vw" className="iris object-cover object-[60%_55%]" />
            </div>
            <ul className="grid gap-8 md:grid-cols-3 md:gap-6">
              {RULES.map((rule) => (
                <li key={rule.title}>
                  <h3 className="text-lg font-semibold">{rule.title}</h3>
                  <p className="mt-1.5 max-w-[38ch] text-base leading-relaxed text-[#f5f0e7]/80">{rule.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="features" className={`${SECTION} lg:py-8!`}>
          <div className={WRAP}>
            <div className="mb-10 grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-6">
              <h2 className={`${H2} lg:col-span-5`}>Each project opens on its own film still</h2>
              <p className={`${LEAD} lg:col-span-7`}>Below it: what is delivered, when the rest is due, and the next problem to fix.</p>
            </div>
            <div className={SHOT}>
              <Shot name="project-still" alt="The Winter Menu Campaign project for Brew & Co. Coffee, due in 17 days" width={2560} height={1216} sizes="(min-width: 1344px) 1280px, 100vw" className="h-auto w-full" />
            </div>
          </div>
        </section>

        <section className={SECTION}>
          <div className={WRAP}>
            <h2 className={`${H2} mb-10 max-w-[22ch]`}>One calendar and one budget list for the studio</h2>
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
              <div>
                <div className={SHOT}>
                  <Shot name="calendar" alt="The December calendar, with two clashing shoots outlined in red on the 15th" width={1968} height={1328} sizes="(min-width: 1024px) 630px, 100vw" className="h-[340px] w-full object-cover object-left-top sm:h-auto" />
                </div>
                <h3 className="mt-5 text-lg font-semibold">Spots clashing shoots</h3>
                <p className="mt-1.5 max-w-[52ch] text-base leading-relaxed text-base-content/80">Two shoots that need the same camera or person on one day get a red outline.</p>
              </div>
              <div>
                <div className={SHOT}>
                  <Shot name="budgets" alt="Signed value, spend and expected profit, with the budget used by each project" width={1968} height={1328} sizes="(min-width: 1024px) 630px, 100vw" className="h-auto w-full" />
                </div>
                <h3 className="mt-5 text-lg font-semibold">Ranks projects by budget used</h3>
                <p className="mt-1.5 max-w-[52ch] text-base leading-relaxed text-base-content/80">The project closest to its limit comes first, and one that has gone over turns red.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className={`${SECTION} bg-base-200`}>
          <div className={WRAP}>
            <div className="mb-10 grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-6">
              <h2 className={`${H2} lg:col-span-5`}>Proposed monthly prices</h2>
              <p className={`${LEAD} lg:col-span-7`}>INHALT is a prototype. These prices and limits are proposals, and nothing is billed.</p>
            </div>
            <div className="grid gap-5 md:grid-cols-3 md:gap-6">
              {PLANS.map((plan) => (
                <article key={plan.name} className={`flex flex-col gap-5 rounded-box border p-7 ${plan.recommended ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100"}`}>
                  <h3 className="flex items-center justify-between gap-3 text-lg font-semibold">
                    {plan.name} {plan.recommended && <span className="text-[13px] font-medium">Recommended</span>}
                  </h3>
                  <p className="text-base leading-relaxed opacity-80 lg:min-h-[3.3em]">{plan.for}</p>
                  <p><span className={`${display.className} text-[42px] tracking-[-0.03em]`}>{plan.price}</span> <span className="opacity-80">a month</span></p>
                  <ul className="flex flex-col gap-2.5 text-[15px]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5"><Check size={16} className="mt-0.5 flex-none" aria-hidden="true" /> {f}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={SECTION}>
          <div className={`${WRAP} grid gap-10 lg:grid-cols-12 lg:gap-6`}>
            <h2 className={`${H2} lg:col-span-5`}>Questions about the demo</h2>
            <dl className="flex flex-col gap-8 lg:col-span-7">
              {QUESTIONS.map((x) => (
                <div key={x.q}>
                  <dt className="text-xl font-semibold tracking-tight">{x.q}</dt>
                  <dd className="mt-2 max-w-[62ch] text-base leading-relaxed text-base-content/80">{x.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <section className="flex flex-col justify-end gap-16 lg:min-h-[calc(100svh-64px)]">
        <div className={`${WRAP} flex flex-1 flex-col justify-center gap-8 pt-16`}>
          <h2 className={`${display.className} max-w-[14ch] text-balance text-[44px] font-medium leading-[1] tracking-[-0.04em] lg:text-[88px]`}>Try it on a studio with a double booking</h2>
          <p className={LEAD}>Kabir Singh and the FX6 are promised to two shoots on 15 December. The fix is ready for you to approve.</p>
          <div><Link href="/studio" className="btn btn-primary btn-lg w-full sm:w-auto">Open the demo</Link></div>
        </div>
        <SiteFooter />
      </section>
    </div>
  );
}
