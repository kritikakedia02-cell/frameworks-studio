import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  CalendarRange,
  Clapperboard,
  Film,
  FolderKanban,
  ListChecks,
  MessagesSquare,
  Receipt,
  Users,
  Video,
  Wallet,
  Check,
} from "lucide-react";
import { SlateStripe } from "@/components/brand";
import { Showcase } from "@/components/site/showcase";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export const metadata: Metadata = {
  title: "Creative Studio OS · Run your studio, not the chaos behind it",
  description: "Manage projects, people, production schedules and profitability, all from one workspace. Built for video production studios.",
};

const PROBLEMS = [
  { icon: MessagesSquare, title: "Projects scattered across tools", text: "Briefs in email, updates in WhatsApp, plans in a diary. Nobody sees the whole production." },
  { icon: ListChecks, title: "Deliverables slip through", text: "Which cut went to the client? What did they change? Commitments are hard to track." },
  { icon: CalendarRange, title: "Crew and kit double-booked", text: "The same camera operator or camera kit promised to two shoots on the same day." },
  { icon: Receipt, title: "Profit worked out by hand", text: "Expenses on paper and in spreadsheets, so a project's real margin shows up too late." },
];

const CAPABILITIES = [
  { icon: FolderKanban, title: "Project management", text: "Manage client projects, scope, timelines and commitments." },
  { icon: Film, title: "Deliverable tracking", text: "Track every video from production to client approval and final delivery." },
  { icon: Users, title: "Studio operations", text: "Coordinate crew, freelancers, equipment and shoot schedules." },
  { icon: Wallet, title: "Financial visibility", text: "Track production expenses, budgets and project profitability." },
];

const STEPS = [
  { title: "Client commitment", text: "Contract value, scope and deadline, captured once." },
  { title: "Project setup", text: "Deliverables, owners and due dates." },
  { title: "Resource allocation", text: "Crew, freelancers and kit, with double-booking warnings." },
  { title: "Production", text: "Shoot days on the calendar; work moves through its stages." },
  { title: "Deliverables", text: "Client review, revision rounds and sign-off." },
  { title: "Financial reconciliation", text: "Spend against budget; forecast and realized profit." },
];

const AUDIENCES = [
  { icon: Video, title: "Video production houses", text: "Brand films, product videos and social content for clients." },
  { icon: Clapperboard, title: "Creative production studios", text: "Teams that shoot, edit and deliver under one roof." },
  { icon: Film, title: "Commercial video teams", text: "Campaign shoots with fixed deadlines and client approvals." },
  { icon: Building2, title: "Small-to-mid-sized businesses", text: "Studios that have outgrown chat groups and spreadsheets." },
];

/** Indicative prototype pricing. Plan limits are proposals; nothing here is billed. */
const PLANS = [
  {
    name: "Solo Studio",
    price: "₹999",
    for: "For an owner-operator running a few productions.",
    features: [
      "Up to 3 active projects",
      "Up to 10 crew, freelancers and kit items",
      "Projects, deliverables and shoot schedule",
      "Double-booking warnings",
      "Expense tracking and project profit",
    ],
  },
  {
    name: "Studio Pro",
    price: "₹2,999",
    for: "For a studio with a regular crew and steady client work.",
    recommended: true,
    features: [
      "Up to 15 active projects",
      "Up to 50 crew, freelancers and kit items",
      "Everything in Solo Studio",
      "Studio Overview control centre",
      "Forecast and realized financials",
      "Overrun breakdown by expense category",
    ],
  },
  {
    name: "Studio Growth",
    price: "₹6,999",
    for: "For production houses running many productions at once.",
    features: ["Unlimited active projects", "Unlimited crew, freelancers and kit items", "Everything in Studio Pro"],
  },
];

/* Section and card recipes for the public site, on the same theme as the app. */
const SECTION = "mx-auto max-w-[1200px] px-4 pt-16 md:px-8 md:pt-22";
const SECTION_HEAD = "mb-6 flex flex-wrap items-baseline gap-3";
const SECTION_NUM = "font-mono text-[13px] font-semibold text-primary";
const SECTION_TITLE = "max-w-3xl text-[25px] font-bold leading-tight tracking-tight md:text-[32px]";
const SITE_CARD = "card gap-2 border border-base-300 bg-base-200 p-6";
const SITE_CARD_TITLE = "mt-2 text-base font-semibold";
const VIEWFINDER = "absolute hidden size-7 border-base-content/55 md:block";

