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
import { Users, Code2, Calendar, BookOpen, UserCheck } from "lucide-react";

interface Props {
  plan: ProjectPlan;
  input: ProjectInput;
  onRegenerate: () => void;
}

export default function PlanDashboard({ plan: initialPlan, input, onRegenerate }: Props) {
  const [plan, setPlan] = useState<ProjectPlan>(initialPlan);
  const [tab, setTab] = useState("team");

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
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mt-2"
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
    </div>
  );
}
