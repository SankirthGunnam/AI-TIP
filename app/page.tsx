"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import ProjectInputForm from "@/components/planner/ProjectInputForm";
import PlanDashboard from "@/components/planner/PlanDashboard";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { AlertCircle, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

type AppState = "input" | "loading" | "result" | "error";

const LOADING_STEPS = [
  "Analyzing scope",
  "Sizing team",
  "Picking tech stack",
  "Planning phases",
];

export default function Home() {
  const [state, setState] = useState<AppState>("input");
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [input, setInput] = useState<ProjectInput | null>(null);
  const [error, setError] = useState<string>("");
  const [activeStep, setActiveStep] = useState(0);

  const handleGenerate = async (formInput: ProjectInput) => {
    setState("loading");
    setInput(formInput);
    setError("");
    setActiveStep(0);

    const stepTimer = setInterval(() => {
      setActiveStep((s) => (s < LOADING_STEPS.length - 1 ? s + 1 : s));
    }, 700);

    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formInput),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate plan");
      }

      const data: ProjectPlan = await res.json();
      setPlan(data);
      setState("result");
    } catch (err: any) {
      setError(err.message);
      setState("error");
    } finally {
      clearInterval(stepTimer);
    }
  };

  const handleRegenerate = () => {
    if (!input) {
      setState("input");
      return;
    }
    handleGenerate(input);
  };

  return (
    <div className="app-shell">
      <header className="sticky top-0 z-50 border-b border-white/60 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white shadow-sm shadow-teal-900/20">
              P
            </div>
            <div className="leading-tight">
              <span className="font-heading text-base font-semibold tracking-tight text-slate-900">
                AI-TIP
              </span>
              <span className="ml-2 hidden text-[11px] font-medium uppercase tracking-[0.12em] text-teal-700/80 sm:inline">
                AI Talent Intelligence Platform
              </span>
            </div>
          </div>
          {state === "result" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setState("input")}
              className="gap-1 text-sm text-slate-600 hover:bg-teal-50 hover:text-teal-800"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden xs:inline sm:inline">New Project</span>
              <span className="sm:hidden">New</span>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <AnimatePresence mode="wait">
          {state === "input" && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <ProjectInputForm onSubmit={handleGenerate} loading={false} />
            </motion.div>
          )}

          {state === "loading" && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-2"
            >
              <div className="relative">
                <div className="h-16 w-16 rounded-full border-4 border-teal-100 border-t-teal-700 animate-spin" />
                <div className="absolute inset-3 rounded-full loading-shimmer" />
              </div>
              <div className="max-w-md text-center space-y-2">
                <p className="font-heading text-xl font-semibold text-slate-900 sm:text-2xl">
                  Generating your project plan
                </p>
                <p className="text-sm text-slate-500 sm:text-base">
                  Analyzing requirements and shaping team structure, stack, and phases…
                </p>
              </div>
              <div className="flex max-w-lg flex-wrap justify-center gap-2">
                {LOADING_STEPS.map((step, i) => (
                  <span
                    key={step}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-300 ${
                      i <= activeStep
                        ? "step-chip-active border-teal-300 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-white/70 text-slate-400"
                    }`}
                  >
                    {step}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {state === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mx-auto mt-12 max-w-lg space-y-5 text-center sm:mt-20"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
                <AlertCircle className="h-7 w-7 text-red-500" />
              </div>
              <div>
                <p className="font-heading text-lg font-semibold text-slate-900">
                  Something went wrong
                </p>
                <p className="mt-1 text-sm text-slate-500">{error}</p>
              </div>
              <div className="flex flex-col justify-center gap-2 sm:flex-row">
                <Button onClick={() => setState("input")} variant="outline" className="w-full sm:w-auto">
                  Back to Form
                </Button>
                <Button
                  onClick={handleRegenerate}
                  className="w-full bg-teal-700 text-white hover:bg-teal-800 sm:w-auto"
                >
                  Try Again
                </Button>
              </div>
            </motion.div>
          )}

          {state === "result" && plan && input && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <PlanDashboard plan={plan} input={input} onRegenerate={handleRegenerate} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
