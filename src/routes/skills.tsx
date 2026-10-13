import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Pencil } from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { loadSkills, saveSkills } from "@/lib/studio-store";
import type { SkillProfile } from "@/lib/studio-types";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/skills")({
  head: () => ({
    meta: [
      { title: "Skills — Studio" },
      { name: "description", content: "Built-in and custom reusable instructions that shape AI document analysis." },
      { property: "og:title", content: "Skills — Studio" },
      { property: "og:description", content: "Reusable AI instructions for document work." },
    ],
  }),
  component: SkillsPage,
});

function SkillsPage() {
  const [skills, setSkills] = useState<SkillProfile[]>([]);
  const [name, setName] = useState("");
  const [instruction, setInstruction] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => setSkills(loadSkills()), []);
  const update = (next: SkillProfile[]) => { setSkills(next); saveSkills(next); };
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader title="Skills" subtitle="Your document expertise, tailored to each task." />
      <div className="grid gap-3 md:grid-cols-2">
        {skills.map((s) => (
          <div key={s.id} className="flex items-start gap-3 rounded-lg border bg-card p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-medium">{s.name}<span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">{s.custom ? "Custom" : "Built-in"}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{s.instruction}</p>
            </div>
            {s.custom && <div className="flex flex-col"><Button size="icon" variant="ghost" aria-label={`Edit ${s.name}`} onClick={() => { setEditing(s.id); setName(s.name); setInstruction(s.instruction); }}><Pencil size={16} /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${s.name}`} onClick={() => update(skills.filter((x) => x.id !== s.id))}><Trash2 size={16} /></Button></div>}
            <Switch checked={s.enabled} onCheckedChange={(v) => update(skills.map((x) => (x.id === s.id ? { ...x, enabled: v } : x)))} aria-label={`Enable ${s.name}`} />
          </div>
        ))}
      </div>
      <form className="glass mt-8 space-y-3 rounded-2xl p-5" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || !instruction.trim()) return toast.error("Give the skill a name and instructions");
        const values = { name: name.trim().slice(0, 60), instruction: instruction.trim().slice(0, 2000) };
        update(editing ? skills.map(s => s.id === editing ? {...s, ...values} : s) : [...skills, { id: crypto.randomUUID(), ...values, enabled: true, custom: true }]);
        setName(""); setInstruction(""); setEditing(null); toast.success(editing ? "Skill updated" : "Skill added");
      }}>
        <div className="font-semibold">{editing ? "Edit custom skill" : "New custom skill"}</div>
        <Input aria-label="Skill name" placeholder="Name, e.g. Invoice checker" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <Textarea aria-label="Skill instructions" placeholder="Instructions the AI should follow…" value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={4} maxLength={2000} />
        <Button type="submit" className="rounded-full">{editing ? "Save changes" : "Add skill"}</Button>
        {editing && <Button type="button" variant="ghost" onClick={() => {setEditing(null); setName(""); setInstruction("");}}>Cancel</Button>}
      </form>
    </div>
  );
}
