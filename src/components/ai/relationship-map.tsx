"use client";

import { useState } from "react";
import { neighbours, type Graph, type GraphEdge, type GraphNode, type NodeType } from "@/lib/ai/graph";

/*
 * Two views on one drawing. With nothing in focus: clients, projects, and the people and kit they
 * share. With an item in focus: that item in the middle and everything it touches on either side.
 * Positions are calculated, not simulated, so labels never overlap and the picture is always the same.
 */

const TYPE_LABEL: Record<NodeType, string> = {
  client: "Clients",
  project: "Projects",
  person: "People",
  equipment: "Kit",
  vendor: "Suppliers",
  budget: "Budget",
  task: "Schedule",
  deliverable: "Deliverables",
};

const WIDTH = 1080;
const LEFT = 290;
const RIGHT = WIDTH - 290;
const MID = WIDTH / 2;
const ROW = 38;
const HEAD = 30;
const PILL = 210;

interface Placed {
  node: GraphNode;
  x: number;
  y: number;
  side: "left" | "right" | "middle";
  note?: string;
}
interface Drawn {
  id: string;
  a: string;
  b: string;
  inferred: boolean;
}
interface Layout {
  nodes: Placed[];
  heads: { text: string; x: number; y: number; side: "left" | "right" | "middle" }[];
  lines: Drawn[];
  height: number;
}

const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Stacks groups in one column, centred on the drawing's height. */
function column(groups: [NodeType, { node: GraphNode; note?: string }[]][], side: Placed["side"], x: number, height: number): Pick<Layout, "nodes" | "heads"> {
  const size = groups.reduce((sum, [, items]) => sum + HEAD + items.length * ROW, 0);
  let y = (height - size) / 2;
  const out: Pick<Layout, "nodes" | "heads"> = { nodes: [], heads: [] };
  for (const [type, items] of groups) {
    out.heads.push({ text: TYPE_LABEL[type], x, y: y + 18, side });
    y += HEAD;
    for (const item of items) {
      out.nodes.push({ ...item, side, x, y: y + ROW / 2 });
      y += ROW;
    }
  }
  return out;
}

const sizeOf = (groups: [NodeType, unknown[]][]) => groups.reduce((sum, [, items]) => sum + HEAD + items.length * ROW, 0);

function overview(graph: Graph): Layout {
  const of = (type: NodeType) => graph.nodes.filter((n) => n.type === type).map((node) => ({ node }));
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const lines = new Map<string, Drawn>();
  const add = (a: string, b: string, inferred: boolean) => {
    const id = `${a}|${b}`;
    const known = lines.get(id);
    if (!known || (known.inferred && !inferred)) lines.set(id, { id, a, b, inferred });
  };
  for (const e of graph.edges) {
    const [from, to] = [byId.get(e.from), byId.get(e.to)];
    if (from?.type === "client" && to?.type === "project") add(from.id, to.id, false);
    if (from?.type === "project" && to?.type === "person") add(from.id, to.id, e.inferred && !e.confirmed);
    // A project uses kit through its bookings.
    if (from?.type === "task" && to?.type === "equipment") {
      const owner = graph.edges.find((x) => x.to === from.id && byId.get(x.from)?.type === "project");
      if (owner) add(owner.from, to.id, false);
    }
  }
  const left: [NodeType, { node: GraphNode }[]][] = [["client", of("client")]];
  const middle: [NodeType, { node: GraphNode }[]][] = [["project", of("project")]];
  const right: [NodeType, { node: GraphNode }[]][] = [["person", of("person")], ["equipment", of("equipment")]];
  const height = Math.max(sizeOf(left), sizeOf(middle), sizeOf(right)) + 40;
  const columns = [column(left, "left", LEFT, height), column(right, "right", RIGHT, height)];
  // Projects spread over the height, so their lines do not bunch together.
  const projects = middle[0][1];
  const step = (height - 80) / Math.max(1, projects.length);
  return {
    nodes: [...columns.flatMap((c) => c.nodes), ...projects.map(({ node }, i) => ({ node, side: "middle" as const, x: MID, y: 50 + step * (i + 0.5) }))],
    heads: [...columns.flatMap((c) => c.heads), { text: TYPE_LABEL.project, x: MID, y: 24, side: "middle" }],
    lines: [...lines.values()],
    height,
  };
}

function focused(graph: Graph, focus: GraphNode): Layout {
  const groups = new Map<NodeType, { node: GraphNode; note: string; edge: GraphEdge }[]>();
  for (const { node, edge } of neighbours(graph, focus.id)) {
    const list = groups.get(node.type) ?? [];
    if (!list.some((x) => x.node.id === node.id)) list.push({ node, edge, note: edge.label });
    groups.set(node.type, list);
  }
  // Biggest groups first, each to the emptier side, so both sides end up about as tall.
  const sides: { left: [NodeType, { node: GraphNode; note: string; edge: GraphEdge }[]][]; right: [NodeType, { node: GraphNode; note: string; edge: GraphEdge }[]][] } = { left: [], right: [] };
  for (const group of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
    (sizeOf(sides.right) <= sizeOf(sides.left) ? sides.right : sides.left).push(group);
  }
  const height = Math.max(260, sizeOf(sides.left), sizeOf(sides.right)) + 40;
  const columns = [column(sides.left, "left", LEFT, height), column(sides.right, "right", RIGHT, height)];
  return {
    nodes: [...columns.flatMap((c) => c.nodes), { node: focus, side: "middle", x: MID, y: height / 2 }],
    heads: columns.flatMap((c) => c.heads),
    lines: [...groups.values()].flat().map(({ node, edge }) => ({ id: edge.id, a: focus.id, b: node.id, inferred: edge.inferred && !edge.confirmed })),
    height,
  };
}

