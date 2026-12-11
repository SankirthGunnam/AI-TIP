"use client";

import { useEffect, useState } from "react";
import { Clock3, GitFork, RefreshCw, Trash2 } from "lucide-react";
import { ProjectPlan } from "@/types/plan";
import PlanGraphView from "@/components/planner/PlanGraphView";
import TeamRolesBoard from "@/components/planner/TeamRolesBoard";
import TechStackBoard from "@/components/planner/TechStackBoard";
import PhasesBoard from "@/components/planner/PhasesBoard";
import SkillsBoard from "@/components/planner/SkillsBoard";
import StaffingBoard from "@/components/planner/StaffingBoard";
import { cn } from "@/lib/utils";
import { clearStaffMatchCache } from "@/lib/staff-match-store";
import { removeRecentProject, type RecentProject } from "@/lib/recent-projects";
import { DOMAIN_LABELS } from "@/lib/plan-utils";

type StudioTab = "mindmap" | "team" | "staff" | "tech" | "phases" | "skills";

interface Props {
  plan: ProjectPlan | null;
  loading: boolean;
  onReviseBrief: () => void;
  recentProjects: RecentProject[];
  onOpenRecent: (project: RecentProject) => void;
  onRecentChanged: (projects: RecentProject[]) => void;
}

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default function StudioPane({
  plan: incoming,
  loading,
  onReviseBrief,
  recentProjects,
  onOpenRecent,
  onRecentChanged,
}: Props) {
  const [tab, setTab] = useState<StudioTab>("mindmap");
  const [plan, setPlan] = useState<ProjectPlan | null>(incoming);

  useEffect(() => {
    setPlan(incoming);
    if (incoming) {
      clearStaffMatchCache();
      setTab("mindmap");
    }
  }, [incoming]);

  const tabs: Array<{ id: StudioTab; label: string; icon?: boolean }> = [
    { id: "mindmap", label: "Mind map", icon: true },
    { id: "team", label: "Team" },
    { id: "staff", label: "Staff" },
    { id: "tech", label: "Tech" },
    { id: "phases", label: "Phases" },
    { id: "skills", label: "Skills" },
  ];

  const deleteRecent = (id: string) => {
    onRecentChanged(removeRecentProject(id));
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
        <div>
          <h2 className="font-heading text-base font-semibold text-slate-900">
            {plan?.projectName ?? "Plan canvas"}
          </h2>
          <p className="text-xs text-slate-500">
            {plan
              ? "Mind map and editable widgets"
              : "Your plan appears here after you create one in chat"}
          </p>
        </div>
        {plan && (
          <button
            type="button"
            onClick={onReviseBrief}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            title="Reopen the plan brief so you can edit details before regenerating"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Revise brief
          </button>
        )}
      </div>

      {!plan ? (
        <div className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_#eef6f5,_#ffffff_55%)] px-5 py-6">
          <div className="mx-auto flex max-w-lg flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <GitFork className="h-7 w-7" />
            </div>
            <p className="mt-4 font-heading text-lg font-semibold text-slate-900">
              Your mind map lives here
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Fill the plan brief on the left, or reopen a recent project below.
            </p>
          </div>

          <div className="mx-auto mt-8 max-w-lg">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Clock3 className="h-3.5 w-3.5" />
              Recent projects
            </div>
            {recentProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-8 text-center text-sm text-slate-400">
                No recent plans yet. Generate one from the chat brief and it will show up here.
              </div>
            ) : (
              <ul className="space-y-2">
                {recentProjects.map((project) => (
                  <li key={project.id}>
                    <div className="group flex items-stretch gap-1 rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-teal-200">
                      <button
                        type="button"
                        onClick={() => onOpenRecent(project)}
                        className="min-w-0 flex-1 px-4 py-3 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate font-heading text-sm font-semibold text-slate-900">
                            {project.name}
                          </p>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {formatWhen(project.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{project.summary}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-medium text-slate-500">
                          <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-teal-800">
                            {DOMAIN_LABELS[project.domain] ?? project.domain}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
                            {project.teamSize} people
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 capitalize">
                            {project.riskLevel} risk
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecent(project.id)}
                        className="shrink-0 rounded-r-2xl px-3 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove ${project.name} from recent`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="border-b border-slate-100 px-3 py-2">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition",
                    tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  {t.icon && <GitFork className="h-3.5 w-3.5" />}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
            {tab === "mindmap" && <PlanGraphView plan={plan} />}
            {tab === "team" && (
              <TeamRolesBoard
                roles={plan.teamRoles}
                onChange={(roles) => setPlan({ ...plan, teamRoles: roles })}
              />
            )}
            {tab === "staff" && <StaffingBoard roles={plan.teamRoles} />}
            {tab === "tech" && (
              <TechStackBoard
                techStack={plan.techStack}
                onChange={(tech) => setPlan({ ...plan, techStack: tech })}
              />
            )}
            {tab === "phases" && (
              <PhasesBoard
                phases={plan.phases}
                onChange={(phases) => setPlan({ ...plan, phases })}
              />
            )}
            {tab === "skills" && (
              <SkillsBoard
                skills={plan.skills}
                onChange={(skills) => setPlan({ ...plan, skills })}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
