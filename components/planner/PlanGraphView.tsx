"use client";

import { useMemo, useCallback, useEffect, useState, type MouseEvent } from "react";
import {
  ReactFlow,
  Background,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  BaseEdge,
  getBezierPath,
  type Node,
  type Edge,
  type NodeProps,
  type EdgeProps,
  useReactFlow,
  ReactFlowProvider,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Loader2, Maximize2, Minus, Plus, RefreshCw, X } from "lucide-react";
import TeammateProfileCard, {
  type TeammateProfileView,
} from "@/components/planner/TeammateProfileCard";
import { useStaffMatch } from "@/hooks/useStaffMatch";
import type { StaffMatchResponse } from "@/lib/staff-match-store";

interface Props {
  plan: ProjectPlan;
}

type PlanNodeKind = "project" | "group" | "role" | "tech" | "phase" | "skill" | "staff" | "gap";

type PlanNodeData = {
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
  detail?: string;
  branchId?: string;
  expandable?: boolean;
  expanded?: boolean;
  onToggle?: (branchId: string) => void;
  profile?: TeammateProfileView;
};

type StaffPerson = {
  employeeId: string;
  name: string;
  roleTitle: string;
  matchScore: number;
  availabilityPct: number;
  seniority: string;
  profile?: TeammateProfileView;
};

type StaffGap = { roleTitle: string; gap: number };

type MatchPayload = {
  people: StaffPerson[];
  gaps: StaffGap[];
  summary: {
    totalMatched: number;
    hiringGap: number;
    filled: number;
    partial: number;
    unfilled: number;
  };
};

const PROJECT_W = 210;
const PROJECT_H = 64;
const GROUP_W = 140;
const GROUP_H = 48;
const LEAF_W = 172;
const LEAF_H = 44;
const BRANCH_GAP_Y = 20;
const LEAF_GAP_Y = 10;
const PHASE_GAP_X = 28;
const PROJECT_X = 28;
const GROUP_X = 300;
const LEAF_X = 500;

type LeafItem = {
  id: string;
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
  detail?: string;
  profile?: TeammateProfileView;
};

type BranchDef = {
  id: string;
  label: string;
  color: string;
  sequential: boolean;
  items: LeafItem[];
  subtitle: string;
};

function MindEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
}: EdgeProps) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    curvature: 0.35,
  });
  return <BaseEdge id={id} path={edgePath} style={style} markerEnd={markerEnd} />;
}

const edgeTypes = { mind: MindEdge };

