"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Check, X } from "lucide-react";
import { ConnectionList, RelationshipMap } from "@/components/ai/relationship-map";
import { ToneDot } from "@/components/ai/run-view";
import { PAGE } from "@/components/ds";
import { PageHeader } from "@/components/ui";
import { buildGraph, unverified } from "@/lib/ai/graph";
import { useAi } from "@/lib/ai/store";
import { useSession } from "@/lib/session";
import { useStore } from "@/lib/store";

const FIRST = 5;

/** A link such as /map?focus=p-urban opens with that item in the middle. */
export default function MapPage() {
  return (
    <Suspense>
      <OrganisationMap />
    </Suspense>
  );
}

function OrganisationMap() {
  const { db } = useStore();
  const { ai, verify } = useAi();
  const { can } = useSession();
  const router = useRouter();
  const focusId = useSearchParams().get("focus");
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);

  const graph = buildGraph(db, ai.links);
  const focus = graph.nodes.find((n) => n.id === focusId);
  const setFocus = (id: string | null) => router.replace(id ? `/map?focus=${encodeURIComponent(id)}` : "/map", { scroll: false });

  const touches = (e: { from: string; to: string }) => !focus || e.from === focus.id || e.to === focus.id;
  const guesses = unverified(graph).filter(touches);
  const gaps = graph.gaps.filter((g) => !focus || g.projectId === focus.id);

  return (
    <div className={PAGE}>
      <PageHeader
        title={focus ? focus.label : "How the studio connects"}
        subtitle={focus ? focus.sub : "Drawn from your records each time they change. Choose anything to see what it touches."}
        actions={
          <>
            {focus?.href && <Link href={focus.href} className="btn btn-neutral btn-sm">Open record</Link>}
            {focus && <button type="button" className="btn btn-neutral btn-sm" onClick={() => setFocus(null)}>Whole studio</button>}
            <input
              type="search"
              list="map-items"
              aria-label="Find on the map"
              placeholder="Find a person, project, supplier"
              className="input input-sm w-full sm:w-64"
              value={find}
              onChange={(e) => {
                const node = graph.nodes.find((n) => n.label === e.target.value);
                setFind(node ? "" : e.target.value);
                if (node) setFocus(node.id);
              }}
            />
            <datalist id="map-items">{graph.nodes.filter((n) => n.type !== "budget").map((n) => <option key={n.id} value={n.label}>{n.sub}</option>)}</datalist>
          </>
        }
      />

      <div>
        <RelationshipMap graph={graph} focus={focus} onFocus={setFocus} />
        <ConnectionList graph={graph} focus={focus} onFocus={setFocus} />
        <p className="mt-4 flex items-center gap-2 text-[13px] text-base-content/70">
          <svg width="28" height="4" aria-hidden="true"><path d="M0 2H28" className="stroke-warning [stroke-dasharray:4_4]" strokeWidth="1.5" /></svg>
          Worked out by the agents and not verified yet
        </p>
      </div>

      <div className="grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="verify">
          <h2 id="verify" className="text-xl font-light tracking-tight">{guesses.length === 0 ? "Nothing to verify" : `${guesses.length} to verify`}</h2>
          <ul className="mt-2 divide-y divide-base-content/10">
            {guesses.slice(0, all ? undefined : FIRST).map((edge) => (
              <li key={edge.id} className="flex items-start justify-between gap-4 py-3.5">
                <div>
                  <p>{edge.claim}</p>
                  <p className="text-[13px] text-base-content/70">{edge.evidence}{edge.assign && " Confirming adds them to the team."}</p>
                </div>
                {can("ops.write") && (
                  <div className="flex shrink-0 gap-1">
                    <button type="button" className="btn btn-neutral btn-circle btn-sm" aria-label={`Confirm: ${edge.claim}`} title="Confirm" onClick={() => verify(edge, "confirmed")}><Check size={15} aria-hidden="true" /></button>
                    <button type="button" className="btn btn-ghost btn-circle btn-sm" aria-label={`Reject: ${edge.claim}`} title="Reject" onClick={() => verify(edge, "rejected")}><X size={15} aria-hidden="true" /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {guesses.length > FIRST && <button type="button" className="btn btn-ghost btn-sm -ml-3 mt-2" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show ${guesses.length - FIRST} more`}</button>}
        </section>

        <section aria-labelledby="missing">
          <h2 id="missing" className="text-xl font-light tracking-tight">{gaps.length === 0 ? "Nothing is missing" : "Missing or at risk"}</h2>
          <ul className="mt-2 divide-y divide-base-content/10">
            {gaps.map((gap) => (
              <li key={gap.id} className="flex gap-3 py-3.5">
                <ToneDot tone={gap.severity === "high" ? "bad" : undefined} />
                <div>
                  <Link href={gap.href} className="hover:underline">{gap.text}</Link>
                  <p className="text-[13px] text-base-content/70">{gap.why}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
