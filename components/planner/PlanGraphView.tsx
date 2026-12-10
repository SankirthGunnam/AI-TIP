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
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ProjectPlan, TeamRole } from "@/types/plan";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface Props {
  plan: ProjectPlan;
}

type PlanNodeKind = "project" | "group" | "role" | "tech" | "phase" | "skill" | "staff" | "gap";

type PlanNodeData = {
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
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

const NODE_W = 176;
const NODE_H = 52;
const COL_GAP = 40;
const ROW_GAP = 16;
const PROJECT_Y = 12;
const GROUP_Y = 112;
const ITEM_START_Y = 196;

function PlanNode({ data }: NodeProps) {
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
        "flex flex-col justify-center rounded-xl border px-3 py-2 text-left shadow-sm",
        isProject ? "h-[64px] w-[240px]" : "h-[52px] w-[176px]",
        styles[d.kind]
      )}
    >
      {!isProject && (
        <Handle type="target" position={Position.Top} className="!bg-slate-400 !w-2 !h-2 !border-0" />
      )}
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
      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !w-2 !h-2 !border-0" />
    </div>
  );
}

const nodeTypes = { planNode: PlanNode };

type LaneItem = {
  id: string;
  label: string;
  subtitle?: string;
  kind: PlanNodeKind;
};

type Lane = {
  id: string;
  label: string;
  color: string;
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
    return [{ id: "staff-empty", label: "No staff yet", subtitle: "Run match from Roles", kind: "gap" }];
  }

  // Prefer showing one person per role first so every role is represented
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

  const people = prioritized.slice(0, 10).map((p) => ({
    id: `staff-${p.employeeId}`,
    label: p.name,
    subtitle: `${p.roleTitle} · ${p.matchScore}% match`,
    kind: "staff" as const,
  }));

  const remainingSlots = Math.max(0, 10 - people.length);
  const gaps = staff.gaps.slice(0, remainingSlots).map((g) => ({
    id: `gap-${g.roleTitle}`,
    label: `Open: ${g.roleTitle}`,
    subtitle: `Hiring gap · need ${g.gap}`,
    kind: "gap" as const,
  }));

  const items = [...people, ...gaps];
  if (items.length === 0) {
    return [{ id: "staff-none", label: "No matches", subtitle: "Widen skills or hire", kind: "gap" }];
  }
  return items;
}

function buildGraph(
  plan: ProjectPlan,
  staff: MatchPayload | null,
  staffLoading: boolean,
  staffError: string
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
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

  const lanes: Lane[] = [
    {
      id: "group-roles",
      label: "Team Roles",
      color: "#0f766e",
      items: plan.teamRoles.slice(0, 8).map((role) => ({
        id: `role-${role.id}`,
        label: role.title,
        subtitle: `${role.count}× · ${role.level}${role.critical ? " · critical" : ""}`,
        kind: "role",
      })),
    },
    {
      id: "group-staff",
      label: "Staff",
      color: "#d97706",
      items: staffItems,
    },
    {
      id: "group-tech",
      label: "Tech Stack",
      color: "#0891b2",
      items: plan.techStack.slice(0, 8).map((tech) => ({
        id: `tech-${tech.id}`,
        label: tech.name,
        subtitle: `${tech.category} · ${tech.priority}`,
        kind: "tech",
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
        kind: "phase",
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
        kind: "skill",
      })),
    },
  ];

  const colCount = lanes.length;
  const totalWidth = colCount * NODE_W + (colCount - 1) * COL_GAP;
  const projectW = 240;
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
    const groupSubtitle = lane.id === "group-staff" ? staffSubtitle : `${lane.items.length} items`;

    nodes.push({
      id: lane.id,
      type: "planNode",
      position: { x, y: GROUP_Y },
      data: {
        label: lane.label,
        subtitle: groupSubtitle,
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

      if (index === 0) {
        edges.push({
          id: `e-${lane.id}-${item.id}`,
          source: lane.id,
          target: item.id,
          type: "smoothstep",
          style: {
            stroke: lane.id === "group-phases" ? lane.color : "#94a3b8",
            strokeWidth: 1.25,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: lane.id === "group-phases" ? lane.color : "#94a3b8",
          },
        });
      } else {
        const prev = lane.items[index - 1];
        const isPhaseChain = lane.id === "group-phases";
        edges.push({
          id: `e-${prev.id}-${item.id}`,
          source: prev.id,
          target: item.id,
          type: "smoothstep",
          animated: isPhaseChain,
          style: {
            stroke: isPhaseChain ? "#fb7185" : "#cbd5e1",
            strokeWidth: isPhaseChain ? 1.5 : 1.1,
          },
          markerEnd: isPhaseChain
            ? { type: MarkerType.ArrowClosed, width: 14, height: 14, color: "#fb7185" }
            : undefined,
        });
      }
    });
  });

  return { nodes, edges };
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

export default function PlanGraphView({ plan }: Props) {
  const [staff, setStaff] = useState<MatchPayload | null>(null);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState("");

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

  const onInit = useCallback((instance: { fitView: (opts?: object) => void }) => {
    instance.fitView({ padding: 0.16, duration: 280 });
  }, []);

  // Re-fit when staff column finishes loading so columns stay framed
  const fitKey = `${staffLoading}-${staff?.summary.totalMatched ?? 0}`;
  useEffect(() => {
    // fitView handled via remount key on ReactFlow below
  }, [fitKey]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold text-slate-900">Plan graph</h2>
          <p className="text-xs text-slate-400">
            Five columns: Roles · Staff · Tech · Phases · Skills. Matched from the org roster.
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

      <div className="h-[min(78vh,720px)] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#f8fafb] shadow-inner">
        <ReactFlow
          key={fitKey}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onInit={onInit}
          fitView
          minZoom={0.15}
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
      </div>
    </div>
  );
}
