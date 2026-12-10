"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProjectPlan, ProjectInput } from "@/types/plan";
import PlanSummary from "./PlanSummary";
import TeamRolesBoard from "./TeamRolesBoard";
import TechStackBoard from "./TechStackBoard";
import PhasesBoard from "./PhasesBoard";
import SkillsBoard from "./SkillsBoard";
import StaffingBoard from "./StaffingBoard";
import PlanGraphView from "./PlanGraphView";
import { Users, Code2, Calendar, BookOpen, UserCheck, LayoutGrid, GitFork } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  plan: ProjectPlan;
  input: ProjectInput;
  onRegenerate: () => void;
}

type ViewMode = "widgets" | "graph";

export default function PlanDashboard({ plan: initialPlan, input, onRegenerate }: Props) {
  const [plan, setPlan] = useState<ProjectPlan>(initialPlan);
  const [tab, setTab] = useState("team");
  const [viewMode, setViewMode] = useState<ViewMode>("widgets");

  const handleExport = () => {
    const exportData = {
      ...plan,
      exportedAt: new Date().toISOString(),
      projectInput: input,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${plan.projectName.replace(/\s+/g, "-").toLowerCase()}-plan.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PlanSummary
        plan={plan}
        domain={input.domain}
        complexity={input.complexity}
        durationMonths={input.durationMonths}
        onRegenerate={onRegenerate}
        onExport={handleExport}
      />

      {/* Widgets ↔ Graph switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-800">Plan view</p>
          <p className="text-xs text-slate-400">
            Switch between editable cards and a relationship graph
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setViewMode("widgets")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              viewMode === "widgets"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            )}
          >
            <LayoutGrid className="h-4 w-4" />
            Widgets
          </button>
          <button
            type="button"
            onClick={() => setViewMode("graph")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              viewMode === "graph"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            )}
          >
            <GitFork className="h-4 w-4" />
            Graph
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === "graph" ? (
          <motion.div
            key="graph"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <PlanGraphView plan={plan} />
          </motion.div>
        ) : (
          <motion.div
            key="widgets"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <Tabs value={tab} onValueChange={setTab} className="w-full">
              <div className="sticky top-14 z-40 -mx-4 border-b border-slate-200/70 bg-[#f4f7f8]/95 px-4 py-2 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                <TabsList className="tabs-scroll h-auto w-full justify-start gap-1 rounded-xl bg-white/80 p-1 shadow-sm shadow-slate-900/5 sm:grid sm:grid-cols-5 sm:overflow-visible">
                  <TabsTrigger
                    value="team"
                    className="min-w-[5.5rem] shrink-0 gap-1.5 rounded-lg px-3 py-2.5 text-xs sm:min-w-0 sm:text-sm"
                  >
                    <Users className="h-4 w-4" />
                    <span>Team</span>
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] text-teal-800">
                      {plan.teamRoles.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="staffing"
                    className="min-w-[5.5rem] shrink-0 gap-1.5 rounded-lg px-3 py-2.5 text-xs sm:min-w-0 sm:text-sm"
                  >
                    <UserCheck className="h-4 w-4" />
                    <span>Staff</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="tech"
                    className="min-w-[5.5rem] shrink-0 gap-1.5 rounded-lg px-3 py-2.5 text-xs sm:min-w-0 sm:text-sm"
                  >
                    <Code2 className="h-4 w-4" />
                    <span>Tech</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                      {plan.techStack.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="phases"
                    className="min-w-[5.5rem] shrink-0 gap-1.5 rounded-lg px-3 py-2.5 text-xs sm:min-w-0 sm:text-sm"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>Phases</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                      {plan.phases.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="skills"
                    className="min-w-[5.5rem] shrink-0 gap-1.5 rounded-lg px-3 py-2.5 text-xs sm:min-w-0 sm:text-sm"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Skills</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                      {plan.skills.length}
                    </span>
                  </TabsTrigger>
                </TabsList>
              </div>
            </Tabs>

            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                {tab === "team" && (
                  <TeamRolesBoard
                    roles={plan.teamRoles}
                    onChange={(roles) => setPlan((p) => ({ ...p, teamRoles: roles }))}
                  />
                )}
                {tab === "staffing" && <StaffingBoard roles={plan.teamRoles} />}
                {tab === "tech" && (
                  <TechStackBoard
                    techStack={plan.techStack}
                    onChange={(tech) => setPlan((p) => ({ ...p, techStack: tech }))}
                  />
                )}
                {tab === "phases" && (
                  <PhasesBoard
                    phases={plan.phases}
                    onChange={(phases) => setPlan((p) => ({ ...p, phases }))}
                  />
                )}
                {tab === "skills" && (
                  <SkillsBoard
                    skills={plan.skills}
                    onChange={(skills) => setPlan((p) => ({ ...p, skills }))}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