function PlanNode({ data, selected }: NodeProps) {
  const d = data as PlanNodeData;
  const styles: Record<PlanNodeKind, string> = {
    project: "rounded-2xl border-teal-800 bg-teal-700 text-white shadow-md",
    group: "rounded-2xl border-slate-200 bg-white text-slate-800 shadow-sm font-heading",
    role: "rounded-full border-teal-200 bg-teal-50 text-teal-950",
    tech: "rounded-full border-sky-200 bg-sky-50 text-sky-950",
    phase: "rounded-full border-pink-200 bg-pink-50 text-pink-950",
    skill: "rounded-full border-emerald-200 bg-emerald-50 text-emerald-950",
    staff: "rounded-full border-amber-200 bg-amber-50 text-amber-950",
    gap: "rounded-full border-rose-200 bg-rose-50 text-rose-950 border-dashed",
  };

  const isProject = d.kind === "project";
  const isGroup = d.kind === "group";

  const onChevron = (e: MouseEvent) => {
    e.stopPropagation();
    if (d.branchId && d.onToggle) d.onToggle(d.branchId);
  };

  return (
    <div
      className={cn(
        "relative flex cursor-pointer flex-col justify-center border px-3 py-2 text-left transition-shadow hover:shadow-md",
        isProject ? "h-[64px] w-[210px]" : isGroup ? "h-[48px] w-[140px]" : "h-[44px] w-[172px]",
        styles[d.kind],
        selected && "ring-2 ring-teal-600 ring-offset-2"
      )}
    >
      <Handle type="target" position={Position.Left} className="!border-0 !bg-transparent !w-1 !h-1" />
      <div className={cn("truncate text-[11px] font-semibold leading-tight", isProject && "text-[12px]")}>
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
      <Handle type="source" position={Position.Right} className="!border-0 !bg-transparent !w-1 !h-1" />

      {d.expandable && (
        <button
          type="button"
          onClick={onChevron}
          className={cn(
            "absolute top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm hover:bg-slate-50",
            d.expanded ? "-right-3" : "-right-3"
          )}
          aria-label={d.expanded ? "Collapse branch" : "Expand branch"}
        >
          {d.expanded ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}

const nodeTypes = { planNode: PlanNode };

function buildStaffItems(staff: MatchPayload | null, loading: boolean, error: string): LeafItem[] {
  if (loading) {
    return [{ id: "staff-loading", label: "Matching roster…", subtitle: "Sample org", kind: "staff" }];
  }
  if (error) {
    return [{ id: "staff-error", label: "Staff match failed", subtitle: error.slice(0, 40), kind: "gap" }];
  }
  if (!staff) {
    return [
      {
        id: "staff-empty",
        label: "Roster not matched",
        subtitle: "Click Match roster",
        kind: "gap",
        detail: "Open Staff and click Match Roster, or use Match roster in this header.",
      },
    ];
  }

  const byRole = new Map<string, StaffPerson[]>();
  for (const p of staff.people) {
    const list = byRole.get(p.roleTitle) ?? [];
    list.push(p);
    byRole.set(p.roleTitle, list);
  }
  const prioritized: StaffPerson[] = [];
  for (const list of byRole.values()) if (list[0]) prioritized.push(list[0]);
  for (const list of byRole.values()) for (const p of list.slice(1)) prioritized.push(p);

  const people = prioritized.slice(0, 10).map((p) => ({
    id: `staff-${p.employeeId}`,
    label: p.name,
    subtitle: `${p.roleTitle} · ${p.matchScore}%`,
    kind: "staff" as const,
    detail: `${p.seniority} · ${p.availabilityPct}% available · matched to ${p.roleTitle}`,
    profile: p.profile
      ? { ...p.profile, matchScore: p.matchScore, matchedForRole: p.roleTitle }
      : undefined,
  }));

  const gaps = staff.gaps.slice(0, Math.max(0, 10 - people.length)).map((g) => ({
    id: `gap-${g.roleTitle}`,
    label: `Open: ${g.roleTitle}`,
    subtitle: `Hiring gap · need ${g.gap}`,
    kind: "gap" as const,
    detail: `Still need ${g.gap} person(s) for ${g.roleTitle}`,
  }));

  const items = [...people, ...gaps];
  return items.length
    ? items
    : [{ id: "staff-none", label: "No matches", subtitle: "Widen skills or hire", kind: "gap" }];
}

function buildBranches(
  plan: ProjectPlan,
  staff: MatchPayload | null,
  staffLoading: boolean,
  staffError: string
): BranchDef[] {
  const staffItems = buildStaffItems(staff, staffLoading, staffError);
  const shownPeople = staffItems.filter((i) => i.kind === "staff").length;
  const staffSubtitle = staff
    ? shownPeople < staff.summary.totalMatched
      ? `${shownPeople}/${staff.summary.totalMatched} shown · ${staff.summary.hiringGap} gap`
      : `${staff.summary.totalMatched} matched · ${staff.summary.hiringGap} gap`
    : staffLoading
      ? "Loading…"
      : `${staffItems.length} items`;

  return [
    {
      id: "group-roles",
      label: "Team Roles",
      color: "#0f766e",
      sequential: false,
      subtitle: `${Math.min(8, plan.teamRoles.length)} items`,
      items: plan.teamRoles.slice(0, 8).map((role) => ({
        id: `role-${role.id}`,
        label: role.title,
        subtitle: `${role.count}× · ${role.level}${role.critical ? " · critical" : ""}`,
        kind: "role",
        detail: role.skills?.slice(0, 4).join(" · ") || role.responsibilities?.slice(0, 2).join(" · "),
      })),
    },
    {
      id: "group-staff",
      label: "Staff",
      color: "#d97706",
      sequential: false,
      subtitle: staffSubtitle,
      items: staffItems,
    },
    {
      id: "group-tech",
      label: "Tech Stack",
      color: "#0284c7",
      sequential: false,
      subtitle: `${Math.min(8, plan.techStack.length)} items`,
      items: plan.techStack.slice(0, 8).map((tech) => ({
        id: `tech-${tech.id}`,
        label: tech.name,
        subtitle: `${tech.category} · ${tech.priority}`,
        kind: "tech",
        detail: tech.reason,
      })),
    },
    {
      id: "group-phases",
      label: "Phases",
      color: "#db2777",
      sequential: true,
      subtitle: `${plan.phases.length} items`,
      items: plan.phases.map((phase, i) => ({
        id: `phase-${phase.id}`,
        label: phase.name,
        subtitle: `${phase.durationWeeks}w · step ${i + 1}`,
        kind: "phase",
        detail: phase.deliverables?.slice(0, 3).join(" · "),
      })),
    },
    {
      id: "group-skills",
      label: "Skills",
      color: "#059669",
      sequential: false,
      subtitle: `${Math.min(8, plan.skills.length)} items`,
      items: plan.skills.slice(0, 8).map((skill) => ({
        id: `skill-${skill.id}`,
        label: skill.skill,
        subtitle: `${skill.category} · ${skill.level}`,
        kind: "skill",
        detail: skill.rolesNeeding?.slice(0, 3).join(" · "),
      })),
    },
  ];
}

function branchBlockHeight(branch: BranchDef, expanded: boolean): number {
  if (!expanded) return GROUP_H;
  if (branch.sequential) return Math.max(GROUP_H, LEAF_H);
  const n = Math.max(1, branch.items.length);
  return n * LEAF_H + (n - 1) * LEAF_GAP_Y;
}

function buildMindMap(
  plan: ProjectPlan,
  branches: BranchDef[],
  expanded: Record<string, boolean>,
  onToggle: (branchId: string) => void
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const heights = branches.map((b) => branchBlockHeight(b, !!expanded[b.id]));
  const totalH =
    heights.reduce((s, h) => s + h, 0) + BRANCH_GAP_Y * Math.max(0, branches.length - 1);
  const projectY = Math.max(0, (totalH - PROJECT_H) / 2);

  nodes.push({
    id: "project",
    type: "planNode",
    position: { x: PROJECT_X, y: projectY },
    data: {
      label: plan.projectName,
      subtitle: `${plan.totalTeamSize} people · ${plan.phases.length} phases · ${plan.riskLevel} risk`,
      kind: "project",
      detail: plan.summary,
    },
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
  });

  let cursorY = 0;
  branches.forEach((branch, bi) => {
    const open = !!expanded[branch.id];
    const blockH = heights[bi];
    const groupY = cursorY + (blockH - GROUP_H) / 2;

    nodes.push({
      id: branch.id,
      type: "planNode",
      position: { x: GROUP_X, y: groupY },
      data: {
        label: branch.label,
        subtitle: branch.subtitle,
        kind: "group",
        detail: `${branch.label} for ${plan.projectName}`,
        branchId: branch.id,
        expandable: true,
        expanded: open,
        onToggle,
      },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    });

    edges.push({
      id: `e-project-${branch.id}`,
      source: "project",
      target: branch.id,
      type: "mind",
      animated: false,
      style: { stroke: branch.color, strokeWidth: 1.6, strokeDasharray: "5 4" },
    });

    if (open) {
      if (branch.sequential) {
        branch.items.forEach((item, index) => {
          const x = LEAF_X + index * (LEAF_W + PHASE_GAP_X);
          const y = cursorY + (blockH - LEAF_H) / 2;
          nodes.push({
            id: item.id,
            type: "planNode",
            position: { x, y },
            data: {
              label: item.label,
              subtitle: item.subtitle,
              kind: item.kind,
              detail: item.detail,
              profile: item.profile,
            },
            sourcePosition: Position.Right,
            targetPosition: Position.Left,
          });
          if (index === 0) {
            edges.push({
              id: `e-${branch.id}-${item.id}`,
              source: branch.id,
              target: item.id,
              type: "mind",
              style: { stroke: branch.color, strokeWidth: 1.5 },
              markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: branch.color },
            });
          } else {
            const prev = branch.items[index - 1];
            edges.push({
              id: `e-seq-${prev.id}-${item.id}`,
              source: prev.id,
              target: item.id,
              type: "mind",
              animated: true,
              label: "next",
              style: { stroke: "#fb7185", strokeWidth: 1.5 },
              markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#fb7185" },
            });
          }
        });
      } else {
        const stackH =
          branch.items.length * LEAF_H + Math.max(0, branch.items.length - 1) * LEAF_GAP_Y;
        const startY = cursorY + (blockH - stackH) / 2;
        branch.items.forEach((item, index) => {
          const y = startY + index * (LEAF_H + LEAF_GAP_Y);
          nodes.push({
            id: item.id,
            type: "planNode",
            position: { x: LEAF_X, y },
            data: {
              label: item.label,
              subtitle: item.subtitle,
              kind: item.kind,
              detail: item.detail,
              profile: item.profile,
            },
            sourcePosition: Position.Right,
            targetPosition: Position.Left,
          });
          edges.push({
            id: `e-${branch.id}-${item.id}`,
            source: branch.id,
            target: item.id,
            type: "mind",
            style: { stroke: "#94a3b8", strokeWidth: 1.2 },
          });
        });
      }
    }

    cursorY += blockH + BRANCH_GAP_Y;
  });

  return { nodes, edges };
}

function toMatchPayload(json: StaffMatchResponse | null): MatchPayload | null {
  if (!json) return null;

  const people: StaffPerson[] = [];
  const gaps: StaffGap[] = [];
  for (const m of json.matches ?? []) {
    for (const person of m.matched ?? []) {
      people.push({
        employeeId: person.employeeId,
        name: person.name,
        roleTitle: m.roleTitle,
        matchScore: person.matchScore,
        availabilityPct: person.availabilityPct,
        seniority: person.seniority,
        profile: person.profile,
      });
    }
    if (m.gap > 0) gaps.push({ roleTitle: m.roleTitle, gap: m.gap });
  }

  return {
    people,
    gaps,
    summary: {
      totalMatched: json.summary?.totalMatched ?? people.length,
      hiringGap: json.summary?.hiringGap ?? gaps.reduce((s, g) => s + g.gap, 0),
      filled: json.summary?.filled ?? 0,
      partial: json.summary?.partial ?? 0,
      unfilled: json.summary?.unfilled ?? 0,
    },
  };
}

const FIT_OPTS = { padding: 0.18, duration: 280, maxZoom: 1.0, minZoom: 0.55 } as const;

const DEFAULT_EXPANDED: Record<string, boolean> = {
  "group-roles": true,
  "group-staff": false,
  "group-tech": false,
  "group-phases": true,
  "group-skills": false,
};

function GraphZoomToolbar({ className }: { className?: string }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <div
      className={cn(
        "flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm",
        className
      )}
    >
      <button
        type="button"
        onClick={() => zoomIn({ duration: 200 })}
        className="flex h-8 w-8 items-center justify-center text-slate-700 hover:bg-slate-50"
        aria-label="Zoom in"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => zoomOut({ duration: 200 })}
        className="flex h-8 w-8 items-center justify-center border-l border-slate-100 text-slate-700 hover:bg-slate-50"
        aria-label="Zoom out"
      >
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => fitView({ ...FIT_OPTS, duration: 200 })}
        className="flex h-8 w-8 items-center justify-center border-l border-slate-100 text-slate-700 hover:bg-slate-50"
        aria-label="Fit view"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function NodeDetailPopup({
  data,
  onClose,
}: {
  data: PlanNodeData;
  onClose: () => void;
}) {
  if (data.profile) {
    return (
      <div className="max-h-[min(52vh,420px)] overflow-y-auto overscroll-contain rounded-2xl shadow-xl">
        <TeammateProfileCard profile={data.profile} compact onClose={onClose} />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {data.kind}
          </p>
          <h3 className="font-heading text-sm font-semibold text-slate-900">{data.label}</h3>
          {data.subtitle && <p className="mt-0.5 text-xs text-slate-500">{data.subtitle}</p>}
          {data.detail && (
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{data.detail}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function GraphCanvas({
  nodes,
  edges,
  onSelect,
  fitToken,
}: {
  nodes: Node[];
  edges: Edge[];
  onSelect: (data: PlanNodeData | null) => void;
  /** Bump only when the viewport should re-center (new plan / collapse), not on every rematch. */
  fitToken: string;
}) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    const t = setTimeout(() => fitView({ ...FIT_OPTS }), 60);
    return () => clearTimeout(t);
  }, [fitToken, fitView]);

  const onNodeClick = useCallback(
    (_event: MouseEvent, node: Node) => {
      const data = node.data as PlanNodeData;
      if (data.kind === "group") {
        onSelect(null);
        return;
      }
      onSelect(data);
    },
    [onSelect]
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onInit={() => fitView({ ...FIT_OPTS })}
      onNodeClick={onNodeClick}
      minZoom={0.45}
      maxZoom={1.6}
      nodesDraggable
      nodesConnectable={false}
      elementsSelectable
      panOnDrag
      zoomOnScroll
      zoomOnPinch
      proOptions={{ hideAttribution: true }}
      defaultEdgeOptions={{ type: "mind" }}
    >
      <Background gap={22} size={1} color="#e2e8f0" />
      <Panel position="top-left" className="!m-3">
        <GraphZoomToolbar />
      </Panel>
      <MiniMap
        className="!bottom-3 !right-3 !m-0 !h-24 !w-36 !rounded-xl !border !border-slate-200 !bg-white !shadow-md"
        pannable
        zoomable
        nodeColor={(n) => {
          const kind = (n.data as PlanNodeData | undefined)?.kind;
          if (kind === "project") return "#0f766e";
          if (kind === "role") return "#5eead4";
          if (kind === "staff") return "#fbbf24";
          if (kind === "gap") return "#fda4af";
          if (kind === "tech") return "#7dd3fc";
          if (kind === "phase") return "#f9a8d4";
          if (kind === "skill") return "#6ee7b7";
          if (kind === "group") return "#e2e8f0";
          return "#cbd5e1";
        }}
      />
    </ReactFlow>
  );
}

function PlanGraphInner({ plan }: Props) {
  const {
    data: staffResponse,
    loading: staffLoading,
    error: staffError,
    rematch,
    hasMatch,
  } = useStaffMatch(plan.teamRoles);
  const staff = useMemo(() => toMatchPayload(staffResponse), [staffResponse]);
  const [selected, setSelected] = useState<PlanNodeData | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(DEFAULT_EXPANDED);
  const [fitToken, setFitToken] = useState(`${plan.id}:init`);

  // Regenerating a plan must reset branch open-state and recenter — otherwise
  // "Expand all" + auto-fit zooms the map into a skinny vertical strip.
  useEffect(() => {
    setExpanded(DEFAULT_EXPANDED);
    setSelected(null);
    setFitToken(`${plan.id}:${Date.now()}`);
  }, [plan.id]);

  const onToggle = useCallback((branchId: string) => {
    setExpanded((prev) => ({ ...prev, [branchId]: !prev[branchId] }));
  }, []);

  const branches = useMemo(
    () => buildBranches(plan, staff, staffLoading, staffError),
    [plan, staff, staffLoading, staffError]
  );

  const { nodes, edges } = useMemo(
    () => buildMindMap(plan, branches, expanded, onToggle),
    [plan, branches, expanded, onToggle]
  );

  const expandAll = () => {
    setExpanded({
      "group-roles": true,
      "group-staff": true,
      "group-tech": true,
      "group-phases": true,
      "group-skills": true,
    });
    // Keep current zoom — fitting the full expanded tree is what crushed the layout.
  };

  const collapseAll = () => {
    setExpanded({
      "group-roles": false,
      "group-staff": false,
      "group-tech": false,
      "group-phases": false,
      "group-skills": false,
    });
    setFitToken(`${plan.id}:collapse:${Date.now()}`);
  };

  const onRematch = async () => {
    // Focus the Staff branch only so rematch doesn't explode the whole map.
    setExpanded({
      "group-roles": false,
      "group-staff": true,
      "group-tech": false,
      "group-phases": false,
      "group-skills": false,
    });
    setSelected(null);
    await rematch();
    setFitToken(`${plan.id}:staff:${Date.now()}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold text-slate-900">Plan graph</h2>
          <p className="text-xs text-slate-400">
            Horizontal mind map — expand one branch at a time for a clearer layout. Click a node for
            details.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
          >
            Collapse all
          </button>
          <button
            type="button"
            onClick={() => void onRematch()}
            disabled={staffLoading || plan.teamRoles.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
          >
            {staffLoading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            {hasMatch ? "Re-match roster" : "Match roster"}
          </button>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
            <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-800">Roles</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-800">
              Staff
              {staffLoading && <Loader2 className="h-3 w-3 animate-spin" />}
            </span>
            <span className="rounded-md bg-sky-50 px-2 py-1 text-sky-800">Tech</span>
            <span className="rounded-md bg-pink-50 px-2 py-1 text-pink-800">Phases</span>
            <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-800">Skills</span>
          </div>
        </div>
      </div>

      <div className="relative h-[min(62vh,560px)] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafb] shadow-inner lg:h-[min(68vh,640px)]">
        <GraphCanvas
          key={plan.id}
          nodes={nodes}
          edges={edges}
          onSelect={setSelected}
          fitToken={fitToken}
        />
        {selected && (
          <div
            className="absolute bottom-28 right-3 z-20 w-[min(100%-1.5rem,320px)]"
            role="dialog"
            aria-label="Node details"
          >
            <NodeDetailPopup data={selected} onClose={() => setSelected(null)} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function PlanGraphView({ plan }: Props) {
  return (
    <ReactFlowProvider key={plan.id}>
      <PlanGraphInner plan={plan} />
    </ReactFlowProvider>
  );
}
