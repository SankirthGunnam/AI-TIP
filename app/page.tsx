"use client";

import { useState } from "react";
import ProjectInputForm from "@/components/planner/ProjectInputForm";
import PlanDashboard from "@/components/planner/PlanDashboard";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { Loader2, AlertCircle, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

type AppState = "input" | "loading" | "result" | "error";

export default function Home() {
  const [state, setState] = useState<AppState>("input");
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [input, setInput] = useState<ProjectInput | null>(null);
  const [error, setError] = useState<string>("");

  const handleGenerate = async (formInput: ProjectInput) => {
    setState("loading");
    setInput(formInput);
    setError("");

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
    }
  };

  const handleRegenerate = () => {
    if (!input) { setState("input"); return; }
    handleGenerate(input);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center">
              <span className="text-white text-xs font-bold">P</span>
            </div>
            <span className="font-semibold text-gray-900">PlanForge</span>
            <span className="text-xs bg-indigo-50 text-indigo-600 border border-indigo-100 px-2 py-0.5 rounded-full ml-1">AI-Powered</span>
          </div>
          {state === "result" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setState("input")}
              className="gap-1 text-sm text-gray-600"
            >
              <ChevronLeft className="w-4 h-4" /> New Project
            </Button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {state === "input" && (
          <ProjectInputForm onSubmit={handleGenerate} loading={false} />
        )}

        {state === "loading" && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
            </div>
            <div className="text-center space-y-1">
              <p className="text-lg font-semibold text-gray-900">Generating Your Project Plan</p>
              <p className="text-sm text-gray-500">AI is analyzing requirements and designing your team structure...</p>
            </div>
            <div className="flex gap-2 mt-2">
              {["Analyzing scope", "Sizing team", "Picking tech stack", "Planning phases"].map((step, i) => (
                <span key={i} className="text-xs bg-white border border-gray-200 text-gray-500 px-2.5 py-1 rounded-full animate-pulse" style={{ animationDelay: `${i * 0.3}s` }}>
                  {step}
                </span>
              ))}
            </div>
          </div>
        )}

        {state === "error" && (
          <div className="max-w-lg mx-auto text-center space-y-4 mt-20">
            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7 text-red-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-900">Something went wrong</p>
              <p className="text-sm text-gray-500 mt-1">{error}</p>
            </div>
            <div className="flex gap-2 justify-center">
              <Button onClick={() => setState("input")} variant="outline">Back to Form</Button>
              <Button onClick={handleRegenerate} className="bg-indigo-600 hover:bg-indigo-700 text-white">Try Again</Button>
            </div>
          </div>
        )}

        {state === "result" && plan && input && (
          <PlanDashboard plan={plan} input={input} onRegenerate={handleRegenerate} />
        )}
      </main>
    </div>
  );
}
