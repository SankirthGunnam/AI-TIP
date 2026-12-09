"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Sparkles, Loader2, Lightbulb } from "lucide-react";
import { ProjectInput, ProjectDomain, ProjectComplexity } from "@/types/plan";
import { DOMAIN_LABELS } from "@/lib/plan-utils";

interface Props {
  onSubmit: (input: ProjectInput) => Promise<void>;
  loading: boolean;
}

const EXAMPLE_PROJECTS = [
  {
    name: "HealthTrack Pro",
    description: "A patient management platform for small clinics. Includes appointment scheduling, electronic health records, prescription management, billing integration, and telemedicine video calls.",
    domain: "healthcare" as ProjectDomain,
    complexity: "high" as ProjectComplexity,
    durationMonths: 9,
  },
  {
    name: "RetailAI Analytics",
    description: "Real-time sales analytics and demand forecasting SaaS for retail chains. Uses ML to predict inventory needs, detect fraud, and generate personalized promotions.",
    domain: "ml-ai" as ProjectDomain,
    complexity: "enterprise" as ProjectComplexity,
    durationMonths: 12,
  },
  {
    name: "DeliverEase App",
    description: "Last-mile delivery mobile app for drivers and customers. Real-time tracking, route optimization, in-app chat, proof of delivery, and driver earnings dashboard.",
    domain: "mobile" as ProjectDomain,
    complexity: "medium" as ProjectComplexity,
    durationMonths: 5,
  },
];

export default function ProjectInputForm({ onSubmit, loading }: Props) {
  const [form, setForm] = useState<ProjectInput>({
    name: "",
    description: "",
    domain: "web",
    complexity: "medium",
    durationMonths: 6,
    budget: "",
    teamSizePreference: "",
    constraints: "",
    existingTech: "",
  });

  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim()) return;
    await onSubmit(form);
  };

  const loadExample = (ex: (typeof EXAMPLE_PROJECTS)[0]) => {
    setForm((f) => ({ ...f, ...ex }));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-full text-sm font-medium border border-indigo-200">
          <Sparkles className="w-4 h-4" />
          AI-Powered Project Planner
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Plan Your Next Project</h1>
        <p className="text-gray-500 text-base">
          Describe your project and get an instant AI-generated plan — team structure, tech stack, phases, and more.
        </p>
      </div>

      {/* Quick example buttons */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Lightbulb className="w-4 h-4" />
          <span>Try an example:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROJECTS.map((ex) => (
            <button
              key={ex.name}
              onClick={() => loadExample(ex)}
              className="text-xs bg-white border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 text-gray-700 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
            >
              {ex.name}
            </button>
          ))}
        </div>
      </div>

      <Card className="border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Project Details</CardTitle>
          <CardDescription>Fill in the project information to generate your plan</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="name">Project Name *</Label>
              <Input
                id="name"
                placeholder="e.g. HealthTrack Pro, RetailAI Dashboard..."
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Project Description *</Label>
              <Textarea
                id="description"
                placeholder="Describe what you're building, the core features, target users, and business goals. The more detail, the better the plan."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                required
                rows={4}
                className="resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Domain</Label>
                <Select
                  value={form.domain}
                  onValueChange={(v) => setForm((f) => ({ ...f, domain: v as ProjectDomain }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DOMAIN_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Complexity</Label>
                <Select
                  value={form.complexity}
                  onValueChange={(v) => setForm((f) => ({ ...f, complexity: v as ProjectComplexity }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low — Simple MVP</SelectItem>
                    <SelectItem value="medium">Medium — Standard Product</SelectItem>
                    <SelectItem value="high">High — Complex System</SelectItem>
                    <SelectItem value="enterprise">Enterprise — Large Scale</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Project Duration</Label>
                <span className="text-sm font-semibold text-indigo-600">
                  {form.durationMonths} {form.durationMonths === 1 ? "month" : "months"}
                </span>
              </div>
              <Slider
                min={1}
                max={24}
                step={1}
                value={[form.durationMonths]}
                onValueChange={(vals) => { const v = Array.isArray(vals) ? vals[0] : vals; setForm((f) => ({ ...f, durationMonths: v as number })); }}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>1 month</span>
                <span>12 months</span>
                <span>24 months</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
            >
              {showAdvanced ? "▾" : "▸"} Advanced Options
            </button>

            {showAdvanced && (
              <div className="space-y-4 pt-1 border-t border-gray-100">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="budget">Budget Range</Label>
                    <Input
                      id="budget"
                      placeholder="e.g. $100k-$300k"
                      value={form.budget}
                      onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="teamSize">Team Size Preference</Label>
                    <Input
                      id="teamSize"
                      placeholder="e.g. 5-8 people"
                      value={form.teamSizePreference}
                      onChange={(e) => setForm((f) => ({ ...f, teamSizePreference: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="existing">Existing Tech / Must-Use Stack</Label>
                  <Input
                    id="existing"
                    placeholder="e.g. We already use AWS, Python, React..."
                    value={form.existingTech}
                    onChange={(e) => setForm((f) => ({ ...f, existingTech: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="constraints">Constraints or Special Requirements</Label>
                  <Textarea
                    id="constraints"
                    placeholder="e.g. Must be HIPAA compliant, no vendor lock-in, remote team..."
                    value={form.constraints}
                    onChange={(e) => setForm((f) => ({ ...f, constraints: e.target.value }))}
                    rows={2}
                    className="resize-none"
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !form.name.trim() || !form.description.trim()}
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating Plan...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Project Plan
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
