"use client";

import { useState } from "react";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent, DragOverEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SortableCard } from "@/components/dnd/SortableCard";
import { TechItem } from "@/types/plan";
import { TECH_CATEGORY_COLORS, PRIORITY_BADGE, groupTechByCategory } from "@/lib/plan-utils";
import { Code2, Plus, Trash2, ChevronDown, ChevronUp, Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  techStack: TechItem[];
  onChange: (tech: TechItem[]) => void;
}

const CATEGORIES = ["frontend", "backend", "database", "devops", "cloud", "testing", "tools", "ai-ml"] as const;

const CATEGORY_ICONS: Record<string, string> = {
  frontend: "🎨",
  backend: "⚙️",
  database: "🗄️",
  devops: "🔧",
  cloud: "☁️",
  testing: "🧪",
  tools: "🛠️",
  "ai-ml": "🤖",
};

function EditableText({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <span
        className={cn("cursor-text hover:bg-gray-100 rounded px-0.5 group/et", className)}
        onClick={() => { setDraft(value); setEditing(true); }}
      >
        {value || <span className="text-gray-400 italic">{placeholder}</span>}
        <Pencil className="w-3 h-3 inline ml-1 opacity-0 group-hover/et:opacity-40 transition-opacity" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="h-6 text-sm py-0 px-1 w-auto min-w-24"
        onKeyDown={(e) => {
          if (e.key === "Enter") { onChange(draft); setEditing(false); }
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <button onClick={() => { onChange(draft); setEditing(false); }} className="text-green-600"><Check className="w-3.5 h-3.5" /></button>
      <button onClick={() => setEditing(false)} className="text-gray-400"><X className="w-3.5 h-3.5" /></button>
    </span>
  );
}

function TechCard({ item, onUpdate, onDelete }: { item: TechItem; onUpdate: (t: TechItem) => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card className="border hover:border-indigo-200 transition-colors pl-6 group/card">
      <CardContent className="p-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm text-gray-900">
                <EditableText value={item.name} onChange={(v) => onUpdate({ ...item, name: v })} />
              </span>
              <Badge className={cn("text-xs px-1.5 py-0", PRIORITY_BADGE[item.priority])}>
                {item.priority}
              </Badge>
              <select
                value={item.category}
                onChange={(e) => onUpdate({ ...item, category: e.target.value as TechItem["category"] })}
                className="text-xs border border-gray-200 rounded px-1.5 py-0.5 bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={item.priority}
                onChange={(e) => onUpdate({ ...item, priority: e.target.value as TechItem["priority"] })}
                className="text-xs border border-gray-200 rounded px-1.5 py-0.5 bg-white"
              >
                <option value="must-have">Must-have</option>
                <option value="recommended">Recommended</option>
                <option value="optional">Optional</option>
              </select>
            </div>

            {expanded && (
              <div className="mt-2 space-y-1.5">
                <p className="text-xs text-gray-500 leading-relaxed">
                  <span className="font-medium">Why: </span>
                  <EditableText value={item.reason} onChange={(v) => onUpdate({ ...item, reason: v })} placeholder="Add reasoning..." className="text-xs" />
                </p>
                {item.alternatives.length > 0 && (
                  <p className="text-xs text-gray-400">
                    Alternatives: {item.alternatives.join(", ")}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => setExpanded(!expanded)} className="text-gray-400 hover:text-gray-600 p-1">
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button onClick={onDelete} className="text-gray-200 hover:text-red-500 p-1 transition-colors opacity-0 group-hover/card:opacity-100">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TechStackBoard({ techStack, onChange }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const grouped = groupTechByCategory(techStack);
  const categories = Object.keys(grouped);

  const displayItems = activeCategory === "all"
    ? techStack
    : techStack.filter((t) => t.category === activeCategory);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = techStack.findIndex((t) => t.id === active.id);
    const to = techStack.findIndex((t) => t.id === over.id);
    const updated = [...techStack];
    const [removed] = updated.splice(from, 1);
    updated.splice(to, 0, removed);
    onChange(updated);
  };

  const addTech = () => {
    const newItem: TechItem = {
      id: `tech-new-${Date.now()}`,
      name: "New Technology",
      category: activeCategory !== "all" ? activeCategory as TechItem["category"] : "tools",
      reason: "Add reasoning here",
      alternatives: [],
      priority: "recommended",
    };
    onChange([...techStack, newItem]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-purple-600" />
          <h2 className="text-lg font-semibold text-gray-900">Tech Stack</h2>
          <Badge className="bg-purple-100 text-purple-700 text-xs">{techStack.length} items</Badge>
        </div>
        <Button onClick={addTech} variant="outline" size="sm" className="gap-1 text-xs h-8">
          <Plus className="w-3.5 h-3.5" /> Add Tech
        </Button>
      </div>

      {/* Category filter tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setActiveCategory("all")}
          className={cn(
            "text-xs px-2.5 py-1 rounded-full border transition-colors",
            activeCategory === "all"
              ? "bg-purple-600 text-white border-purple-600"
              : "bg-white text-gray-600 border-gray-200 hover:border-purple-300"
          )}
        >
          All ({techStack.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              "text-xs px-2.5 py-1 rounded-full border transition-colors",
              activeCategory === cat
                ? "bg-purple-600 text-white border-purple-600"
                : "bg-white text-gray-600 border-gray-200 hover:border-purple-300"
            )}
          >
            {CATEGORY_ICONS[cat]} {cat} ({grouped[cat].length})
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-400">Drag to reorder • Click name to rename • Change category/priority inline</p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={displayItems.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {displayItems.map((item) => (
              <SortableCard key={item.id} id={item.id}>
                <TechCard
                  item={item}
                  onUpdate={(updated) => onChange(techStack.map((t) => t.id === updated.id ? updated : t))}
                  onDelete={() => onChange(techStack.filter((t) => t.id !== item.id))}
                />
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
