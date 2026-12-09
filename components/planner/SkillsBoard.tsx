"use client";

import { useState } from "react";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SortableCard } from "@/components/dnd/SortableCard";
import { SkillRequirement } from "@/types/plan";
import { LEVEL_BADGE } from "@/lib/plan-utils";
import { BookOpen, Plus, Trash2, Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { arrayMove } from "@/lib/plan-utils";

interface Props {
  skills: SkillRequirement[];
  onChange: (skills: SkillRequirement[]) => void;
}

const CATEGORY_COLOR: Record<string, string> = {
  technical: "bg-blue-50 text-blue-700 border border-blue-100",
  soft: "bg-green-50 text-green-700 border border-green-100",
  domain: "bg-orange-50 text-orange-700 border border-orange-100",
};

function EditableText({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <span className={cn("cursor-text hover:bg-gray-100 rounded px-0.5 group/et", className)} onClick={() => { setDraft(value); setEditing(true); }}>
        {value}
        <Pencil className="w-3 h-3 inline ml-1 opacity-0 group-hover/et:opacity-40 transition-opacity" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} className="h-6 text-sm py-0 px-1 w-auto min-w-24"
        onKeyDown={(e) => { if (e.key === "Enter") { onChange(draft); setEditing(false); } if (e.key === "Escape") setEditing(false); }} />
      <button onClick={() => { onChange(draft); setEditing(false); }} className="text-green-600"><Check className="w-3.5 h-3.5" /></button>
      <button onClick={() => setEditing(false)} className="text-gray-400"><X className="w-3.5 h-3.5" /></button>
    </span>
  );
}

export default function SkillsBoard({ skills, onChange }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [filterCat, setFilterCat] = useState<string>("all");

  const displayed = filterCat === "all" ? skills : skills.filter((s) => s.category === filterCat);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = skills.findIndex((s) => s.id === active.id);
    const to = skills.findIndex((s) => s.id === over.id);
    onChange(arrayMove(skills, from, to));
  };

  const addSkill = () => {
    onChange([...skills, {
      id: `skill-new-${Date.now()}`,
      skill: "New Skill",
      category: "technical",
      level: "intermediate",
      rolesNeeding: [],
    }]);
  };

  const counts = { all: skills.length, technical: 0, soft: 0, domain: 0 };
  skills.forEach((s) => { counts[s.category] = (counts[s.category] || 0) + 1; });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-green-600" />
          <h2 className="text-lg font-semibold text-gray-900">Skills Required</h2>
          <Badge className="bg-green-100 text-green-700 text-xs">{skills.length} skills</Badge>
        </div>
        <Button onClick={addSkill} variant="outline" size="sm" className="gap-1 text-xs h-8">
          <Plus className="w-3.5 h-3.5" /> Add Skill
        </Button>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {(["all", "technical", "soft", "domain"] as const).map((cat) => (
          <button key={cat} onClick={() => setFilterCat(cat)}
            className={cn("text-xs px-2.5 py-1 rounded-full border transition-colors capitalize",
              filterCat === cat ? "bg-green-600 text-white border-green-600" : "bg-white text-gray-600 border-gray-200 hover:border-green-300"
            )}>
            {cat} ({counts[cat as keyof typeof counts] ?? 0})
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-400">Drag to reorder • Click skill name to edit • Change category and level inline</p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={displayed.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {displayed.map((skill) => (
              <SortableCard key={skill.id} id={skill.id}>
                <div className="border rounded-lg p-3 bg-white hover:border-green-200 transition-colors pl-6 group/sc">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="font-medium text-sm text-gray-900">
                        <EditableText value={skill.skill} onChange={(v) => onChange(skills.map((s) => s.id === skill.id ? { ...s, skill: v } : s))} />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", CATEGORY_COLOR[skill.category])}>
                          <select
                            value={skill.category}
                            onChange={(e) => onChange(skills.map((s) => s.id === skill.id ? { ...s, category: e.target.value as SkillRequirement["category"] } : s))}
                            className="bg-transparent text-xs border-none outline-none cursor-pointer capitalize"
                          >
                            <option value="technical">technical</option>
                            <option value="soft">soft</option>
                            <option value="domain">domain</option>
                          </select>
                        </span>
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", LEVEL_BADGE[skill.level])}>
                          <select
                            value={skill.level}
                            onChange={(e) => onChange(skills.map((s) => s.id === skill.id ? { ...s, level: e.target.value as SkillRequirement["level"] } : s))}
                            className="bg-transparent text-xs border-none outline-none cursor-pointer"
                          >
                            <option value="basic">basic</option>
                            <option value="intermediate">intermediate</option>
                            <option value="advanced">advanced</option>
                            <option value="expert">expert</option>
                          </select>
                        </span>
                      </div>
                      {skill.rolesNeeding.length > 0 && (
                        <p className="text-xs text-gray-400">{skill.rolesNeeding.join(", ")}</p>
                      )}
                    </div>
                    <button
                      onClick={() => onChange(skills.filter((s) => s.id !== skill.id))}
                      className="text-gray-200 hover:text-red-500 transition-colors opacity-0 group-hover/sc:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
