import type { SkillProfile } from "./studio-types";
import { visaDesks } from "./studio-types";

export type SearchPage = { to: string; label: string };
export type SearchHit = { key: string; label: string; detail?: string; to: string; kind: "page" | "skill" | "country" };

function score(haystack: string, q: string): number {
  const h = haystack.toLowerCase();
  if (h === q) return 100;
  if (h.startsWith(q)) return 80;
  if (h.includes(q)) return 60;
  // loose subsequence match so "pdftr" still finds "PDF Editor"
  let i = 0;
  for (const ch of h) if (ch === q[i]) i++;
  return i === q.length ? 25 : 0;
}

/** Filters pages, enabled skills and visa desks for the sidebar search field. */
export function searchStudio(query: string, pages: SearchPage[], skills: SkillProfile[], limit = 10): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: (SearchHit & { s: number })[] = [];
  for (const page of pages) {
    const s = score(page.label, q) + (score(page.to, q) > 0 ? 5 : 0);
    if (s) hits.push({ key: `page:${page.to}`, label: page.label, to: page.to, kind: "page", s });
  }
  for (const skill of skills) {
    if (!skill.enabled) continue;
    const s = score(skill.name, q) + (score(skill.instruction, q) > 0 ? 10 : 0);
    if (s) hits.push({ key: `skill:${skill.id}`, label: skill.name, detail: skill.instruction.slice(0, 70), to: "/skills", kind: "skill", s });
  }
  for (const desk of visaDesks) {
    const s = score(desk.country, q) + (score(desk.visaType, q) > 0 ? 8 : 0) + (score(desk.focus, q) > 0 ? 4 : 0);
    if (s) hits.push({ key: `desk:${desk.id}`, label: `${desk.country} visa desk`, detail: desk.visaType, to: "/skills", kind: "country", s });
  }
  return hits.sort((a, b) => b.s - a.s).slice(0, limit).map(({ s: _s, ...hit }) => hit);
}
