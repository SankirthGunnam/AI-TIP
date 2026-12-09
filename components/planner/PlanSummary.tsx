"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectPlan } from "@/types/plan";
import { RISK_COLORS, DOMAIN_LABELS } from "@/lib/plan-utils";
import { Users, DollarSign, AlertTriangle, Sparkles, Download, RefreshCw, Lightbulb, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  plan: ProjectPlan;
  domain: string;
  complexity: string;
  durationMonths: number;
  onRegenerate: () => void;
  onExport: () => void;
}

export default function PlanSummary({ plan, domain, complexity, durationMonths, onRegenerate, onExport }: Props) {
  const [showRecs, setShowRecs] = useState(false);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-gray-900">{plan.projectName}</h1>
            <Badge className="bg-indigo-100 text-indigo-700 capitalize">{DOMAIN_LABELS[domain] || domain}</Badge>
            <Badge className={cn("capitalize",
              complexity === "low" ? "bg-green-100 text-green-700" :
              complexity === "medium" ? "bg-yellow-100 text-yellow-800" :
              complexity === "high" ? "bg-orange-100 text-orange-800" :
              "bg-red-100 text-red-700"
            )}>
              {complexity}
            </Badge>
          </div>
          <p className="text-sm text-gray-500 mt-1">{durationMonths} month project • Generated just now</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={onRegenerate} variant="outline" size="sm" className="gap-1.5 text-sm">
            <RefreshCw className="w-4 h-4" /> Regenerate
          </Button>
          <Button onClick={onExport} size="sm" className="gap-1.5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white">
            <Download className="w-4 h-4" /> Export Plan
          </Button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-gray-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Team Size</p>
              <p className="text-xl font-bold text-gray-900">{plan.totalTeamSize}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 bg-green-100 rounded-lg flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Est. Budget</p>
              <p className="text-sm font-bold text-gray-900">{plan.estimatedCost}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center",
              plan.riskLevel === "low" ? "bg-green-100" : plan.riskLevel === "medium" ? "bg-yellow-100" : "bg-red-100"
            )}>
              <AlertTriangle className={cn("w-5 h-5", RISK_COLORS[plan.riskLevel])} />
            </div>
            <div>
              <p className="text-xs text-gray-500">Risk Level</p>
              <p className={cn("text-sm font-bold capitalize", RISK_COLORS[plan.riskLevel])}>{plan.riskLevel}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-gray-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 bg-purple-100 rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Phases</p>
              <p className="text-xl font-bold text-gray-900">{plan.phases.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary */}
      <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-100">
        <CardContent className="p-4">
          <p className="text-sm text-gray-700 leading-relaxed">{plan.summary}</p>
        </CardContent>
      </Card>

      {/* Key Risks */}
      {plan.keyRisks?.length > 0 && (
        <Card className="border-orange-100 bg-orange-50/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-orange-500" />
              <span className="text-sm font-semibold text-orange-800">Key Risks</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {plan.keyRisks.map((risk, i) => (
                <span key={i} className="text-xs bg-white text-orange-700 border border-orange-200 px-2.5 py-1 rounded-full">
                  {risk}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {plan.recommendations?.length > 0 && (
        <Card className="border-green-100">
          <CardContent className="p-4">
            <button
              onClick={() => setShowRecs(!showRecs)}
              className="w-full flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-green-600" />
                <span className="text-sm font-semibold text-gray-800">AI Recommendations ({plan.recommendations.length})</span>
              </div>
              {showRecs ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>
            {showRecs && (
              <ul className="mt-3 space-y-2">
                {plan.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="text-green-500 mt-0.5 shrink-0">✓</span>
                    {rec}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
