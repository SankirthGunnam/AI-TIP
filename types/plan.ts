export type ProjectDomain =
  | "web"
  | "mobile"
  | "data"
  | "ml-ai"
  | "embedded"
  | "cloud-infra"
  | "fintech"
  | "healthcare"
  | "ecommerce"
  | "other";

export type ProjectComplexity = "low" | "medium" | "high" | "enterprise";

export interface ProjectInput {
  name: string;
  description: string;
  domain: ProjectDomain;
  complexity: ProjectComplexity;
  durationMonths: number;
  budget?: string;
  teamSizePreference?: string;
  constraints?: string;
  existingTech?: string;
}

export interface TeamRole {
  id: string;
  title: string;
  count: number;
  level: "junior" | "mid" | "senior" | "lead";
  skills: string[];
  responsibilities: string[];
  critical: boolean;
}

export interface TechItem {
  id: string;
  name: string;
  category:
    | "frontend"
    | "backend"
    | "database"
    | "devops"
    | "cloud"
    | "testing"
    | "tools"
    | "ai-ml";
  reason: string;
  alternatives: string[];
  priority: "must-have" | "recommended" | "optional";
}

export interface ProjectPhase {
  id: string;
  name: string;
  durationWeeks: number;
  order: number;
  deliverables: string[];
  teamInvolved: string[];
  color: string;
}

export interface SkillRequirement {
  id: string;
  skill: string;
  category: "technical" | "soft" | "domain";
  level: "basic" | "intermediate" | "advanced" | "expert";
  rolesNeeding: string[];
}

export interface ProjectPlan {
  id: string;
  projectName: string;
  summary: string;
  totalTeamSize: number;
  estimatedCost: string;
  riskLevel: "low" | "medium" | "high";
  keyRisks: string[];
  teamRoles: TeamRole[];
  techStack: TechItem[];
  phases: ProjectPhase[];
  skills: SkillRequirement[];
  recommendations: string[];
  createdAt: string;
}
