"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TeamRole } from "@/types/plan";
import {
  Users,
  UserCheck,
  UserX,
  Loader2,
  RefreshCw,
  Database,
  MapPin,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import TeammateProfileCard, {
  type TeammateProfileView,
} from "@/components/planner/TeammateProfileCard";

type MatchResult = {
  roleTitle: string;
  needed: number;
  gap: number;
  status: "filled" | "partial" | "unfilled";
  matched: Array<{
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
  }>;
};

type MatchResponse = {
  summary: {
    rolesRequested: number;
    filled: number;
    partial: number;
    unfilled: number;
    totalNeeded: number;
    totalMatched: number;
    hiringGap: number;
  };
  matches: MatchResult[];
};

interface Props {
  roles: TeamRole[];
}

const STATUS_STYLE = {
  filled: "bg-green-100 text-green-700 border-green-200",
  partial: "bg-yellow-100 text-yellow-800 border-yellow-200",
  unfilled: "bg-red-100 text-red-700 border-red-200",
};

export default function StaffingBoard({ roles }: Props) {
  const [data, setData] = useState<MatchResponse | null>(null);
  const [orgStats, setOrgStats] = useState<{
    total_employees: number;
    mostly_available: number;
    avg_availability: number;
    skill_count: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<TeammateProfileView | null>(null);

  const runMatch = async () => {
    setLoading(true);
    setError("");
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
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/employees?stats=1")
      .then((r) => r.json())
      .then((j) => {
        if (!j.error) setOrgStats(j);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (roles.length > 0) runMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roles]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-teal-600" />
          <h2 className="text-lg font-semibold text-gray-900">Org Staffing Match</h2>
          <Badge className="bg-teal-100 text-teal-700 text-xs gap-1">
            <Database className="w-3 h-3" /> Anonymized sample roster
          </Badge>
        </div>
        <Button
          onClick={runMatch}
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs h-8"
          disabled={loading}
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Re-match Roster
        </Button>
      </div>

      <p className="text-xs text-gray-400">
        Matches AI-recommended roles against an anonymized sample roster (roles, skills, and capacity only).
        Availability % is synthetic so you can demo hiring gaps.
      </p>

      {orgStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="border-gray-100">
            <CardContent className="p-3">
              <p className="text-xs text-gray-500">Active employees</p>
              <p className="text-xl font-bold text-gray-900">{orgStats.total_employees}</p>
            </CardContent>
          </Card>
          <Card className="border-gray-100">
            <CardContent className="p-3">
              <p className="text-xs text-gray-500">Mostly available</p>
              <p className="text-xl font-bold text-teal-700">{orgStats.mostly_available}</p>
            </CardContent>
          </Card>
          <Card className="border-gray-100">
            <CardContent className="p-3">
              <p className="text-xs text-gray-500">Avg availability</p>
              <p className="text-xl font-bold text-gray-900">{orgStats.avg_availability}%</p>
            </CardContent>
          </Card>
          <Card className="border-gray-100">
            <CardContent className="p-3">
              <p className="text-xs text-gray-500">Skills catalog</p>
              <p className="text-xl font-bold text-gray-900">{orgStats.skill_count}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg p-3">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-12 text-gray-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Matching against org roster...
        </div>
      )}

      {selected && (
        <TeammateProfileCard profile={selected} onClose={() => setSelected(null)} />
      )}

      {data && (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-green-100 text-green-700">{data.summary.filled} roles filled</Badge>
            <Badge className="bg-yellow-100 text-yellow-800">{data.summary.partial} partial</Badge>
            <Badge className="bg-red-100 text-red-700">{data.summary.unfilled} unfilled</Badge>
            <Badge className="bg-gray-100 text-gray-700">
              {data.summary.totalMatched}/{data.summary.totalNeeded} seats matched
            </Badge>
            {data.summary.hiringGap > 0 && (
              <Badge className="bg-orange-100 text-orange-800 gap-1">
                <UserX className="w-3 h-3" /> Hire {data.summary.hiringGap} more
              </Badge>
            )}
          </div>

          <div className="space-y-3">
            {data.matches.map((m) => (
              <Card key={m.roleTitle} className="border-gray-100">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      <span className="font-semibold text-gray-900 text-sm">{m.roleTitle}</span>
                      <span className="text-xs text-gray-500">
                        need {m.needed} · matched {m.matched.length}
                        {m.gap > 0 ? ` · gap ${m.gap}` : ""}
                      </span>
                    </div>
                    <Badge className={cn("text-xs capitalize border", STATUS_STYLE[m.status])}>
                      {m.status}
                    </Badge>
                  </div>

                  {m.matched.length === 0 ? (
                    <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">
                      No available employee matched this role. Flag for external hiring.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {m.matched.map((person) => (
                        <button
                          type="button"
                          key={person.employeeId}
                          onClick={() =>
                            person.profile &&
                            setSelected({
                              ...person.profile,
                              matchScore: person.matchScore,
                              matchedForRole: m.roleTitle,
                            })
                          }
                          className="border border-gray-100 rounded-lg p-3 bg-gray-50/60 text-left transition hover:border-teal-200 hover:bg-teal-50/40"
                        >
                          <div className="flex items-start gap-2">
                            {person.profile?.photoUrl ? (
                              <img
                                src={person.profile.photoUrl}
                                alt=""
                                className="h-10 w-10 rounded-xl bg-teal-50 object-cover ring-1 ring-teal-100"
                              />
                            ) : null}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-medium text-sm text-gray-900">{person.name}</p>
                                  <p className="text-xs text-gray-500">
                                    {person.role} · {person.seniority}
                                  </p>
                                </div>
                                <Badge className="bg-teal-100 text-teal-700 text-xs shrink-0">
                                  {person.matchScore}% match
                                </Badge>
                              </div>
                              <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3" /> {person.location}
                                </span>
                                <span
                                  className={cn(
                                    "font-medium",
                                    person.availabilityPct >= 50
                                      ? "text-green-600"
                                      : person.availabilityPct >= 25
                                        ? "text-yellow-700"
                                        : "text-orange-600"
                                  )}
                                >
                                  {person.availabilityPct}% free
                                </span>
                              </div>
                              {person.matchedSkills.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {person.matchedSkills.slice(0, 4).map((s) => (
                                    <span
                                      key={s}
                                      className="text-[10px] bg-green-50 text-green-700 border border-green-100 px-1.5 py-0.5 rounded"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {person.missingSkills.length > 0 && (
                                <p className="mt-1 text-[10px] text-orange-600">
                                  Missing: {person.missingSkills.slice(0, 3).join(", ")}
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
