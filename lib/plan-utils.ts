import { TechItem, TeamRole, ProjectPhase, SkillRequirement } from "@/types/plan";

export const DOMAIN_LABELS: Record<string, string> = {
  web: "Web Application",
  mobile: "Mobile App",
  data: "Data / Analytics",
  "ml-ai": "ML / AI",
  embedded: "Semiconductor / Embedded",
  "cloud-infra": "Cloud Infrastructure",
  fintech: "FinTech",
  healthcare: "Healthcare",
  ecommerce: "E-Commerce",
  other: "Other",
};

export const COMPLEXITY_COLORS: Record<string, string> = {
  low: "bg-green-100 text-green-800 border-green-200",
  medium: "bg-yellow-100 text-yellow-800 border-yellow-200",
  high: "bg-orange-100 text-orange-800 border-orange-200",
  enterprise: "bg-red-100 text-red-800 border-red-200",
};

export const RISK_COLORS: Record<string, string> = {
  low: "text-green-600",
  medium: "text-yellow-600",
  high: "text-red-600",
};

export const TECH_CATEGORY_COLORS: Record<string, string> = {
  frontend: "bg-blue-100 text-blue-800",
  backend: "bg-purple-100 text-purple-800",
  database: "bg-orange-100 text-orange-800",
  devops: "bg-gray-100 text-gray-800",
  cloud: "bg-cyan-100 text-cyan-800",
  testing: "bg-green-100 text-green-800",
  tools: "bg-pink-100 text-pink-800",
  "ai-ml": "bg-violet-100 text-violet-800",
};

export const PRIORITY_BADGE: Record<string, string> = {
  "must-have": "bg-red-50 text-red-700 border border-red-200",
  recommended: "bg-blue-50 text-blue-700 border border-blue-200",
  optional: "bg-gray-50 text-gray-600 border border-gray-200",
};

export const LEVEL_BADGE: Record<string, string> = {
  junior: "bg-green-50 text-green-700",
  mid: "bg-blue-50 text-blue-700",
  senior: "bg-purple-50 text-purple-700",
  lead: "bg-orange-50 text-orange-700",
  basic: "bg-green-50 text-green-700",
  intermediate: "bg-blue-50 text-blue-700",
  advanced: "bg-purple-50 text-purple-700",
  expert: "bg-red-50 text-red-700",
};

export function groupTechByCategory(techStack: TechItem[]) {
  return techStack.reduce<Record<string, TechItem[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});
}

export function getTotalWeeks(phases: ProjectPhase[]) {
  return phases.reduce((sum, p) => sum + p.durationWeeks, 0);
}

export function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  const result = [...arr];
  const [removed] = result.splice(from, 1);
  result.splice(to, 0, removed);
  return result;
}
