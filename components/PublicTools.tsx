"use client";

import { useQuery } from "convex/react";
import { Component, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { BOARD_CATEGORIES } from "@/lib/categories";

type BoardTool = {
  _id: string;
  name: string;
  category: string;
  /** Demo-only fields, never returned by the public Convex query. */
  blurb?: string;
  meta?: string;
  demo?: boolean;
};

/**
 * Shown only until real neighbours list tools (or if the backend is not
 * reachable yet), so the public board is never a blank page. Labelled as
 * demo listings in the UI; they are not real, requestable tools.
 */
const DEMO_TOOLS: BoardTool[] = [
  { _id: "demo-drill", name: "Cordless drill driver", category: "Power tools", blurb: "18V, two batteries, full bit set included.", meta: "2 streets away", demo: true },
  { _id: "demo-washer", name: "Pressure washer", category: "Garden", blurb: "Patio and driveway lance, 8m hose.", meta: "Same street", demo: true },
  { _id: "demo-ladder", name: "Extension ladder", category: "Access", blurb: "6.2m triple extension, stabiliser bar.", meta: "Back Tuesday", demo: true },
  { _id: "demo-grinder", name: "Angle grinder", category: "Power tools", blurb: "115mm, cutting and grinding discs.", meta: "3 streets away", demo: true },
  { _id: "demo-trimmer", name: "Hedge trimmer", category: "Garden", blurb: "Cordless, 50cm blade, freshly sharpened.", meta: "Same street", demo: true },
  { _id: "demo-tile", name: "Tile cutter", category: "Renovation", blurb: "600mm manual cutter, spare scoring wheel.", meta: "4 streets away", demo: true },
];

function Board({ tools, isDemo }: { tools: BoardTool[]; isDemo: boolean }) {
  const [filter, setFilter] = useState<string>("all");
  const visible =
    filter === "all" ? tools : tools.filter((t) => t.category === filter);

  return (
    <div className="tools-band">
      <div className="section-head">
        <p className="eyebrow">The board</p>
        <h2>Available near you, right now</h2>
        <p>
          Real listings from your neighbourhood. Sign in to request —
          browsing is open to everyone.
        </p>
      </div>

      <div className="filter-row" role="tablist" aria-label="Filter by category">
        <button
          type="button"
          className={filter === "all" ? "chip active" : "chip"}
          onClick={() => setFilter("all")}
        >
          All categories
        </button>
        {BOARD_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={filter === category ? "chip active" : "chip"}
            onClick={() => setFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="privacy-note">
          No tools are available in this category yet. Sign in and list the
          first one.
        </p>
      ) : (
        <div className={filter === "all" ? "tool-grid" : "tool-grid filtered"}>
          {visible.map((tool) => (
            <article className="tool-card" key={tool._id}>
              <span className="pill">{tool.category}</span>
              <h3>{tool.name}</h3>
              <p>
                {tool.blurb ??
                  "Available to request after sign-in. Owner details stay private until they approve."}
              </p>
              <div className="meta">
                <span>{tool.meta ?? "In your neighbourhood"}</span>
                <b>{tool.demo ? "Demo listing" : "Available"}</b>
              </div>
            </article>
          ))}
        </div>
      )}

      {isDemo ? (
        <p className="demo-note">
          These are demo listings while the board fills up — sign in and list
          a real tool to replace them.
        </p>
      ) : null}

      <p className="privacy-note">
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          style={{ flex: "none", marginTop: 2 }}
          aria-hidden="true"
        >
          <rect x="5" y="11" width="14" height="9" rx="2" stroke="#E8A33D" strokeWidth="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="#E8A33D" strokeWidth="2" />
        </svg>
        Owner names and addresses are never published. You only exchange
        details with the owner after they approve your request.
      </p>
    </div>
  );
}

function LiveBoard() {
  // Public, read-only query: the Convex function returns ONLY name +
  // category for available listings, even for signed-in callers.
  const tools = useQuery(api.tools.listAvailable, { limit: 60 }) as
    | BoardTool[]
    | undefined;

  if (tools === undefined) {
    return (
      <div className="tools-band">
        <div className="section-head">
          <p className="eyebrow">The board</p>
          <h2>Available near you, right now</h2>
          <p>Loading available tools…</p>
        </div>
      </div>
    );
  }

  if (tools.length === 0) {
    return <Board tools={DEMO_TOOLS} isDemo />;
  }

  return <Board tools={tools} isDemo={false} />;
}

/**
 * If the Convex deployment is unreachable or not deployed yet, useQuery
 * throws to the nearest error boundary. Fall back to the labelled demo
 * board instead of crashing the landing page.
 */
class BoardErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <Board tools={DEMO_TOOLS} isDemo />;
    return this.props.children;
  }
}

export default function PublicTools() {
  return (
    <BoardErrorBoundary>
      <LiveBoard />
    </BoardErrorBoundary>
  );
}
