import { sankey, sankeyLinkHorizontal, type SankeyGraph } from "d3-sankey";

interface Node {
  id: string;
  label: string;
  side: "burner" | "recipient";
  short: string;
}

interface Link {
  source: string;
  target: string;
  value: number;
}

interface SankeyProps {
  nodes: Node[];
  links: Link[];
  width?: number;
  height?: number;
}

export function ApSankey({ nodes, links, width = 1200, height = 560 }: SankeyProps) {
  if (nodes.length === 0 || links.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-[var(--color-edge)] p-8 text-center text-xs text-zinc-500">
        not enough burn data yet
      </div>
    );
  }

  const ids = new Set(nodes.map((n) => n.id));
  const validLinks = links.filter((l) => ids.has(l.source) && ids.has(l.target));

  type GraphNode = Node & { index?: number; x0?: number; x1?: number; y0?: number; y1?: number };
  type GraphLink = {
    source: string;
    target: string;
    value: number;
    width?: number;
    y0?: number;
    y1?: number;
  };

  const graph: SankeyGraph<GraphNode, GraphLink> = {
    nodes: nodes.map((n) => ({ ...n })),
    links: validLinks.map((l) => ({ ...l })),
  };

  const layout = sankey<GraphNode, GraphLink>()
    .nodeId((d) => d.id)
    .nodeWidth(10)
    .nodePadding(8)
    .extent([
      [110, 12],
      [width - 110, height - 12],
    ]);

  const result = layout(graph);
  const linkPath = sankeyLinkHorizontal();

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
      <g className="links" fill="none">
        {result.links.map((l, i) => {
          const d = linkPath(l) ?? "";
          return (
            <path
              key={i}
              d={d}
              stroke="var(--color-accent)"
              strokeOpacity={0.18}
              strokeWidth={Math.max(1, l.width ?? 0)}
            />
          );
        })}
      </g>
      <g className="nodes">
        {result.nodes.map((n) => {
          const x0 = n.x0 ?? 0;
          const x1 = n.x1 ?? 0;
          const y0 = n.y0 ?? 0;
          const y1 = n.y1 ?? 0;
          const isBurner = n.side === "burner";
          return (
            <g key={n.id}>
              <rect
                x={x0}
                y={y0}
                width={x1 - x0}
                height={Math.max(1, y1 - y0)}
                fill={isBurner ? "#60a5fa" : "var(--color-accent)"}
              />
              <text
                x={isBurner ? x0 - 6 : x1 + 6}
                y={(y0 + y1) / 2}
                dy="0.32em"
                textAnchor={isBurner ? "end" : "start"}
                className="fill-zinc-300"
                fontSize="10"
                fontFamily="ui-monospace, monospace"
              >
                {n.short}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export type { Node as SankeyNode, Link as SankeyLink };
