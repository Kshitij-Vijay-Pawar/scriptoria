"use client";

import * as React from "react";
import { Download, EyeOff, Link2, Plus, Trash2, User } from "lucide-react";
import {
  RELATIONSHIP_TYPES,
  type VisualBoardType,
} from "@/lib/db/schema/boards";
import { Badge, Button } from "@/components/ui";
import {
  filterEdgesByAct,
  type GraphEdgeData,
  type GraphNodeData,
  type StructuredGraphState,
} from "../board-engine-helpers";
import { exportBoardToImage } from "../export-board-image";

export interface StructuredGraphCanvasProps {
  title: string;
  boardType: VisualBoardType;
  initialState: StructuredGraphState;
  onSave: (nextState: StructuredGraphState) => void;
}

const ACT_SCRUBBER_OPTIONS = ["ALL", "Act 1", "Act 2", "Act 3"] as const;

function makeGraphId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

export function StructuredGraphCanvas({
  title,
  boardType,
  initialState,
  onSave,
}: StructuredGraphCanvasProps) {
  const isRelationshipMap = boardType === "relationship";

  const [state, setState] = React.useState<StructuredGraphState>(() => ({
    nodes: initialState.nodes ?? [],
    edges: initialState.edges ?? [],
  }));
  const [actFilter, setActFilter] = React.useState<string>("ALL");
  const [connectSource, setConnectSource] = React.useState<string | null>(null);
  const [selectedRelType, setSelectedRelType] =
    React.useState<string>("Friendship");
  const [isSecretEdge, setIsSecretEdge] = React.useState(false);

  const visibleEdges = React.useMemo(
    () => filterEdgesByAct(state.edges, actFilter),
    [state.edges, actFilter],
  );

  function commit(next: StructuredGraphState) {
    setState(next);
    onSave(next);
  }

  function addNode(kind: GraphNodeData["kind"]) {
    const idx = state.nodes.length;
    const node: GraphNodeData = {
      id: makeGraphId("node"),
      kind,
      x: 90 + (idx % 4) * 240,
      y: 70 + Math.floor(idx / 4) * 160,
      label:
        kind === "character"
          ? `Character ${idx + 1}`
          : kind === "decision"
            ? "Decision Point"
            : kind === "twist"
              ? "Plot Twist"
              : "Story Event",
      badge: kind === "character" ? "supporting" : kind.toUpperCase(),
      appearanceCount: 0,
    };
    commit({ ...state, nodes: [...state.nodes, node] });
  }

  function handleNodeClickForConnect(targetId: string) {
    if (!connectSource) return;
    if (connectSource === targetId) {
      setConnectSource(null);
      return;
    }
    const edge: GraphEdgeData = {
      id: makeGraphId("edge"),
      source: connectSource,
      target: targetId,
      relationshipType: isRelationshipMap ? selectedRelType : "Leads to",
      isSecret: isSecretEdge,
      actRef: actFilter === "ALL" ? undefined : actFilter,
    };
    commit({ ...state, edges: [...state.edges, edge] });
    setConnectSource(null);
  }

  function handleExport(format: "png" | "jpeg") {
    const cards = state.nodes.map((n) => ({
      x: n.x,
      y: n.y,
      width: 190,
      height: 84,
      title: n.label,
      subtitle: n.badge,
      color: "#ffffff",
    }));
    const edges = visibleEdges
      .map((e) => {
        const s = state.nodes.find((n) => n.id === e.source);
        const t = state.nodes.find((n) => n.id === e.target);
        if (!s || !t) return null;
        return {
          x1: s.x + 95,
          y1: s.y + 42,
          x2: t.x + 95,
          y2: t.y + 42,
          label: e.relationshipType,
          color: e.isSecret ? "#b44c32" : "#1e3a5f",
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);

    exportBoardToImage(title, cards, edges, format);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-elevated px-4 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isRelationshipMap ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => addNode("character")}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Character Node
              </Button>
              <select
                value={selectedRelType}
                onChange={(e) => setSelectedRelType(e.target.value)}
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs text-ink-primary"
              >
                {RELATIONSHIP_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={isSecretEdge}
                  onChange={(e) => setIsSecretEdge(e.target.checked)}
                />
                Secret
              </label>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => addNode("event")}
              >
                <Plus className="h-3.5 w-3.5" />
                Event
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => addNode("decision")}
              >
                Decision
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => addNode("twist")}
              >
                Twist
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isRelationshipMap ? (
            <div className="flex items-center gap-1 rounded-md border border-border-subtle bg-surface p-0.5">
              {ACT_SCRUBBER_OPTIONS.map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActFilter(act)}
                  className={
                    actFilter === act
                      ? "rounded-sm bg-accent-ink px-2 py-1 text-[11px] font-medium text-elevated cursor-pointer"
                      : "rounded-sm px-2 py-1 text-[11px] text-ink-secondary hover:text-ink-primary cursor-pointer"
                  }
                >
                  {act}
                </button>
              ))}
            </div>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleExport("png")}
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleExport("jpeg")}
          >
            JPG
          </Button>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto bg-canvas">
        <div className="relative min-h-[820px] min-w-[1300px]">
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            {visibleEdges.map((edge) => {
              const s = state.nodes.find((n) => n.id === edge.source);
              const t = state.nodes.find((n) => n.id === edge.target);
              if (!s || !t) return null;
              const x1 = s.x + 95;
              const y1 = s.y + 42;
              const x2 = t.x + 95;
              const y2 = t.y + 42;
              return (
                <g key={edge.id}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={edge.isSecret ? "#b44c32" : "#1e3a5f"}
                    strokeWidth={2}
                    strokeDasharray={edge.isSecret ? "5 4" : undefined}
                  />
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--text-primary)"
                  >
                    {edge.relationshipType}
                    {edge.actRef ? ` (${edge.actRef})` : ""}
                  </text>
                </g>
              );
            })}
          </svg>

          {state.nodes.map((node) => (
            <div
              key={node.id}
              onClick={() => handleNodeClickForConnect(node.id)}
              style={{ left: node.x, top: node.y, width: 190 }}
              className="absolute rounded-lg border border-border-strong bg-elevated p-3 shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                {node.avatarUrl ? (
                  <img
                    src={node.avatarUrl}
                    alt={node.label}
                    className="h-9 w-9 shrink-0 rounded-lg object-cover border border-border-subtle"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface border border-border-subtle text-accent-ink">
                    <User className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <input
                    value={node.label}
                    onChange={(e) =>
                      commit({
                        ...state,
                        nodes: state.nodes.map((n) =>
                          n.id === node.id
                            ? { ...n, label: e.target.value }
                            : n,
                        ),
                      })
                    }
                    className="w-full bg-transparent text-xs font-semibold text-ink-primary focus:outline-none"
                  />
                  <div className="mt-0.5 flex items-center gap-1">
                    {node.badge ? <Badge>{node.badge}</Badge> : null}
                    {node.appearanceCount ? (
                      <span className="text-[10px] text-ink-muted">
                        {node.appearanceCount} scenes
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-border-subtle pt-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConnectSource(connectSource === node.id ? null : node.id);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] text-accent-ink hover:underline cursor-pointer"
                >
                  <Link2 className="h-3 w-3" />
                  {connectSource === node.id ? "Click target..." : "Connect"}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    commit({
                      nodes: state.nodes.filter((n) => n.id !== node.id),
                      edges: state.edges.filter(
                        (ed) => ed.source !== node.id && ed.target !== node.id,
                      ),
                    });
                  }}
                  aria-label="Delete node"
                  className="text-ink-muted hover:text-status-danger cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}

          {visibleEdges.some((e) => e.isSecret) ? (
            <div className="fixed bottom-6 right-6 flex items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-3 py-1 text-[11px] text-accent-seal shadow-sm">
              <EyeOff className="h-3.5 w-3.5" />
              <span>Dashed red lines indicate secret relationships</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
