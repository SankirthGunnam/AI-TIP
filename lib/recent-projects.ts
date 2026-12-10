import type { ProjectInput, ProjectPlan } from "@/types/plan";

export type RecentProject = {
  id: string;
  name: string;
  summary: string;
  domain: string;
  teamSize: number;
  riskLevel: string;
  createdAt: string;
  input: ProjectInput;
  plan: ProjectPlan;
};

const STORAGE_KEY = "ai-tip-recent-projects";
const MAX_RECENT = 8;

export function loadRecentProjects(): RecentProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentProject[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function saveRecentProject(plan: ProjectPlan, input: ProjectInput): RecentProject[] {
  if (typeof window === "undefined") return [];
  const entry: RecentProject = {
    id: plan.id,
    name: plan.projectName,
    summary: plan.summary,
    domain: input.domain,
    teamSize: plan.totalTeamSize,
    riskLevel: plan.riskLevel,
    createdAt: plan.createdAt || new Date().toISOString(),
    input,
    plan,
  };

  const existing = loadRecentProjects().filter((p) => p.id !== entry.id && p.name !== entry.name);
  const next = [entry, ...existing].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // quota / private mode — ignore
  }
  return next;
}

export function removeRecentProject(id: string): RecentProject[] {
  const next = loadRecentProjects().filter((p) => p.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
