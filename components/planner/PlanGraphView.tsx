"use client";

import { useMemo, useCallback, useEffect, useState } from "react";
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
  useReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import "@xyflow/react/dist/style.css";
import { ProjectPlan, TeamRole } from "@/types/plan";
import { cn } from "@/lib/utils";
import { Loader2, X } from "lucide-react";

interface Props {
  plan: ProjectPlan;
}

type PlanNodeKind = "project" | "group" | "role" | "tech" | "phase" | "skill" | "staff" | "gap";

type PlanNodeData = {
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
  detail?: string;
};

type StaffPerson = {
  employeeId: string;
  name: string;
  roleTitle: string;
  matchScore: number;
  availabilityPct: number;
  seniority: string;
};

type StaffGap = {
  roleTitle: string;
  gap: number;
};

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

const NODE_W = 178;
const NODE_H = 58;
const PROJECT_W = 220;
const PROJECT_H = 72;

function PlanNode({ data, selected }: NodeProps) {
  const d = data as PlanNodeData;
  const styles: Record<PlanNodeKind, string> = {
    project: "border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-900/15",
    group: "border-slate-300 bg-white text-slate-800 font-heading",
    role: "border-teal-200 bg-teal-50 text-teal-950",
    tech: "border-cyan-200 bg-cyan-50 text-cyan-950",
    phase: "border-pink-200 bg-pink-50 text-pink-950",
    skill: "border-emerald-200 bg-emerald-50 text-emerald-950",
    staff: "border-amber-200 bg-amber-50 text-amber-950",
    gap: "border-rose-200 bg-rose-50 text-rose-950 border-dashed",
  };

  const isProject = d.kind === "project";

  return (
    <div
      className={cn(
        "flex cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 text-left shadow-sm transition-shadow hover:shadow-md",
        isProject ? "h-[72px] w-[220px]" : "h-[58px] w-[178px]",
        styles[d.kind],
        selected && "ring-2 ring-teal-600 ring-offset-2"
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400 !h-2 !w-2 !border-0" />
      <div className={cn("truncate text-[12px] font-semibold leading-tight", isProject && "text-sm")}>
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
      <Handle type="source" position={Position.Right} className="!bg-slate-400 !h-2 !w-2 !border-0" />
    </div>
  );
}

const nodeTypes = { planNode: PlanNode };

type LaneItem = {
  id: string;
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
  detail?: string;
};

type Branch = {
  id: string;
  label: string;
  color: string;
  sequential: boolean;
  items: LaneItem[];
};

function buildStaffItems(staff: MatchPayload | null, loading: boolean, error: string): LaneItem[] {
  if (loading) {
    return [{ id: "staff-loading", label: "Matching roster…", subtitle: "Sample org employees", kind: "staff" }];
  }
  if (error) {
    return [{ id: "staff-error", label: "Staff match failed", subtitle: error.slice(0, 48), kind: "gap" }];
  }
  if (!staff) {
    return [{ id: "staff-empty", label: "No staff yet", subtitle: "Waiting for match", kind: "gap" }];
  }

  const byRole = new Map<string, StaffPerson[]>();
  for (const p of staff.people) {
    const list = byRole.get(p.roleTitle) ?? [];
    list.push(p);
    byRole.set(p.roleTitle, list);
  }
  const prioritized: StaffPerson[] = [];
  for (const list of byRole.values()) {
    if (list[0]) prioritized.push(list[0]);
  }
  for (const list of byRole.values()) {
    for (const p of list.slice(1)) prioritized.push(p);
  }

  const people = prioritized.slice(0, 8).map((p) => ({
    id: `staff-${p.employeeId}`,
    label: p.name,
    subtitle: `${p.roleTitle} · ${p.matchScore}%`,
    kind: "staff" as const,
    detail: `${p.seniority} · ${p.availabilityPct}% available · matched to ${p.roleTitle}`,
  }));

  const remainingSlots = Math.max(0, 8 - people.length);
  const gaps = staff.gaps.slice(0, remainingSlots).map((g) => ({
    id: `gap-${g.roleTitle}`,
    label: `Open: ${g.roleTitle}`,
    subtitle: `Hiring gap · need ${g.gap}`,
    kind: "gap" as const,
    detail: `Still need ${g.gap} person(s) for ${g.roleTitle}`,
  }));

  const items = [...people, ...gaps];
  if (items.length === 0) {
    return [{ id: "staff-none", label: "No matches", subtitle: "Widen skills or hire", kind: "gap" }];
  }
  return items;
}

function layoutTree(nodes: Node[], edges: Edge[]): Node[] {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: "LR",
    nodesep: 36,
    ranksep: 90,
    marginx: 32,
    marginy: 32,
  });

  nodes.forEach((node) => {
    const isProject = node.id === "project";
    g.setNode(node.id, {
      width: isProject ? PROJECT_W : NODE_W,
      height: isProject ? PROJECT_H : NODE_H,
    });
  });
  edges.forEach((edge) => g.setEdge(edge.source, edge.target));
  dagre.layout(g);

  // Dagre LR often stacks sibling branches bottom→top; flip Y so Roles stays on top.
  const laid = nodes.map((node) => {
    const pos = g.node(node.id);
    const isProject = node.id === "project";
    const w = isProject ? PROJECT_W : NODE_W;
    const h = isProject ? PROJECT_H : NODE_H;
    return {
      ...node,
      position: { x: pos.x - w / 2, y: -(pos.y - h / 2) },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    };
  });
  const minY = Math.min(...laid.map((n) => n.position.y));
  return laid.map((node) => ({
    ...node,
    position: { x: node.position.x, y: node.position.y - minY + 24 },
  }));
}

