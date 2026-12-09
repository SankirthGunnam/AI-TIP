"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

      <Tabs defaultValue="team" className="w-full">
        <TabsList className="grid w-full grid-cols-5 h-11">
          <TabsTrigger value="team" className="flex items-center gap-1.5 text-sm">
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Team</span>
            <span className="bg-indigo-100 text-indigo-700 text-xs px-1.5 py-0.5 rounded-full ml-1">
              {plan.teamRoles.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="staffing" className="flex items-center gap-1.5 text-sm">
            <UserCheck className="w-4 h-4" />
            <span className="hidden sm:inline">Staffing</span>
          </TabsTrigger>
          <TabsTrigger value="tech" className="flex items-center gap-1.5 text-sm">
            <Code2 className="w-4 h-4" />
            <span className="hidden sm:inline">Tech Stack</span>
            <span className="bg-purple-100 text-purple-700 text-xs px-1.5 py-0.5 rounded-full ml-1">
              {plan.techStack.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="phases" className="flex items-center gap-1.5 text-sm">
            <Calendar className="w-4 h-4" />
            <span className="hidden sm:inline">Phases</span>
            <span className="bg-pink-100 text-pink-700 text-xs px-1.5 py-0.5 rounded-full ml-1">
              {plan.phases.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="skills" className="flex items-center gap-1.5 text-sm">
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Skills</span>
            <span className="bg-green-100 text-green-700 text-xs px-1.5 py-0.5 rounded-full ml-1">
              {plan.skills.length}
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="mt-4">
          <TeamRolesBoard
            roles={plan.teamRoles}
            onChange={(roles) => setPlan((p) => ({ ...p, teamRoles: roles }))}
          />
        </TabsContent>

        <TabsContent value="staffing" className="mt-4">
          <StaffingBoard roles={plan.teamRoles} />
        </TabsContent>

        <TabsContent value="tech" className="mt-4">
          <TechStackBoard
            techStack={plan.techStack}
            onChange={(tech) => setPlan((p) => ({ ...p, techStack: tech }))}
          />
        </TabsContent>

        <TabsContent value="phases" className="mt-4">
          <PhasesBoard
            phases={plan.phases}
            onChange={(phases) => setPlan((p) => ({ ...p, phases }))}
          />
        </TabsContent>

        <TabsContent value="skills" className="mt-4">
          <SkillsBoard
            skills={plan.skills}
            onChange={(skills) => setPlan((p) => ({ ...p, skills }))}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
