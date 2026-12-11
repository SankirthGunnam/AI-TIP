export type PlanModelId = "gpt-4o" | "gpt-4o-mini" | "gpt-4.1" | "gpt-4.1-mini";

export type PlanModelOption = {
  id: PlanModelId;
  label: string;
  shortLabel: string;
  description: string;
  badge?: string;
};

export const PLAN_MODELS: PlanModelOption[] = [
  {
    id: "gpt-4o",
    label: "GPT-4o",
    shortLabel: "4o",
    description: "Balanced quality for talent plans",
    badge: "Default",
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini",
    shortLabel: "4o mini",
    description: "Faster responses · lower cost",
    badge: "Fast",
  },
  {
    id: "gpt-4.1",
    label: "GPT-4.1",
    shortLabel: "4.1",
    description: "Stronger at long briefs and constraints",
  },
  {
    id: "gpt-4.1-mini",
    label: "GPT-4.1 mini",
    shortLabel: "4.1 mini",
    description: "Quick drafts with solid structure",
  },
];

export const DEFAULT_PLAN_MODEL: PlanModelId = "gpt-4o";

const ALLOWED = new Set(PLAN_MODELS.map((m) => m.id));

export function resolvePlanModel(value: unknown): PlanModelId {
  if (typeof value === "string" && ALLOWED.has(value as PlanModelId)) {
    return value as PlanModelId;
  }
  return DEFAULT_PLAN_MODEL;
}

export function getPlanModelOption(id: PlanModelId): PlanModelOption {
  return PLAN_MODELS.find((m) => m.id === id) ?? PLAN_MODELS[0];
}

const STORAGE_KEY = "ai-tip-plan-model";

export function loadSavedPlanModel(): PlanModelId {
  if (typeof window === "undefined") return DEFAULT_PLAN_MODEL;
  try {
    return resolvePlanModel(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_PLAN_MODEL;
  }
}

export function savePlanModel(id: PlanModelId) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore
  }
}