function buildGraph(
  plan: ProjectPlan,
  staff: MatchPayload | null,
  staffLoading: boolean,
  staffError: string
): { nodes: Node[]; edges: Edge[] } {
  const rawNodes: Node[] = [];
  const edges: Edge[] = [];

  const staffItems = buildStaffItems(staff, staffLoading, staffError);
  const shownPeople = staffItems.filter((i) => i.kind === "staff").length;
  const staffSubtitle = staff
    ? shownPeople < staff.summary.totalMatched
      ? `${shownPeople}/${staff.summary.totalMatched} shown · ${staff.summary.hiringGap} gap`
      : `${staff.summary.totalMatched} matched · ${staff.summary.hiringGap} gap`
    : staffLoading
      ? "Loading…"
      : `${staffItems.length} items`;

  const branches: Branch[] = [
    {
      id: "group-roles",
      label: "Team Roles",
      color: "#0f766e",
      sequential: false,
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
      items: staffItems,
    },
    {
      id: "group-tech",
      label: "Tech Stack",
      color: "#0891b2",
      sequential: false,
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
      items: plan.skills.slice(0, 8).map((skill) => ({
        id: `skill-${skill.id}`,
        label: skill.skill,
        subtitle: `${skill.category} · ${skill.level}`,
        kind: "skill",
        detail: skill.rolesNeeding?.slice(0, 3).join(" · "),
      })),
    },
  ];

  const projectId = "project";
  rawNodes.push({
    id: projectId,
    type: "planNode",
    position: { x: 0, y: 0 },
    data: {
      label: plan.projectName,
      subtitle: `${plan.totalTeamSize} people · ${plan.phases.length} phases · ${plan.riskLevel} risk`,
      kind: "project",
      detail: plan.summary,
    },
  });

  // Horizontal tree: Project → branch hubs → leaf peers (phases chain left→right)
  branches.forEach((branch) => {
    const subtitle = branch.id === "group-staff" ? staffSubtitle : `${branch.items.length} items`;
    rawNodes.push({
      id: branch.id,
      type: "planNode",
      position: { x: 0, y: 0 },
      data: {
        label: branch.label,
        subtitle,
        kind: "group",
        detail: `${branch.label} branch for ${plan.projectName}`,
      },
    });

    edges.push({
      id: `e-${projectId}-${branch.id}`,
      source: projectId,
      target: branch.id,
      type: "smoothstep",
      animated: true,
      style: { stroke: branch.color, strokeWidth: 1.8 },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: branch.color },
    });

    branch.items.forEach((item, index) => {
      rawNodes.push({
        id: item.id,
        type: "planNode",
        position: { x: 0, y: 0 },
        data: {
          label: item.label,
          subtitle: item.subtitle,
          kind: item.kind,
          detail: item.detail,
        },
      });

      if (branch.sequential) {
        if (index === 0) {
          edges.push({
            id: `e-${branch.id}-${item.id}`,
            source: branch.id,
            target: item.id,
            type: "smoothstep",
            style: { stroke: branch.color, strokeWidth: 1.5 },
            markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: branch.color },
          });
        } else {
          const prev = branch.items[index - 1];
          edges.push({
            id: `e-seq-${prev.id}-${item.id}`,
            source: prev.id,
            target: item.id,
            type: "smoothstep",
            animated: true,
            label: "next",
            style: { stroke: "#fb7185", strokeWidth: 1.5 },
            markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#fb7185" },
          });
        }
      } else {
        // Sibling leaves on the same branch — not a dependency stack
        edges.push({
          id: `e-${branch.id}-${item.id}`,
          source: branch.id,
          target: item.id,
          type: "smoothstep",
          style: { stroke: "#94a3b8", strokeWidth: 1.15 },
        });
      }
    });
  });

  return { nodes: layoutTree(rawNodes, edges), edges };
}

