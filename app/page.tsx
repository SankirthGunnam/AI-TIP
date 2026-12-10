"use client";

import { useState } from "react";
import { MessageSquare, PanelRight, Sparkles } from "lucide-react";
import ChatPane from "@/components/studio/ChatPane";
import StudioPane from "@/components/studio/StudioPane";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { cn } from "@/lib/utils";

type MobilePane = "chat" | "studio";

export default function Home() {
  const [plan, setPlan] = useState<ProjectPlan | null>(null);
  const [input, setInput] = useState<ProjectInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>("chat");

  const handleGenerate = async (formInput: ProjectInput) => {
    setLoading(true);
    setInput(formInput);
    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formInput),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate plan");
      setPlan(data as ProjectPlan);
      setMobilePane("studio");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = () => {
    if (input) void handleGenerate(input);
  };

  const notebookTitle = plan?.projectName ?? input?.name ?? "Untitled plan";

  return (
    <div className="flex h-[100dvh] flex-col bg-[#eef1f4]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white">
            A
          </div>
          <div className="leading-tight">
            <p className="font-heading text-sm font-semibold text-slate-900">AI-TIP</p>
            <p className="hidden text-[10px] uppercase tracking-[0.12em] text-slate-400 sm:block">
              Talent intelligence
            </p>
          </div>
          <span className="mx-2 hidden h-4 w-px bg-slate-200 sm:block" />
          <nav className="hidden items-center gap-3 text-xs font-medium text-slate-500 sm:flex">
            <span className="text-slate-900">Notebook</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-teal-800">
              <Sparkles className="h-3 w-3" />
              Studio
            </span>
          </nav>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("chat")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              mobilePane === "chat" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("studio")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              mobilePane === "studio" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            )}
          >
            <PanelRight className="h-3.5 w-3.5" />
            Studio
          </button>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-[1600px] flex-1 grid-cols-1 gap-0 p-0 lg:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] lg:gap-3 lg:p-3">
        <section
          className={cn(
            "min-h-0 overflow-hidden border-slate-200/80 bg-white lg:rounded-2xl lg:border lg:shadow-sm",
            mobilePane === "chat" ? "flex h-full flex-col" : "hidden lg:flex lg:h-full lg:flex-col"
          )}
        >
          <ChatPane
            plan={plan}
            loading={loading}
            onGenerate={handleGenerate}
            notebookTitle={notebookTitle}
          />
        </section>

        <section
          className={cn(
            "min-h-0 overflow-hidden border-slate-200/80 bg-white lg:rounded-2xl lg:border lg:shadow-sm",
            mobilePane === "studio" ? "flex h-full flex-col" : "hidden lg:flex lg:h-full lg:flex-col"
          )}
        >
          <StudioPane plan={plan} loading={loading} onRegenerate={handleRegenerate} />
        </section>
      </div>
    </div>
  );
}