export function RelationshipMap({ graph, focus, onFocus }: { graph: Graph; focus: GraphNode | undefined; onFocus: (id: string | null) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const layout = focus ? focused(graph, focus) : overview(graph);
  const at = new Map(layout.nodes.map((p) => [p.node.id, p]));
  const lit = hover && at.has(hover) ? hover : null;
  const near = new Set(lit ? layout.lines.filter((l) => l.a === lit || l.b === lit).flatMap((l) => [l.a, l.b]) : []);

  function path(l: Drawn): string | null {
    const [a, b] = [at.get(l.a), at.get(l.b)];
    if (!a || !b) return null;
    const [from, to] = a.x <= b.x ? [a, b] : [b, a];
    const x1 = from.x + (from.side === "middle" ? PILL / 2 : 10);
    const x2 = to.x - (to.side === "middle" ? PILL / 2 : 10);
    const bend = (x2 - x1) / 2;
    return `M${x1} ${from.y} C${x1 + bend} ${from.y} ${x2 - bend} ${to.y} ${x2} ${to.y}`;
  }

  return (
    <svg key={focus?.id ?? "all"} viewBox={`0 0 ${WIDTH} ${layout.height}`} className="hidden w-full select-none md:block" role="group" aria-label={focus ? `Connections of ${focus.label}` : "Clients, projects, people and kit, and how they connect"}>
      {layout.lines.map((l) => {
        const d = path(l);
        if (!d) return null;
        const on = lit !== null && (l.a === lit || l.b === lit);
        return (
          <path
            key={l.id}
            d={d}
            fill="none"
            className={`transition-[stroke-opacity] duration-200 map-draw ${l.inferred ? "stroke-warning [stroke-dasharray:4_5]" : on ? "stroke-primary" : "stroke-base-content"}`}
            strokeWidth={on ? 1.75 : 1.25}
            strokeOpacity={lit ? (on ? 0.95 : 0.06) : l.inferred ? 0.75 : 0.24}
          />
        );
      })}

      {layout.heads.map((h) => (
        <text key={`${h.side}-${h.text}`} x={h.side === "left" ? h.x - 16 : h.side === "right" ? h.x + 16 : h.x} y={h.y} textAnchor={h.side === "left" ? "end" : h.side === "right" ? "start" : "middle"} className="fill-base-content/70 text-[12px]">
          {h.text}
        </text>
      ))}

      {layout.nodes.map(({ node, x, y, side, note }) => {
        const dim = lit !== null && lit !== node.id && !near.has(node.id);
        const isFocus = node.id === focus?.id;
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={`${node.label}, ${note ?? node.sub}${isFocus ? ", in focus" : ""}`}
            transform={`translate(${x} ${y})`}
            className="group cursor-pointer outline-none transition-opacity duration-200"
            opacity={dim ? 0.3 : 1}
            onMouseEnter={() => setHover(node.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(node.id)}
            onBlur={() => setHover(null)}
            onClick={() => onFocus(isFocus ? null : node.id)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              onFocus(isFocus ? null : node.id);
            }}
          >
            <title>{`${node.label}: ${node.sub}`}</title>
            {side === "middle" ? (
              <>
                <rect x={-PILL / 2} y={-24} width={PILL} height={48} rx={24} className={`fill-base-200 transition-colors group-focus-visible:stroke-primary ${isFocus ? "stroke-primary" : "stroke-base-content/20 group-hover:stroke-primary"}`} />
                <text textAnchor="middle" y={-2} className="fill-base-content text-[13.5px] font-medium">{short(node.label, 27)}</text>
                <text textAnchor="middle" y={14} className="fill-base-content/70 text-[11.5px]">{short(node.sub, 32)}</text>
              </>
            ) : (
              <>
                <rect x={side === "left" ? -LEFT + 4 : -12} y={-ROW / 2 + 1} width={LEFT + 8} height={ROW - 2} rx={8} className="fill-transparent group-focus-visible:stroke-primary" />
                <circle r={4} className="fill-base-content/70 group-hover:fill-primary" />
                <text x={side === "left" ? -16 : 16} y={note ? -1 : 4.5} textAnchor={side === "left" ? "end" : "start"} className="fill-base-content text-[13.5px]">{short(node.label, 34)}</text>
                {note && <text x={side === "left" ? -16 : 16} y={13} textAnchor={side === "left" ? "end" : "start"} className="fill-base-content/70 text-[11.5px]">{short(note, 42)}</text>}
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The same connections as a list, for phones. */
export function ConnectionList({ graph, focus, onFocus }: { graph: Graph; focus: GraphNode | undefined; onFocus: (id: string | null) => void }) {
  const rows = focus ? neighbours(graph, focus.id) : graph.nodes.filter((n) => n.type === "project").map((node) => ({ node, edge: undefined }));
  return (
    <ul className="divide-y divide-base-content/10 md:hidden">
      {rows.map(({ node, edge }) => (
        <li key={edge?.id ?? node.id}>
          <button type="button" className="w-full py-3 text-left" onClick={() => onFocus(node.id)}>
            {node.label}
            <span className="block text-[13px] text-base-content/70">{edge ? `${TYPE_LABEL[node.type]}, ${edge.label}${edge.inferred && !edge.confirmed ? " (not verified)" : ""}` : node.sub}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
