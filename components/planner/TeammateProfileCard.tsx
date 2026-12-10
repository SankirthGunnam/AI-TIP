"use client";

import { GitBranch, IdCard, Mail, MapPin, UserRound, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type TeammateProfileView = {
  employeeId: string;
  name: string;
  role: string;
  seniority: string;
  location: string;
  team: string;
  department: string;
  availabilityPct: number;
  yearsExperience: number;
  bio: string;
  photoUrl: string;
  email: string;
  profilePath: string;
  managerName: string;
  managerRole: string;
  ladder: string[];
  currentLadderIndex: number;
  skills: Array<{
    name: string;
    category: string;
    proficiency: number;
    yearsExperience: number;
  }>;
  matchScore?: number;
  matchedForRole?: string;
};

interface Props {
  profile: TeammateProfileView;
  onClose?: () => void;
  compact?: boolean;
}

export default function TeammateProfileCard({ profile, onClose, compact }: Props) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-slate-200 bg-white",
        compact ? "p-3 shadow-lg" : "p-4 shadow-sm"
      )}
    >
      <div className="flex items-start gap-3">
        <img
          src={profile.photoUrl}
          alt=""
          className="h-16 w-16 shrink-0 rounded-2xl bg-teal-50 object-cover ring-1 ring-teal-100"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-heading text-base font-semibold text-slate-900">
                {profile.name}
              </h3>
              <p className="truncate text-sm text-slate-600">
                {profile.role} · {profile.seniority}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                <MapPin className="h-3 w-3" />
                {profile.location} · {profile.team}
              </p>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800">
              {profile.yearsExperience}y experience
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              {profile.availabilityPct}% available
            </span>
            {typeof profile.matchScore === "number" && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                {profile.matchScore}% match
                {profile.matchedForRole ? ` · ${profile.matchedForRole}` : ""}
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-600">{profile.bio}</p>

      <div className="mt-3">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Skills
        </p>
        <div className="flex flex-wrap gap-1.5">
          {profile.skills.map((s) => (
            <span
              key={s.name}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700"
              title={`${s.category} · proficiency ${s.proficiency}/5 · ${s.yearsExperience}y`}
            >
              {s.name}
              <span className="ml-1 text-slate-400">{s.yearsExperience}y</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          <GitBranch className="h-3 w-3" />
          Team ladder
        </p>
        <div className="flex flex-wrap items-center gap-1">
          {profile.ladder.map((step, i) => (
            <div key={step} className="flex items-center gap-1">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium",
                  i === profile.currentLadderIndex
                    ? "bg-teal-700 text-white"
                    : i < profile.currentLadderIndex
                      ? "bg-teal-50 text-teal-800"
                      : "bg-slate-100 text-slate-400"
                )}
              >
                {step}
              </span>
              {i < profile.ladder.length - 1 && (
                <span className="text-[10px] text-slate-300">→</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            <Users className="h-3 w-3" />
            Current manager
          </p>
          <p className="mt-0.5 text-sm font-medium text-slate-800">{profile.managerName}</p>
          <p className="text-xs text-slate-500">{profile.managerRole}</p>
        </div>
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Org</p>
          <p className="mt-0.5 text-sm font-medium text-slate-800">{profile.department}</p>
          <p className="text-xs text-slate-500">{profile.team}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <a
          href={profile.profilePath}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <UserRound className="h-3.5 w-3.5" />
          Profile
        </a>
        <a
          href={`mailto:${profile.email}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Mail className="h-3.5 w-3.5" />
          Mail
        </a>
        <a
          href={profile.profilePath}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          title="Sample org link"
        >
          <IdCard className="h-3.5 w-3.5" />
          Directory
        </a>
      </div>
    </div>
  );
}