function SectionHead({ num, title, children }: { num: string; title: string; children?: React.ReactNode }) {
  return (
    <div className={SECTION_HEAD}>
      <span className={SECTION_NUM}>{num}</span>
      <h2 className={SECTION_TITLE}>{title}</h2>
      {children}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-base-100">
      <SlateStripe />
      <SiteNav />

      {/* A. Hero: the set photo under a deep-black shade, darkest where the headline sits. */}
      <section className="relative flex min-h-[560px] items-center overflow-hidden border-b border-base-300 md:min-h-[640px]">
        <Image
          src="/hero.jpg"
          alt="A crew filming a commercial interview on a warehouse set"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[65%_45%]"
        />
        <div
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(13,14,16,0.96)_0%,rgba(13,14,16,0.86)_38%,rgba(13,14,16,0.35)_70%,rgba(13,14,16,0.55)_100%),linear-gradient(0deg,rgba(13,14,16,0.9)_0%,transparent_35%)]"
          aria-hidden="true"
        />
        <span className={`${VIEWFINDER} left-7 top-7 border-l-2 border-t-2`} aria-hidden="true" />
        <span className={`${VIEWFINDER} right-7 top-7 border-r-2 border-t-2`} aria-hidden="true" />
        <span className={`${VIEWFINDER} bottom-7 left-7 border-b-2 border-l-2`} aria-hidden="true" />
        <span className={`${VIEWFINDER} bottom-7 right-7 border-b-2 border-r-2`} aria-hidden="true" />
        <div className="relative flex max-w-[640px] flex-col gap-4 px-5 py-8 md:px-18">
          <div className="eyebrow text-primary">Creative work. Operational clarity.</div>
          <h1 className="text-[38px] font-extrabold leading-[1.02] tracking-[-0.035em] md:text-[58px]">Run your studio. Not the chaos behind it.</h1>
          <p className="max-w-[520px] text-base text-base-content/85 md:text-lg">
            Manage projects, people, production schedules and profitability — all from one workspace.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/signin?start=1" className="btn btn-primary btn-lg">Get started</Link>
            <Link href="/#product" className="btn btn-neutral btn-lg border-base-300">Explore platform</Link>
          </div>
        </div>
      </section>

      {/* C. Problem */}
      <section className={SECTION}>
        <SectionHead num="01" title="Great production needs more than great creativity." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROBLEMS.map(({ icon: Glyph, title, text }) => (
            <article key={title} className={SITE_CARD}>
              <Glyph size={20} strokeWidth={1.75} className="text-warning" aria-hidden="true" />
              <h3 className={SITE_CARD_TITLE}>{title}</h3>
              <p className="text-base-content/60">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* D. Solution */}
      <section className={SECTION} id="features">
        <SectionHead num="02" title="Everything happening behind the scenes. In one place." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ icon: Glyph, title, text }) => (
            <article key={title} className={`${SITE_CARD} border-t-2 border-t-primary`}>
              <span className="grid size-10 place-items-center rounded-field bg-primary/10 text-primary" aria-hidden="true">
                <Glyph size={20} strokeWidth={1.75} />
              </span>
              <h3 className={SITE_CARD_TITLE}>{title}</h3>
              <p className="text-base-content/60">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* E. How it works: daisyUI steps, horizontal on desktop and vertical on small screens. */}
      <section className={SECTION}>
        <SectionHead num="03" title="How it works">
          <span className="text-base-content/60">One connected flow, from the client&apos;s yes to the final margin.</span>
        </SectionHead>
        <ol className="steps steps-vertical w-full lg:steps-horizontal">
          {STEPS.map((step, i) => (
            <li key={step.title} className="step step-primary" data-content={String(i + 1).padStart(2, "0")}>
              <div className="py-2 text-left lg:px-2 lg:text-center">
                <h3 className="text-[14.5px] font-semibold">{step.title}</h3>
                <p className="text-[13px] text-base-content/60">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* F. Product showcase */}
      <section className={SECTION} id="product">
        <SectionHead num="04" title="The working product">
          <span className="text-base-content/60">Real screens from the prototype, with its demo studio data.</span>
        </SectionHead>
        <Showcase />
      </section>

      {/* G. Who it's for */}
      <section className={SECTION}>
        <SectionHead num="05" title="Built for the people who make the work" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map(({ icon: Glyph, title, text }) => (
            <article key={title} className={SITE_CARD}>
              <Glyph size={20} strokeWidth={1.75} className="text-success" aria-hidden="true" />
              <h3 className={SITE_CARD_TITLE}>{title}</h3>
              <p className="text-base-content/60">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* H. Pricing */}
      <section className={SECTION} id="pricing">
        <SectionHead num="06" title="Pricing">
          <span className="badge badge-soft badge-warning">Indicative prototype pricing · no billing</span>
        </SectionHead>
        <div className="grid gap-5 md:grid-cols-3 md:gap-4">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={`card relative gap-3 border bg-base-200 p-6 ${plan.recommended ? "border-primary shadow-[0_0_0_1px_var(--color-primary)]" : "border-base-300"}`}
            >
              {plan.recommended && (
                <span className="badge badge-primary badge-sm absolute -top-3 left-6 font-mono font-semibold uppercase tracking-wider">Recommended</span>
              )}
              <h3 className="text-lg font-bold">{plan.name}</h3>
              <p className="text-base-content/60">{plan.for}</p>
              <div>
                <strong className="font-mono text-[34px] font-semibold">{plan.price}</strong>
                <span className="text-base-content/60">/month</span>
              </div>
              <ul className="flex flex-1 flex-col gap-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={15} strokeWidth={2.25} className="mt-1 flex-none text-success" aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <Link href="/signin?start=1" className={`btn ${plan.recommended ? "btn-primary" : "btn-neutral border-base-300"}`}>Get started</Link>
            </article>
          ))}
        </div>
        <p className="mt-3 text-xs text-base-content/60">
          Prices and plan limits are proposals for this prototype. There is no payment or subscription; Get started opens the demo studio.
        </p>
      </section>

      {/* I. Final CTA */}
      <section className="mx-4 mt-16 overflow-hidden rounded-2xl border border-base-300 bg-base-200 text-center md:mx-auto md:mt-24 md:max-w-[1200px]">
        <div className="stripe h-1.5" aria-hidden="true" />
        <div className="px-4 py-12 md:py-16">
          <h2 className="text-[30px] font-extrabold tracking-[-0.03em] md:text-[40px]">Make creativity run smoothly.</h2>
          <p className="mb-6 mt-3 text-[17px] text-base-content/60">Bring your projects, people and production operations together.</p>
          <Link href="/signin?start=1" className="btn btn-primary btn-lg">Get started</Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
