"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PLAN_MODELS,
  type PlanModelId,
  getPlanModelOption,
} from "@/lib/plan-models";

interface Props {
  value: PlanModelId;
  onChange: (id: PlanModelId) => void;
  disabled?: boolean;
  className?: string;
}

export default function ModelPicker({ value, onChange, disabled, className }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = getPlanModelOption(value);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm transition",
          "hover:border-teal-300 hover:bg-teal-50/60 disabled:opacity-40"
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select plan model"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-700" />
        <span className="truncate">{current.label}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-slate-400 transition", open && "rotate-180")} />
      </button>

      {open && (
        <div
          className="absolute right-0 z-40 mt-1.5 w-[min(100vw-2rem,280px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          role="listbox"
          aria-label="Plan models"
        >
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Plan model
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Used when generating or revising a talent plan. Sample data is used until an API key is
              bound.
            </p>
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {PLAN_MODELS.map((model) => {
              const selected = model.id === value;
              return (
                <li key={model.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(model.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition",
                      selected ? "bg-teal-50" : "hover:bg-slate-50"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{model.label}</span>
                        {model.badge && (
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {model.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{model.description}</p>
                    </div>
                    {selected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
