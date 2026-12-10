"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Sparkles, Loader2, Lightbulb, ChevronDown } from "lucide-react";
import { ProjectInput, ProjectDomain, ProjectComplexity } from "@/types/plan";
import { DOMAIN_LABELS } from "@/lib/plan-utils";
import { cn } from "@/lib/utils";

interface Props {
  onSubmit: (input: ProjectInput) => Promise<void>;
  loading: boolean;
}

const EXAMPLE_PROJECTS = [
  {
    name: "5G NR RF Transceiver IP",
    description:
      "Smartphone cellular RF transceiver IP for Sub-6 GHz 5G NR. Covers RFFE control, TX/RX chain bring-up, AGC/AFC calibration firmware, carrier aggregation support, coexistence with Wi‑Fi/BT, and phone-level RF validation against 3GPP conformance.",
    domain: "embedded" as ProjectDomain,
    complexity: "enterprise" as ProjectComplexity,
    durationMonths: 12,
    existingTech: "SystemVerilog, C firmware, MATLAB RF toolbox, Specman/UVM, R&S CMW, Spectrum analyzer",
  },
  {
    name: "Wi‑Fi 7 Connectivity SoC",
    description:
      "Next-gen Wi‑Fi 7 (802.11be) connectivity SoC for flagship smartphones. Includes MAC/PHY integration, multi-link operation, OFDMA/MU-MIMO features, host driver & firmware, RF calibration, and interoperability testing with APs and peer devices.",
    domain: "embedded" as ProjectDomain,
    complexity: "enterprise" as ProjectComplexity,
    durationMonths: 14,
    existingTech: "SystemVerilog, UVM, C/C++ FW, Linux/Android HAL, Wi‑Fi sniffer, Ixia/Octobox",
  },
  {
    name: "System LSI Modem DV",
    description:
      "Design verification program for a smartphone cellular modem System LSI block. Build UVM/formal environments for L1 control and DSP datapaths, protocol-directed sequences, coverage closure, gate-level sims, and regression farm automation before tapeout.",
    domain: "embedded" as ProjectDomain,
    complexity: "high" as ProjectComplexity,
    durationMonths: 10,
    existingTech: "SystemVerilog, UVM, Verdi, VCS/Xcelium, Python regressions, Formal tools",
  },
  {
    name: "RF Front-End Firmware",
    description:
      "Embedded firmware for smartphone RF front-end control (PA/LNA/switch/tuner). MIPI RFFE sequencing, thermal/power tables, band retuning, factory calibration flow, and field diagnostics integrated with the cellular RFIC and AP modem stack.",
    domain: "embedded" as ProjectDomain,
    complexity: "high" as ProjectComplexity,
    durationMonths: 8,
    existingTech: "C, RTOS, MIPI RFFE, JTAG/Lauterbach, Python cal tools, Android diagnostics",
  },
];

export default function ProjectInputForm({ onSubmit, loading }: Props) {
  const [form, setForm] = useState<ProjectInput>({
    name: "",
    description: "",
    domain: "embedded",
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
    setForm((f) => ({
      ...f,
      name: ex.name,
      description: ex.description,
      domain: ex.domain,
      complexity: ex.complexity,
      durationMonths: ex.durationMonths,
      existingTech: ex.existingTech ?? "",
    }));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 sm:space-y-8">
      <div className="space-y-3 text-center animate-fade-up">
        <p className="font-heading text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          AI-TIP
        </p>
        <p className="text-sm font-medium tracking-wide text-teal-800 sm:text-base">
          AI Talent Intelligence Platform
        </p>
        <h1 className="font-heading text-xl font-medium text-slate-700 sm:text-2xl">
          Plan your next project in minutes
        </h1>
        <p className="mx-auto max-w-lg text-sm text-slate-500 sm:text-base">
          Describe the work and get an editable AI plan — team, tech stack, phases, skills, and org staffing match.
        </p>
      </div>

      <div className="space-y-2.5 animate-fade-up stagger-1">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Lightbulb className="h-4 w-4 text-teal-700" />
          <span>Try an example</span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible">
          {EXAMPLE_PROJECTS.map((ex) => (
            <button
              key={ex.name}
              type="button"
              onClick={() => loadExample(ex)}
              className={cn(
                "shrink-0 rounded-lg border px-3 py-2 text-left text-xs transition-all hover-lift cursor-pointer",
                form.name === ex.name
                  ? "border-teal-400 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-white/80 text-slate-700 hover:border-teal-300 hover:bg-teal-50/60"
              )}
            >
              <span className="block font-semibold">{ex.name}</span>
              <span className="mt-0.5 block capitalize text-[10px] text-slate-400">
                {ex.domain} · {ex.durationMonths} mo
              </span>
            </button>
          ))}
        </div>
      </div>

      <Card className="animate-fade-up stagger-2 border-slate-200/80 bg-white/90 shadow-sm shadow-slate-900/5 backdrop-blur-sm">
        <CardHeader className="space-y-1 px-4 pt-5 sm:px-6">
          <CardTitle className="font-heading text-lg">Project details</CardTitle>
          <CardDescription>The more detail you give, the sharper the plan.</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-5 sm:px-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="name">Project name *</Label>
              <Input
                id="name"
                placeholder="e.g. HealthTrack Pro, RetailAI Dashboard..."
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Project description *</Label>
              <Textarea
                id="description"
                placeholder="Describe what you're building, core features, target users, and business goals."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                required
                rows={4}
                className="resize-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Domain</Label>
                <Select
                  value={form.domain}
                  onValueChange={(v) => setForm((f) => ({ ...f, domain: v as ProjectDomain }))}
                >
                  <SelectTrigger className="h-11 w-full">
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
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, complexity: v as ProjectComplexity }))
                  }
                >
                  <SelectTrigger className="h-11 w-full">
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
              <div className="flex items-center justify-between gap-3">
                <Label>Project duration</Label>
                <span className="text-sm font-semibold text-teal-700">
                  {form.durationMonths} {form.durationMonths === 1 ? "month" : "months"}
                </span>
              </div>
              <Slider
                min={1}
                max={24}
                step={1}
                value={[form.durationMonths]}
                onValueChange={(vals) => {
                  const v = Array.isArray(vals) ? vals[0] : vals;
                  setForm((f) => ({ ...f, durationMonths: v as number }));
                }}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-400">
                <span>1 mo</span>
                <span className="hidden sm:inline">12 mo</span>
                <span>24 mo</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
            >
              <ChevronDown
                className={cn("h-4 w-4 transition-transform", showAdvanced && "rotate-180")}
              />
              Advanced options
            </button>

            <AnimatePresence initial={false}>
              {showAdvanced && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="budget">Budget range</Label>
                        <Input
                          id="budget"
                          placeholder="e.g. $100k-$300k"
                          value={form.budget}
                          onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="teamSize">Team size preference</Label>
                        <Input
                          id="teamSize"
                          placeholder="e.g. 5-8 people"
                          value={form.teamSizePreference}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, teamSizePreference: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="existing">Existing tech / must-use stack</Label>
                      <Input
                        id="existing"
                        placeholder="e.g. We already use AWS, Python, React..."
                        value={form.existingTech}
                        onChange={(e) => setForm((f) => ({ ...f, existingTech: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="constraints">Constraints or special requirements</Label>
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
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              disabled={loading || !form.name.trim() || !form.description.trim()}
              className="h-12 w-full bg-teal-700 text-base font-semibold text-white hover:bg-teal-800"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating plan...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate project plan
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
