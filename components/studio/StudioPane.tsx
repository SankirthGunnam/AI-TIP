"use client";

import { useEffect, useState } from "react";
import { GitFork, RefreshCw } from "lucide-react";
import { ProjectPlan } from "@/types/plan";
import PlanGraphView from "@/components/planner/PlanGraphView";
import TeamRolesBoard from "@/components/planner/TeamRolesBoard";
import TechStackBoard from "@/components/planner/TechStackBoard";
import PhasesBoard from "@/components/planner/PhasesBoard";
import SkillsBoard from "@/components/planner/SkillsBoard";
import StaffingBoard from "@/components/planner/StaffingBoard";
import { cn } from "@/lib/utils";
import { clearStaffMatchCache } from "@/lib/staff-match-store";

type StudioTab = "mindmap" | "team" | "staff" | "tech" | "phases" | "skills";

interface Props {
  plan: ProjectPlan | null;
  loading: boolean;
  onRegenerate: () => void;
}

export default function StudioPane({ plan: incoming, loading, onRegenerate }: Props) {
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
            onClick={onRegenerate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Regenerate
          </button>
        )}
      </div>

      {!plan ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_top,_#eef6f5,_#ffffff_55%)] px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <GitFork className="h-7 w-7" />
          </div>
          <div className="max-w-sm space-y-1">
            <p className="font-heading text-lg font-semibold text-slate-900">Your mind map lives here</p>
            <p className="text-sm text-slate-500">
              Start a plan from the chat on the left. We’ll open an interactive tree with roles, staff,
              tech, phases, and skills.
            </p>
          </div>
          <div className="mt-2 grid w-full max-w-md grid-cols-2 gap-2 sm:grid-cols-3">
            {["Team", "Staff", "Tech", "Phases", "Skills", "Graph"].map((label) => (
              <div
                key={label}
                className="rounded-xl border border-dashed border-slate-200 bg-white/70 px-3 py-4 text-xs font-medium text-slate-400"
              >
                {label}
              </div>
            ))}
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
