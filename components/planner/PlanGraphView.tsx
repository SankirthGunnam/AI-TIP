"use client";

import { useMemo, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";

interface Props {
  plan: ProjectPlan;
}

type PlanNodeData = {
  label: string;
  subtitle?: string;
  kind: "project" | "group" | "role" | "tech" | "phase" | "skill";
};

const NODE_W = 188;
const NODE_H = 56;
const COL_GAP = 48;
const ROW_GAP = 18;
const PROJECT_Y = 16;
const GROUP_Y = 120;
const ITEM_START_Y = 208;

function PlanNode({ data }: NodeProps) {
  const d = data as PlanNodeData;
  const styles: Record<PlanNodeData["kind"], string> = {
    project: "border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-900/15",
    group: "border-slate-300 bg-white text-slate-800 font-heading",
    role: "border-teal-200 bg-teal-50 text-teal-950",
    tech: "border-cyan-200 bg-cyan-50 text-cyan-950",
    phase: "border-pink-200 bg-pink-50 text-pink-950",
    skill: "border-emerald-200 bg-emerald-50 text-emerald-950",
  };

  const isProject = d.kind === "project";

  return (
    <div
      className={cn(
        "flex flex-col justify-center rounded-xl border px-3 py-2 text-left shadow-sm",
        isProject ? "h-[68px] w-[260px]" : "h-[56px] w-[188px]",
        styles[d.kind]
      )}
    >
      {!isProject && (
        <Handle type="target" position={Position.Top} className="!bg-slate-400 !w-2 !h-2 !border-0" />
      )}
      <div className={cn("truncate text-[13px] font-semibold leading-tight", isProject && "text-sm")}>
        {d.label}
      </div>
      {d.subtitle && (
        <div
          className={cn(
            "mt-0.5 truncate text-[10px] leading-snug",
            isProject ? "text-teal-50/90" : "text-slate-500"
          )}
        >
          {d.subtitle}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !w-2 !h-2 !border-0" />
    </div>
  );
}

const nodeTypes = { planNode: PlanNode };

function buildGraph(plan: ProjectPlan): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const lanes = [
    {
      id: "group-roles",
      label: "Team Roles",
      color: "#0f766e",
      items: plan.teamRoles.slice(0, 8).map((role) => ({
        id: `role-${role.id}`,
        label: role.title,
        subtitle: `${role.count}× · ${role.level}${role.critical ? " · critical" : ""}`,
        kind: "role" as const,
      })),
    },
    {
      id: "group-tech",
      label: "Tech Stack",
      color: "#0891b2",
      items: plan.techStack.slice(0, 8).map((tech) => ({
        id: `tech-${tech.id}`,
        label: tech.name,
        subtitle: `${tech.category} · ${tech.priority}`,
        kind: "tech" as const,
      })),
    },
    {
      id: "group-phases",
      label: "Phases",
      color: "#db2777",
      items: plan.phases.map((phase, i) => ({
        id: `phase-${phase.id}`,
        label: phase.name,
        subtitle: `${phase.durationWeeks}w · step ${i + 1}`,
        kind: "phase" as const,
      })),
    },
    {
      id: "group-skills",
      label: "Skills",
      color: "#059669",
      items: plan.skills.slice(0, 8).map((skill) => ({
        id: `skill-${skill.id}`,
        label: skill.skill,
        subtitle: `${skill.category} · ${skill.level}`,
        kind: "skill" as const,
      })),
    },
  ];

  const colCount = lanes.length;
  const totalWidth = colCount * NODE_W + (colCount - 1) * COL_GAP;
  const projectW = 260;
  const projectX = (totalWidth - projectW) / 2;
  const projectId = "project";

  nodes.push({
    id: projectId,
    type: "planNode",
    position: { x: projectX, y: PROJECT_Y },
    data: {
      label: plan.projectName,
      subtitle: `${plan.totalTeamSize} people · ${plan.phases.length} phases · ${plan.riskLevel} risk`,
      kind: "project",
    },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
  });

  lanes.forEach((lane, col) => {
    const x = col * (NODE_W + COL_GAP);

    nodes.push({
      id: lane.id,
      type: "planNode",
      position: { x, y: GROUP_Y },
      data: {
        label: lane.label,
        subtitle: `${lane.items.length} items`,
        kind: "group",
      },
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    });

    edges.push({
      id: `e-${projectId}-${lane.id}`,
      source: projectId,
      target: lane.id,
      type: "smoothstep",
      animated: true,
      style: { stroke: lane.color, strokeWidth: 1.75 },
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: lane.color },
    });

    lane.items.forEach((item, index) => {
      const y = ITEM_START_Y + index * (NODE_H + ROW_GAP);
      nodes.push({
        id: item.id,
        type: "planNode",
        position: { x, y },
        data: {
          label: item.label,
          subtitle: item.subtitle,
          kind: item.kind,
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
      });

      if (lane.id === "group-phases") {
        // Timeline chain in one column — no fan-out
        if (index === 0) {
          edges.push({
            id: `e-${lane.id}-${item.id}`,
            source: lane.id,
            target: item.id,
            type: "smoothstep",
            style: { stroke: lane.color, strokeWidth: 1.5 },
            markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: lane.color },
          });
        } else {
          const prev = lane.items[index - 1];
          edges.push({
            id: `e-seq-${prev.id}-${item.id}`,
            source: prev.id,
            target: item.id,
            type: "smoothstep",
            animated: true,
            style: { stroke: "#fb7185", strokeWidth: 1.5 },
            markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#fb7185" },
          });
        }
      } else if (index === 0) {
        // Single stem into the column, then vertical chain — keeps edges parallel
        edges.push({
          id: `e-${lane.id}-${item.id}`,
          source: lane.id,
          target: item.id,
          type: "smoothstep",
          style: { stroke: "#94a3b8", strokeWidth: 1.25 },
          markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#94a3b8" },
        });
      } else {
        const prev = lane.items[index - 1];
        edges.push({
          id: `e-${prev.id}-${item.id}`,
          source: prev.id,
          target: item.id,
          type: "smoothstep",
          style: { stroke: "#cbd5e1", strokeWidth: 1.1 },
        });
      }
    });
  });

  return { nodes, edges };
}

export default function PlanGraphView({ plan }: Props) {
  const { nodes, edges } = useMemo(() => buildGraph(plan), [plan]);

  const onInit = useCallback((instance: { fitView: (opts?: object) => void }) => {
    instance.fitView({ padding: 0.18, duration: 280 });
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold text-slate-900">Plan graph</h2>
          <p className="text-xs text-slate-400">
            Four tidy columns: Roles · Tech · Phases · Skills. Drag or zoom to explore.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] font-medium uppercase tracking-wide text-slate-500">
          <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-800">Roles</span>
          <span className="rounded-md bg-cyan-50 px-2 py-1 text-cyan-800">Tech</span>
          <span className="rounded-md bg-pink-50 px-2 py-1 text-pink-800">Phases</span>
          <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-800">Skills</span>
        </div>
      </div>

      <div className="h-[min(78vh,720px)] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafb] shadow-inner">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onInit={onInit}
          fitView
          minZoom={0.2}
          maxZoom={1.5}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} size={1} color="#dbe3e8" />
          <Controls showInteractive={false} className="!bg-white !border-slate-200 !shadow-sm" />
          <MiniMap
            className="!bg-white !border-slate-200"
            pannable
            zoomable
            nodeColor={(n) => {
              const kind = (n.data as PlanNodeData | undefined)?.kind;
              if (kind === "project") return "#0f766e";
              if (kind === "role") return "#5eead4";
              if (kind === "tech") return "#67e8f9";
              if (kind === "phase") return "#f9a8d4";
              if (kind === "skill") return "#6ee7b7";
              if (kind === "group") return "#e2e8f0";
              return "#cbd5e1";
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