async function fetchStaffMatch(roles: TeamRole[]): Promise<MatchPayload> {
  const res = await fetch("/api/match-staff", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      roles: roles.map((r) => ({
        title: r.title,
        count: r.count,
        level: r.level,
        skills: r.skills,
      })),
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Match failed");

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
      });
    }
    if (m.gap > 0) {
      gaps.push({ roleTitle: m.roleTitle, gap: m.gap });
    }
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

function GraphCanvas({
  nodes,
  edges,
  selected,
  onSelect,
}: {
  nodes: Node[];
  edges: Edge[];
  selected: PlanNodeData | null;
  onSelect: (data: PlanNodeData | null) => void;
}) {
  const { fitView, setCenter, getNode } = useReactFlow();

  useEffect(() => {
    const t = setTimeout(() => fitView({ padding: 0.12, duration: 280 }), 60);
    return () => clearTimeout(t);
  }, [nodes, fitView]);

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      const data = node.data as PlanNodeData;
      onSelect(data);
      const n = getNode(node.id);
      if (n) {
        const w = node.id === "project" ? PROJECT_W : NODE_W;
        const h = node.id === "project" ? PROJECT_H : NODE_H;
        setCenter(n.position.x + w / 2, n.position.y + h / 2, {
          zoom: 1.05,
          duration: 320,
        });
      }
    },
    [getNode, onSelect, setCenter]
  );

  return (
    <>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={() => fitView({ padding: 0.12, duration: 280 })}
        onNodeClick={onNodeClick}
        onPaneClick={() => onSelect(null)}
        fitView
        minZoom={0.15}
        maxZoom={1.8}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        panOnDrag
        zoomOnScroll
        zoomOnPinch
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{ type: "smoothstep" }}
      >
        <Background gap={22} size={1} color="#dbe3e8" />
        <Controls showInteractive className="!bg-white !border-slate-200 !shadow-sm" />
        <MiniMap
          className="!bg-white !border-slate-200"
          pannable
          zoomable
          nodeColor={(n) => {
            const kind = (n.data as PlanNodeData | undefined)?.kind;
            if (kind === "project") return "#0f766e";
            if (kind === "role") return "#5eead4";
            if (kind === "staff") return "#fbbf24";
            if (kind === "gap") return "#fda4af";
            if (kind === "tech") return "#67e8f9";
            if (kind === "phase") return "#f9a8d4";
            if (kind === "skill") return "#6ee7b7";
            if (kind === "group") return "#e2e8f0";
            return "#cbd5e1";
          }}
        />
      </ReactFlow>

      {selected && (
        <div className="pointer-events-auto absolute bottom-4 left-4 right-4 z-10 mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur sm:left-auto sm:right-4 sm:mx-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {selected.kind}
              </p>
              <h3 className="font-heading text-base font-semibold text-slate-900">{selected.label}</h3>
              {selected.subtitle && <p className="mt-0.5 text-xs text-slate-500">{selected.subtitle}</p>}
              {selected.detail && <p className="mt-2 text-sm leading-relaxed text-slate-700">{selected.detail}</p>}
              <p className="mt-2 text-[11px] text-slate-400">Drag · scroll-zoom · pan · click for details</p>
            </div>
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function PlanGraphInner({ plan }: Props) {
  const [staff, setStaff] = useState<MatchPayload | null>(null);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState("");
  const [selected, setSelected] = useState<PlanNodeData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStaffLoading(true);
    setStaffError("");
    fetchStaffMatch(plan.teamRoles)
      .then((payload) => {
        if (!cancelled) setStaff(payload);
      })
      .catch((err: Error) => {
        if (!cancelled) setStaffError(err.message || "Match failed");
      })
      .finally(() => {
        if (!cancelled) setStaffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [plan.teamRoles]);

  const { nodes, edges } = useMemo(
    () => buildGraph(plan, staff, staffLoading, staffError),
    [plan, staff, staffLoading, staffError]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold text-slate-900">Plan graph</h2>
          <p className="text-xs text-slate-400">
            Horizontal tree: project → branches → leaves. Only Phases are sequenced.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-wide text-slate-500">
          <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-800">Roles</span>
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-800">
            Staff
            {staffLoading && <Loader2 className="h-3 w-3 animate-spin" />}
          </span>
          <span className="rounded-md bg-cyan-50 px-2 py-1 text-cyan-800">Tech</span>
          <span className="rounded-md bg-pink-50 px-2 py-1 text-pink-800">Phases</span>
          <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-800">Skills</span>
        </div>
      </div>

      <div className="relative h-[min(82vh,820px)] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafb] shadow-inner">
        <GraphCanvas nodes={nodes} edges={edges} selected={selected} onSelect={setSelected} />
      </div>
    </div>
  );
}

export default function PlanGraphView({ plan }: Props) {
  return (
    <ReactFlowProvider>
      <PlanGraphInner plan={plan} />
    </ReactFlowProvider>
  );
}
