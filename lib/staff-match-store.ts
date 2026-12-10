"use client";

import type { TeamRole } from "@/types/plan";
import type { TeammateProfileView } from "@/components/planner/TeammateProfileCard";

export type StaffMatchPerson = {
  employeeId: string;
  name: string;
  role: string;
  seniority: string;
  location: string;
  availabilityPct: number;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  profile?: TeammateProfileView;
};

export type StaffMatchResult = {
  roleTitle: string;
  needed: number;
  gap: number;
  status: "filled" | "partial" | "unfilled";
  matched: StaffMatchPerson[];
};

export type StaffMatchResponse = {
  summary: {
    rolesRequested: number;
    filled: number;
    partial: number;
    unfilled: number;
    totalNeeded: number;
    totalMatched: number;
    hiringGap: number;
  };
  matches: StaffMatchResult[];
};

export type OrgStats = {
  total_employees: number;
  mostly_available: number;
  avg_availability: number;
  skill_count: number;
};

type Entry = {
  key: string;
  data: StaffMatchResponse | null;
  error: string;
  loading: boolean;
};

type Snapshot = {
  entry: Entry;
  orgStats: OrgStats | null;
  orgStatsLoading: boolean;
};

type Store = {
  entry: Entry;
  orgStats: OrgStats | null;
  orgStatsLoading: boolean;
  snapshot: Snapshot;
  listeners: Set<() => void>;
};

const store: Store = {
  entry: { key: "", data: null, error: "", loading: false },
  orgStats: null,
  orgStatsLoading: false,
  snapshot: {
    entry: { key: "", data: null, error: "", loading: false },
    orgStats: null,
    orgStatsLoading: false,
  },
  listeners: new Set(),
};

function refreshSnapshot() {
  store.snapshot = {
    entry: store.entry,
    orgStats: store.orgStats,
    orgStatsLoading: store.orgStatsLoading,
  };
}

function notify() {
  refreshSnapshot();
  for (const listener of store.listeners) listener();
}

export function rolesFingerprint(roles: TeamRole[]): string {
  return roles
    .map((r) => `${r.title}|${r.count}|${r.level}|${(r.skills ?? []).join(",")}`)
    .join(";");
}

export function subscribeStaffMatch(listener: () => void): () => void {
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

export function getStaffMatchSnapshot(): Snapshot {
  // Must return a stable reference when nothing changed (useSyncExternalStore).
  return store.snapshot;
}

export function peekStaffMatch(roles: TeamRole[]): StaffMatchResponse | null {
  const key = rolesFingerprint(roles);
  if (store.entry.key === key) return store.entry.data;
  return null;
}

export async function ensureOrgStats(): Promise<OrgStats | null> {
  if (store.orgStats || store.orgStatsLoading) return store.orgStats;
  store.orgStatsLoading = true;
  notify();
  try {
    const res = await fetch("/api/employees?stats=1");
    const json = await res.json();
    if (!json.error) {
      store.orgStats = json;
    }
  } catch {
    // optional stats; leave null
  } finally {
    store.orgStatsLoading = false;
    notify();
  }
  return store.orgStats;
}

export async function rematchStaffRoster(roles: TeamRole[]): Promise<StaffMatchResponse> {
  const key = rolesFingerprint(roles);
  store.entry = { key, data: store.entry.key === key ? store.entry.data : null, error: "", loading: true };
  notify();

  try {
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
    store.entry = { key, data: json, error: "", loading: false };
    notify();
    return json;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Match failed";
    store.entry = {
      key,
      data: store.entry.key === key ? store.entry.data : null,
      error: message,
      loading: false,
    };
    notify();
    throw err;
  }
}

/** Clear cached match when a brand-new plan arrives. */
export function clearStaffMatchCache() {
  store.entry = { key: "", data: null, error: "", loading: false };
  notify();
}
