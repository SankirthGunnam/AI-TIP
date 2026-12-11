"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProjectInput, ProjectDomain, ProjectComplexity } from "@/types/plan";
import { DOMAIN_LABELS } from "@/lib/plan-utils";
import { cn } from "@/lib/utils";

const TEMPLATES: Array<{
  label: string;
  fill: Partial<ProjectInput> & { name: string; description: string };
}> = [
  {
    label: "5G RF IP",
    fill: {
      name: "5G NR RF Transceiver IP",
      description:
        "Smartphone cellular RF transceiver IP for Sub-6 GHz 5G NR. Covers RFFE control, TX/RX bring-up, AGC/AFC calibration firmware, carrier aggregation, and 3GPP RF validation.",
      domain: "embedded",
      complexity: "enterprise",
      durationMonths: 12,
      existingTech: "SystemVerilog, C firmware, MATLAB RF, UVM, R&S CMW",
    },
  },
  {
    label: "Wi‑Fi 7 SoC",
    fill: {
      name: "Wi‑Fi 7 Connectivity SoC",
      description:
        "Wi‑Fi 7 (802.11be) connectivity SoC for flagship phones: MAC/PHY, multi-link operation, firmware/host driver, RF calibration, and interoperability testing.",
      domain: "embedded",
      complexity: "enterprise",
      durationMonths: 14,
      existingTech: "SystemVerilog, UVM, C/C++ FW, Linux/Android HAL",
    },
  },
  {
    label: "Modem DV",
    fill: {
      name: "System LSI Modem DV",
      description:
        "Design verification for a cellular modem System LSI block: UVM/formal for L1 and DSP, coverage closure, and regression farm automation before tapeout.",
      domain: "embedded",
      complexity: "high",
      durationMonths: 10,
      existingTech: "SystemVerilog, UVM, Verdi, VCS/Xcelium, Python",
    },
  },
];

const emptyForm = (): ProjectInput => ({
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

interface Props {
  loading: boolean;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onCancel?: () => void;
  className?: string;
  /** Prefill when revising an existing plan brief. */
  initial?: ProjectInput | null;
  mode?: "create" | "revise";
}

export default function PlanBriefTemplate({
  loading,
  onSubmit,
  onCancel,
  className,
  initial,
  mode = "create",
}: Props) {
  const [form, setForm] = useState<ProjectInput>(() =>
    initial ? { ...emptyForm(), ...initial } : emptyForm()
  );

  useEffect(() => {
    if (initial) setForm({ ...emptyForm(), ...initial });
  }, [initial]);

  const canSubmit = form.name.trim().length > 1 && form.description.trim().length > 12;
  const isRevise = mode === "revise";

  const applyTemplate = (fill: (typeof TEMPLATES)[0]["fill"]) => {
    setForm((f) => ({
      ...f,
      name: fill.name,
      description: fill.description,
      domain: (fill.domain as ProjectDomain) ?? f.domain,
      complexity: (fill.complexity as ProjectComplexity) ?? f.complexity,
      durationMonths: fill.durationMonths ?? f.durationMonths,
      existingTech: fill.existingTech ?? "",
    }));
  };

  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm ring-1 ring-slate-100",
        className
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Wand2 className="h-4 w-4 text-teal-700" />
            {isRevise ? "Revise plan brief" : "Plan brief"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isRevise
              ? "Edit scope, duration, or constraints, then regenerate the talent plan."
              : "Fill the fields — or preload an example — then generate a talent plan."}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[11px] font-medium text-slate-400 hover:text-slate-700"
          >
            Close
          </button>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
          <Sparkles className="h-3 w-3" /> Prefill
        </span>
        {TEMPLATES.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => applyTemplate(t.fill)}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:border-teal-300 hover:bg-teal-50"
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSubmit || loading) return;
          void onSubmit(form);
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="brief-name" className="text-[11px] text-slate-500">
            Project name
          </Label>
          <Input
            id="brief-name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Wi‑Fi 7 Connectivity SoC"
            className="h-9 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="brief-desc" className="text-[11px] text-slate-500">
            What are you building?
          </Label>
          <Textarea
            id="brief-desc"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Scope, silicon block, firmware goals, verification needs…"
            rows={4}
            className="resize-none text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label className="text-[11px] text-slate-500">Domain</Label>
            <Select
              value={form.domain}
              onValueChange={(v) => setForm((f) => ({ ...f, domain: v as ProjectDomain }))}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DOMAIN_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value} className="text-xs">
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[11px] text-slate-500">Complexity</Label>
            <Select
              value={form.complexity}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, complexity: v as ProjectComplexity }))
              }
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="brief-months" className="text-[11px] text-slate-500">
              Duration (months)
            </Label>
            <Input
              id="brief-months"
              type="number"
              min={1}
              max={36}
              value={form.durationMonths}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  durationMonths: Math.max(1, Math.min(36, Number(e.target.value) || 1)),
                }))
              }
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="brief-tech" className="text-[11px] text-slate-500">
              Existing tech
            </Label>
            <Input
              id="brief-tech"
              value={form.existingTech ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, existingTech: e.target.value }))}
              placeholder="Optional tools"
              className="h-9 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="brief-constraints" className="text-[11px] text-slate-500">
            Constraints (optional)
          </Label>
          <Input
            id="brief-constraints"
            value={form.constraints ?? ""}
            onChange={(e) => setForm((f) => ({ ...f, constraints: e.target.value }))}
            placeholder="Tapeout date, headcount cap, geo…"
            className="h-9 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit || loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-40"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {isRevise ? "Regenerate with edits" : "Generate talent plan"}
        </button>
      </form>
    </div>
  );
}
