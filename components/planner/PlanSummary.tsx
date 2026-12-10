"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectPlan } from "@/types/plan";
import { RISK_COLORS, DOMAIN_LABELS } from "@/lib/plan-utils";
import {
  Users,
  DollarSign,
  AlertTriangle,
  Sparkles,
  Download,
  RefreshCw,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";

interface Props {
  plan: ProjectPlan;
  domain: string;
  complexity: string;
  durationMonths: number;
  onRegenerate: () => void;
  onExport: () => void;
}

export default function PlanSummary({
  plan,
  domain,
  complexity,
  durationMonths,
  onRegenerate,
  onExport,
}: Props) {
  const [showRecs, setShowRecs] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {plan.projectName}
            </h1>
            <Badge className="bg-teal-100 text-teal-800 capitalize">
              {DOMAIN_LABELS[domain] || domain}
            </Badge>
            <Badge
              className={cn(
                "capitalize",
                complexity === "low"
                  ? "bg-green-100 text-green-700"
                  : complexity === "medium"
                    ? "bg-amber-100 text-amber-800"
                    : complexity === "high"
                      ? "bg-orange-100 text-orange-800"
                      : "bg-red-100 text-red-700"
              )}
            >
              {complexity}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">
            {durationMonths} month project · Generated just now
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            onClick={onRegenerate}
            variant="outline"
            size="sm"
            className="flex-1 gap-1.5 text-sm sm:flex-none"
          >
            <RefreshCw className="h-4 w-4" /> Regenerate
          </Button>
          <Button
            onClick={onExport}
            size="sm"
            className="flex-1 gap-1.5 bg-teal-700 text-sm text-white hover:bg-teal-800 sm:flex-none"
          >
            <Download className="h-4 w-4" /> Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          {
            label: "Team size",
            value: plan.totalTeamSize,
            icon: Users,
            tone: "bg-teal-100 text-teal-700",
            delay: 0.05,
          },
          {
            label: "Est. budget",
            value: plan.estimatedCost,
            icon: DollarSign,
            tone: "bg-emerald-100 text-emerald-700",
            delay: 0.1,
            small: true,
          },
          {
            label: "Risk level",
            value: plan.riskLevel,
            icon: AlertTriangle,
            tone:
              plan.riskLevel === "low"
                ? "bg-green-100 text-green-700"
                : plan.riskLevel === "medium"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-red-100 text-red-700",
            delay: 0.15,
            risk: true,
          },
          {
            label: "Phases",
            value: plan.phases.length,
            icon: Sparkles,
            tone: "bg-cyan-100 text-cyan-700",
            delay: 0.2,
          },
        ].map((stat) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: stat.delay, duration: 0.35 }}
          >
            <Card className="hover-lift border-slate-200/80 bg-white/90">
              <CardContent className="flex items-center gap-3 p-3 sm:p-4">
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    stat.tone
                  )}
                >
                  <stat.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 sm:text-xs">{stat.label}</p>
                  <p
                    className={cn(
                      "font-heading font-semibold capitalize text-slate-900",
                      stat.small ? "truncate text-sm" : "text-xl",
                      stat.risk && RISK_COLORS[plan.riskLevel]
                    )}
                  >
                    {stat.value}
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
      >
        <Card className="border-teal-100 bg-gradient-to-br from-teal-50/90 via-white to-cyan-50/60">
          <CardContent className="p-4">
            <p className="text-sm leading-relaxed text-slate-700">{plan.summary}</p>
          </CardContent>
        </Card>
      </motion.div>

      {plan.keyRisks?.length > 0 && (
        <Card className="border-orange-100 bg-orange-50/50">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-semibold text-orange-800">Key risks</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {plan.keyRisks.map((risk, i) => (
                <span
                  key={i}
                  className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-xs text-orange-700"
                >
                  {risk}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {plan.recommendations?.length > 0 && (
        <Card className="border-emerald-100">
          <CardContent className="p-4">
            <button
              onClick={() => setShowRecs(!showRecs)}
              className="flex w-full items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-semibold text-slate-800">
                  AI recommendations ({plan.recommendations.length})
                </span>
              </div>
              {showRecs ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            <AnimatePresence initial={false}>
              {showRecs && (
                <motion.ul
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-3 space-y-2 overflow-hidden"
                >
                  {plan.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="mt-0.5 shrink-0 text-emerald-500">✓</span>
                      {rec}
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
