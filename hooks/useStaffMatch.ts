"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { TeamRole } from "@/types/plan";
import {
  ensureOrgStats,
  getStaffMatchSnapshot,
  peekStaffMatch,
  rematchStaffRoster,
  rolesFingerprint,
  subscribeStaffMatch,
  type OrgStats,
  type StaffMatchResponse,
} from "@/lib/staff-match-store";

export function useStaffMatch(roles: TeamRole[]) {
  const snapshot = useSyncExternalStore(
    subscribeStaffMatch,
    getStaffMatchSnapshot,
    getStaffMatchSnapshot
  );

  const key = rolesFingerprint(roles);
  const cacheHit = snapshot.entry.key === key;
  const data: StaffMatchResponse | null = cacheHit ? snapshot.entry.data : peekStaffMatch(roles);
  const loading = cacheHit ? snapshot.entry.loading : false;
  const error = cacheHit ? snapshot.entry.error : "";
  const orgStats: OrgStats | null = snapshot.orgStats;

  const [localBusy, setLocalBusy] = useState(false);

  useEffect(() => {
    void ensureOrgStats();
  }, []);

  const rematch = useCallback(async () => {
    if (roles.length === 0) return;
    setLocalBusy(true);
    try {
      await rematchStaffRoster(roles);
    } catch {
      // error stored in shared store
    } finally {
      setLocalBusy(false);
    }
  }, [roles]);

  return {
    data,
    loading: loading || localBusy,
    error,
    orgStats,
    rematch,
    hasMatch: !!data,
  };
}
