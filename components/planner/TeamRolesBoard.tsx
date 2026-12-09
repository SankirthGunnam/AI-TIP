"use client";

import { useState } from "react";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SortableCard } from "@/components/dnd/SortableCard";
import { TeamRole } from "@/types/plan";
import { LEVEL_BADGE } from "@/lib/plan-utils";
import { arrayMove } from "@/lib/plan-utils";
import { Users, Plus, Trash2, Check, X, Pencil, ChevronDown, ChevronUp, AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  roles: TeamRole[];
  onChange: (roles: TeamRole[]) => void;
}

function EditableText({
  value,
  onChange,
  className,
  multiline,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  multiline?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <span
        className={cn("cursor-text hover:bg-gray-100 rounded px-0.5 transition-colors group/text", className)}
        onClick={() => { setDraft(value); setEditing(true); }}
        title="Click to edit"
      >
        {value}
        <Pencil className="w-3 h-3 inline ml-1 opacity-0 group-hover/text:opacity-50 transition-opacity" />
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
      <button onClick={() => { onChange(draft); setEditing(false); }} className="text-green-600 hover:text-green-700"><Check className="w-3.5 h-3.5" /></button>
      <button onClick={() => setEditing(false)} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
    </span>
  );
}

function RoleCard({ role, onUpdate, onDelete }: { role: TeamRole; onUpdate: (r: TeamRole) => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);

  const updateField = <K extends keyof TeamRole>(key: K, val: TeamRole[K]) => onUpdate({ ...role, [key]: val });

  const addSkill = () => onUpdate({ ...role, skills: [...role.skills, "New Skill"] });
  const removeSkill = (i: number) => onUpdate({ ...role, skills: role.skills.filter((_, idx) => idx !== i) });
  const updateSkill = (i: number, v: string) => onUpdate({ ...role, skills: role.skills.map((s, idx) => idx === i ? v : s) });

  return (
    <Card className={cn("border hover:border-indigo-200 transition-colors pl-6", role.critical && "border-l-4 border-l-indigo-400")}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-gray-900 text-sm">
                <EditableText value={role.title} onChange={(v) => updateField("title", v)} />
              </span>
              {role.critical && (
                <span title="Critical role">
                  <Shield className="w-3.5 h-3.5 text-indigo-500" />
                </span>
              )}
              <Badge className={cn("text-xs font-medium px-2 py-0", LEVEL_BADGE[role.level])}>
                {role.level}
              </Badge>
            </div>

            <div className="mt-2 flex items-center gap-3 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>Count:</span>
                <button
                  onClick={() => updateField("count", Math.max(1, role.count - 1))}
                  className="w-5 h-5 rounded bg-gray-100 hover:bg-gray-200 text-xs flex items-center justify-center font-bold"
                >−</button>
                <span className="font-semibold w-5 text-center text-indigo-700">{role.count}</span>
                <button
                  onClick={() => updateField("count", role.count + 1)}
                  className="w-5 h-5 rounded bg-gray-100 hover:bg-gray-200 text-xs flex items-center justify-center font-bold"
                >+</button>
              </div>
              <select
                value={role.level}
                onChange={(e) => updateField("level", e.target.value as TeamRole["level"])}
                className="text-xs border border-gray-200 rounded px-1.5 py-0.5 bg-white"
              >
                <option value="junior">Junior</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </select>
              <label className="flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={role.critical} onChange={(e) => updateField("critical", e.target.checked)} className="w-3 h-3" />
                <span className="text-xs">Critical</span>
              </label>
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {role.skills.map((s, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-0.5 bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded-full group/skill"
                >
                  <EditableText value={s} onChange={(v) => updateSkill(i, v)} className="text-xs" />
                  <button onClick={() => removeSkill(i)} className="ml-0.5 opacity-0 group-hover/skill:opacity-100 hover:text-red-500 transition-opacity">
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              <button
                onClick={addSkill}
                className="text-xs text-indigo-500 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-full transition-colors"
              >
                + Add skill
              </button>
            </div>

            {expanded && role.responsibilities.length > 0 && (
              <div className="mt-2 space-y-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Responsibilities</p>
                {role.responsibilities.map((r, i) => (
                  <div key={i} className="text-xs text-gray-600 flex items-start gap-1">
                    <span className="text-indigo-400 mt-0.5">•</span>
                    {r}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            <button
              onClick={onDelete}
              className="text-gray-300 hover:text-red-500 p-1 rounded transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TeamRolesBoard({ roles, onChange }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = roles.findIndex((r) => r.id === active.id);
    const to = roles.findIndex((r) => r.id === over.id);
    onChange(arrayMove(roles, from, to));
  };

  const addRole = () => {
    const newRole: TeamRole = {
      id: `role-new-${Date.now()}`,
      title: "New Role",
      count: 1,
      level: "mid",
      skills: ["Skill 1"],
      responsibilities: ["Define responsibilities"],
      critical: false,
    };
    onChange([...roles, newRole]);
  };

  const totalHeadcount = roles.reduce((s, r) => s + r.count, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900">Team Roles</h2>
          <Badge className="bg-indigo-100 text-indigo-700 text-xs">{totalHeadcount} people</Badge>
        </div>
        <Button onClick={addRole} variant="outline" size="sm" className="gap-1 text-xs h-8">
          <Plus className="w-3.5 h-3.5" /> Add Role
        </Button>
      </div>

      <p className="text-xs text-gray-400">Drag to reorder • Click any field to edit • Use +/− to adjust headcount</p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={roles.map((r) => r.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {roles.map((role) => (
              <SortableCard key={role.id} id={role.id}>
                <RoleCard
                  role={role}
                  onUpdate={(updated) => onChange(roles.map((r) => r.id === updated.id ? updated : r))}
                  onDelete={() => onChange(roles.filter((r) => r.id !== role.id))}
                />
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
