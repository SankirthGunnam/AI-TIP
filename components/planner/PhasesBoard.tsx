"use client";

import { useState } from "react";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProjectPhase } from "@/types/plan";
import { getTotalWeeks } from "@/lib/plan-utils";
import { Calendar, Plus, Trash2, GripVertical, Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  phases: ProjectPhase[];
  onChange: (phases: ProjectPhase[]) => void;
}

function EditableText({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <span
        className={cn("cursor-text hover:bg-white/20 rounded px-0.5 group/et", className)}
        onClick={() => { setDraft(value); setEditing(true); }}
      >
        {value}
        <Pencil className="w-3 h-3 inline ml-1 opacity-0 group-hover/et:opacity-60 transition-opacity" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="h-6 text-sm py-0 px-1 w-32 bg-white/20 border-white/40 text-white placeholder:text-white/60"
        onKeyDown={(e) => {
          if (e.key === "Enter") { onChange(draft); setEditing(false); }
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <button onClick={() => { onChange(draft); setEditing(false); }} className="text-white/80 hover:text-white"><Check className="w-3.5 h-3.5" /></button>
      <button onClick={() => setEditing(false)} className="text-white/60 hover:text-white/80"><X className="w-3.5 h-3.5" /></button>
    </span>
  );
}

function PhaseCard({ phase, totalWeeks, onUpdate, onDelete }: {
  phase: ProjectPhase;
  totalWeeks: number;
  onUpdate: (p: ProjectPhase) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: phase.id });
  const widthPct = Math.max(10, (phase.durationWeeks / totalWeeks) * 100);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    width: `${widthPct}%`,
    minWidth: "160px",
  };

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, backgroundColor: phase.color }}
      className="relative rounded-xl p-4 text-white shadow-md group/phase flex-shrink-0"
    >
      <div
        {...attributes}
        {...listeners}
        className="absolute top-2 left-2 cursor-grab active:cursor-grabbing text-white/40 hover:text-white/80 touch-none"
      >
        <GripVertical className="w-4 h-4" />
      </div>

      <div className="ml-4">
        <div className="font-semibold text-sm">
          <EditableText value={phase.name} onChange={(v) => onUpdate({ ...phase, name: v })} />
        </div>

        <div className="mt-1 flex items-center gap-1 text-white/80 text-xs">
          <span className="font-medium">{phase.durationWeeks}w</span>
          <span>·</span>
          <button
            onClick={() => onUpdate({ ...phase, durationWeeks: Math.max(1, phase.durationWeeks - 1) })}
            className="w-4 h-4 bg-white/20 hover:bg-white/30 rounded text-xs flex items-center justify-center"
          >−</button>
          <button
            onClick={() => onUpdate({ ...phase, durationWeeks: phase.durationWeeks + 1 })}
            className="w-4 h-4 bg-white/20 hover:bg-white/30 rounded text-xs flex items-center justify-center"
          >+</button>
        </div>

        {phase.deliverables.length > 0 && (
          <div className="mt-2 space-y-0.5">
            {phase.deliverables.slice(0, 2).map((d, i) => (
              <div key={i} className="text-xs text-white/70 flex items-start gap-1">
                <span className="mt-0.5">◦</span>
                <span className="line-clamp-1">{d}</span>
              </div>
            ))}
            {phase.deliverables.length > 2 && (
              <div className="text-xs text-white/50">+{phase.deliverables.length - 2} more</div>
            )}
          </div>
        )}
      </div>

      <button
        onClick={onDelete}
        className="absolute top-2 right-2 text-white/30 hover:text-white/80 opacity-0 group-hover/phase:opacity-100 transition-opacity"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function PhasesBoard({ phases, onChange }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const totalWeeks = getTotalWeeks(phases);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = phases.findIndex((p) => p.id === active.id);
    const to = phases.findIndex((p) => p.id === over.id);
    const updated = [...phases];
    const [removed] = updated.splice(from, 1);
    updated.splice(to, 0, removed);
    onChange(updated.map((p, i) => ({ ...p, order: i + 1 })));
  };

  const addPhase = () => {
    const colors = ["#6366f1", "#8b5cf6", "#ec4899", "#f97316", "#10b981", "#3b82f6", "#f59e0b"];
    const newPhase: ProjectPhase = {
      id: `phase-new-${Date.now()}`,
      name: "New Phase",
      durationWeeks: 2,
      order: phases.length + 1,
      deliverables: ["Deliverable 1"],
      teamInvolved: [],
      color: colors[phases.length % colors.length],
    };
    onChange([...phases, newPhase]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-pink-600" />
          <h2 className="text-lg font-semibold text-gray-900">Project Phases</h2>
          <Badge className="bg-pink-100 text-pink-700 text-xs">{totalWeeks} weeks total</Badge>
        </div>
        <Button onClick={addPhase} variant="outline" size="sm" className="gap-1 text-xs h-8">
          <Plus className="w-3.5 h-3.5" /> Add Phase
        </Button>
      </div>

      <p className="text-xs text-gray-400">Drag to reorder phases • Click name to rename • Use +/− to adjust duration</p>

      {/* Timeline bar */}
      <div className="bg-gray-100 rounded-lg p-1 overflow-x-auto">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={phases.map((p) => p.id)} strategy={horizontalListSortingStrategy}>
            <div className="flex gap-2 min-w-max p-1">
              {phases.map((phase) => (
                <PhaseCard
                  key={phase.id}
                  phase={phase}
                  totalWeeks={totalWeeks}
                  onUpdate={(updated) => onChange(phases.map((p) => p.id === updated.id ? updated : p))}
                  onDelete={() => onChange(phases.filter((p) => p.id !== phase.id).map((p, i) => ({ ...p, order: i + 1 })))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Timeline ruler */}
      <div className="flex gap-1 items-center text-xs text-gray-400 px-1 overflow-x-auto">
        {phases.map((p, i) => (
          <div key={p.id} className="flex items-center gap-1 shrink-0" style={{ width: `${Math.max(10, (p.durationWeeks / totalWeeks) * 100)}%`, minWidth: "160px" }}>
            <span className="truncate">{i + 1}. {p.name}</span>
            <span className="text-gray-300 shrink-0">({p.durationWeeks}w)</span>
          </div>
        ))}
      </div>
    </div>
  );
}
