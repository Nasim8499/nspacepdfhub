import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Home, PenLine, MessageSquare, Library, Wand2, Settings, ShieldCheck, Bot, Menu, X, Search, CornerDownLeft, Upload, FolderOpen, Sparkles } from "lucide-react";
import { Logo } from "./Logo";
import { searchStudio, type SearchPage } from "@/lib/studio-search";
import { loadSkills } from "@/lib/studio-store";
import type { SkillProfile } from "@/lib/studio-types";
import { DbHealthBadge } from "./DbHealth";

const nav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/editor", label: "Editor", icon: PenLine },
  { to: "/chat", label: "AI agent", icon: MessageSquare },
  { to: "/ask", label: "Ask documents", icon: Sparkles },
  { to: "/library", label: "Library", icon: Library },
  { to: "/skills", label: "Skills", icon: Wand2 },
  { to: "/assistants", label: "Assistants", icon: Bot },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;


const allPages: SearchPage[] = [
  ...nav.map((n) => ({ to: n.to, label: n.label })),
  { to: "/capabilities", label: "Capabilities" },
  { to: "/consent", label: "Authorize an assistant" },
];

function SidebarSearch({ onNavigate }: { onNavigate: (to: string) => void }) {
  const [query, setQuery] = useState("");
  const [skills, setSkills] = useState<SkillProfile[]>([]);
  useEffect(() => { setSkills(loadSkills()); }, []);
  const hits = useMemo(() => searchStudio(query, allPages, skills), [query, skills]);
  return (
    <div className="px-3 pt-1">
      <label className="relative block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages, tools, skills…"
          aria-label="Search pages, tools and skills"
          className="min-h-[44px] w-full rounded-2xl border border-foreground/10 bg-foreground/[0.04] pl-9 pr-3 text-[15px] outline-none transition focus:border-primary/40 focus:bg-background"
        />
      </label>
      {query.trim() && (
        <div className="mt-2 max-h-72 overflow-auto rounded-2xl border border-foreground/10 bg-background/80 p-1.5 shadow-sm backdrop-blur">
          {hits.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">Nothing matches “{query.trim()}”.</p>}
          {hits.map((hit) => (
            <button
              key={hit.key}
              onClick={() => { onNavigate(hit.to); setQuery(""); }}
              className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-foreground/5 active:scale-[0.99]"
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-primary">{hit.kind}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{hit.label}</span>
                {hit.detail && <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>}
              </span>
              <CornerDownLeft size={13} className="ml-auto mt-1 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const quickActions: Record<string, { to: string; label: string; icon: typeof Home }[]> = {
  "/": [{ to: "/editor", label: "Upload a PDF", icon: Upload }, { to: "/library", label: "Open a document", icon: FolderOpen }],
  "/editor": [{ to: "/library", label: "Open from library", icon: FolderOpen }, { to: "/chat", label: "Ask AI about a PDF", icon: Sparkles }],
  "/chat": [{ to: "/editor", label: "Edit a PDF", icon: PenLine }, { to: "/skills", label: "Choose skills", icon: Wand2 }],
  "/ask": [{ to: "/library", label: "Add a document", icon: FolderOpen }, { to: "/assistants", label: "Manage assistants", icon: Bot }],
  "/library": [{ to: "/editor", label: "Upload a PDF", icon: Upload }, { to: "/chat", label: "Analyse a document", icon: Sparkles }],
  "/skills": [{ to: "/chat", label: "Try skills in AI agent", icon: Sparkles }],
  "/assistants": [{ to: "/consent", label: "Connect an assistant", icon: Bot }, { to: "/settings", label: "Assistant settings", icon: Settings }],
  "/consent": [{ to: "/assistants", label: "Back to assistants", icon: Bot }],
  "/settings": [{ to: "/capabilities", label: "See what works", icon: ShieldCheck }],
  "/capabilities": [{ to: "/settings", label: "Set up providers", icon: Settings }],
};

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const mainRef = useRef<HTMLElement | null>(null);
  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const go = (to: string) => { void navigate({ to }); setOpen(false); };
  const key = Object.keys(quickActions).filter((k) => isActive(k)).sort((x, y) => y.length - x.length)[0] ?? "/";
  const actions = quickActions[key] ?? [];
  const current = [...nav, { to: "/capabilities", label: "Capabilities" }].find((n) => n.to === key);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const isHome = path === "/";
  useEffect(() => {
    const el = mainRef.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    );
  }, [path]);
  return <div className={isHome ? "fixed inset-0 overflow-hidden bg-background text-foreground pt-safe" : "flex h-dvh flex-col bg-background text-foreground"}>
    <button aria-label="Open menu" onClick={() => setOpen(true)} className="glass fixed left-4 top-[calc(env(safe-area-inset-top)+12px)] z-40 grid h-11 w-11 place-items-center rounded-full shadow-glass transition active:scale-90"><Menu size={19} /></button>
    <div onClick={() => setOpen(false)} className={`fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
    <aside aria-label="Menu" className={`glass pt-safe fixed inset-y-0 left-0 z-50 flex w-[19rem] max-w-[85vw] flex-col rounded-none rounded-r-[2rem] shadow-glass transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${open ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center justify-between px-5 py-5"><span className="flex items-center gap-2.5 font-semibold tracking-tight"><Logo size={36} className="rounded-2xl shadow-sm" />Studio</span><button aria-label="Close menu" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full bg-foreground/5 transition active:scale-90"><X size={18} /></button></div>
      <SidebarSearch onNavigate={go} />
      <div className="flex-1 overflow-auto">
        {actions.length > 0 && <div className="mt-4 px-3">
          <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Quick actions{current ? ` · ${current.label}` : ""}</p>
          <div className="grid grid-cols-2 gap-2">
            {actions.map((a) => <button key={a.label} onClick={() => go(a.to)} className="flex min-h-[64px] flex-col items-start justify-between gap-1 rounded-2xl bg-primary/[0.07] p-3 text-left text-[13px] font-medium text-primary transition active:scale-[0.97]"><a.icon size={17} />{a.label}</button>)}
          </div>
        </div>}
        <p className="mt-4 px-5 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Pages</p>
        <nav className="flex flex-col gap-1 px-3">
          {[...nav, { to: "/capabilities", label: "Capabilities", icon: ShieldCheck } as const].map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-4 text-[15px] transition active:scale-[0.98] ${isActive(n.to) ? "bg-primary/10 font-medium text-primary" : "text-foreground/80 hover:bg-foreground/5"}`}><n.icon size={19} />{n.label}</Link>
          ))}
        </nav>
      </div>
      <div className="border-t p-3 pb-safe"><DbHealthBadge /></div>
    </aside>
    {isHome ? children : <main ref={mainRef} className="min-h-0 flex-1 overflow-auto overscroll-contain pt-[calc(env(safe-area-inset-top)+68px)] pb-safe">{children}</main>}
  </div>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
