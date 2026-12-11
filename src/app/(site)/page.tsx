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

export default function LandingPage() {
  return (
    <div className="site">
      <SlateStripe />
      <SiteNav />

      {/* A. Hero */}
      <section className="site-hero">
        <Image
          src="/hero.jpg"
          alt="A crew filming a commercial interview on a warehouse set"
          fill
          priority
          sizes="100vw"
          className="site-hero-photo"
        />
        <div className="site-hero-shade" aria-hidden="true" />
        <span className="viewfinder tl" aria-hidden="true" />
        <span className="viewfinder tr" aria-hidden="true" />
        <span className="viewfinder bl" aria-hidden="true" />
        <span className="viewfinder br" aria-hidden="true" />
        <div className="site-hero-content">
          <div className="eyebrow">Creative work. Operational clarity.</div>
          <h1>Run your studio. Not the chaos behind it.</h1>
          <p>Manage projects, people, production schedules and profitability — all from one workspace.</p>
          <div className="toolbar">
            <Link href="/signin?start=1" className="button primary large">Get started</Link>
            <Link href="/#product" className="button large">Explore platform</Link>
          </div>
        </div>
      </section>

      {/* C. Problem */}
      <section className="site-section">
        <div className="site-section-head">
          <span className="section-num">01</span>
          <h2>Great production needs more than great creativity.</h2>
        </div>
        <div className="site-grid four">
          {PROBLEMS.map(({ icon: Glyph, title, text }) => (
            <article key={title} className="site-card">
              <Glyph size={20} strokeWidth={1.75} className="tone-amber" aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* D. Solution */}
      <section className="site-section" id="features">
        <div className="site-section-head">
          <span className="section-num">02</span>
          <h2>Everything happening behind the scenes. In one place.</h2>
        </div>
        <div className="site-grid four">
          {CAPABILITIES.map(({ icon: Glyph, title, text }) => (
            <article key={title} className="site-card feature">
              <span className="site-icon" aria-hidden="true"><Glyph size={20} strokeWidth={1.75} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* E. How it works */}
      <section className="site-section">
        <div className="site-section-head">
          <span className="section-num">03</span>
          <h2>How it works</h2>
          <span className="muted">One connected flow, from the client&apos;s yes to the final margin.</span>
        </div>
        <ol className="flow">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="flow-num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* F. Product showcase */}
      <section className="site-section" id="product">
        <div className="site-section-head">
          <span className="section-num">04</span>
          <h2>The working product</h2>
          <span className="muted">Real screens from the prototype, with its demo studio data.</span>
        </div>
        <Showcase />
      </section>

      {/* G. Who it's for */}
      <section className="site-section">
        <div className="site-section-head">
          <span className="section-num">05</span>
          <h2>Built for the people who make the work</h2>
        </div>
        <div className="site-grid four">
          {AUDIENCES.map(({ icon: Glyph, title, text }) => (
            <article key={title} className="site-card">
              <Glyph size={20} strokeWidth={1.75} className="tone-green" aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* H. Pricing */}
      <section className="site-section" id="pricing">
        <div className="site-section-head">
          <span className="section-num">06</span>
          <h2>Pricing</h2>
          <span className="pill amber">Indicative prototype pricing · no billing</span>
        </div>
        <div className="site-grid three">
          {PLANS.map((plan) => (
            <article key={plan.name} className={`plan ${plan.recommended ? "recommended" : ""}`}>
              {plan.recommended && <span className="plan-badge">Recommended</span>}
              <h3>{plan.name}</h3>
              <p className="muted">{plan.for}</p>
              <div className="plan-price">
                <strong>{plan.price}</strong>
                <span className="muted">/month</span>
              </div>
              <ul>
                {plan.features.map((f) => (
                  <li key={f}><Check size={15} strokeWidth={2.25} aria-hidden="true" /> {f}</li>
                ))}
              </ul>
              <Link href="/signin?start=1" className={`button ${plan.recommended ? "primary" : ""}`}>Get started</Link>
            </article>
          ))}
        </div>
        <p className="muted small">
          Prices and plan limits are proposals for this prototype. There is no payment or subscription; Get started opens the demo studio.
        </p>
      </section>

      {/* I. Final CTA */}
      <section className="site-cta">
        <h2>Make creativity run smoothly.</h2>
        <p>Bring your projects, people and production operations together.</p>
        <Link href="/signin?start=1" className="button primary large">Get started</Link>
      </section>

      <SiteFooter />
    </div>
  );
}
