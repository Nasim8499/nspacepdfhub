import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Home, PenLine, MessageSquare, Library, Wand2, Settings, ShieldCheck, FileStack, Menu, X, Search, CornerDownLeft } from "lucide-react";
import { searchStudio, type SearchPage } from "@/lib/studio-search";
import { loadSkills } from "@/lib/studio-store";
import type { SkillProfile } from "@/lib/studio-types";
import { DbHealthBadge } from "./DbHealth";

const nav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/editor", label: "Editor", icon: PenLine },
  { to: "/chat", label: "AI agent", icon: MessageSquare },
  { to: "/library", label: "Library", icon: Library },
  { to: "/skills", label: "Skills", icon: Wand2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;


const allPages: SearchPage[] = [
  ...nav.map((n) => ({ to: n.to, label: n.label })),
  { to: "/capabilities", label: "Capabilities" },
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

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const go = (to: string) => { void navigate({ to }); setOpen(false); };
  if (path === "/") return <div className="fixed inset-0 overflow-hidden bg-background text-foreground pt-safe">
    <button aria-label="Open menu" onClick={() => setOpen(true)} className="glass fixed left-4 top-[calc(env(safe-area-inset-top)+12px)] z-40 grid h-11 w-11 place-items-center rounded-full active:scale-90 transition"><Menu size={19} /></button>
    <div onClick={() => setOpen(false)} className={`fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
    <aside aria-label="Menu" className={`glass pt-safe fixed inset-y-0 left-0 z-50 flex w-72 flex-col rounded-none rounded-r-3xl transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${open ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center justify-between px-5 py-5"><span className="flex items-center gap-2.5 font-semibold"><span className="grid h-9 w-9 place-items-center rounded-2xl bg-primary text-primary-foreground"><FileStack size={17} /></span>Studio</span><button aria-label="Close menu" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-foreground/5"><X size={18} /></button></div>
      <SidebarSearch onNavigate={go} />
      <nav className="mt-2 flex flex-1 flex-col gap-1 px-3">
        {[...nav, { to: "/capabilities", label: "Capabilities", icon: ShieldCheck } as const].map((n) => (
          <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={`flex min-h-[48px] items-center gap-3 rounded-2xl px-4 text-[15px] transition active:scale-[0.98] ${isActive(n.to) ? "bg-primary/10 font-medium text-primary" : "text-foreground/80 hover:bg-foreground/5"}`}><n.icon size={19} />{n.label}</Link>
        ))}
      </nav>
      <div className="border-t p-3 pb-safe"><DbHealthBadge /></div>
    </aside>
    {children}
  </div>;
  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="glass pt-safe z-30 hidden w-60 shrink-0 flex-col rounded-none border-y-0 border-l-0 md:flex">
        <Link to="/" className="flex items-center gap-2.5 px-5 py-5 font-semibold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><FileStack size={17} /></span>
          <span className="leading-tight">Studio<span className="block text-[11px] font-normal text-muted-foreground">AI document agent</span></span>
        </Link>
        <SidebarSearch onNavigate={go} />
        <nav className="mt-2 flex flex-1 flex-col gap-0.5 px-3">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200 active:scale-[0.98] ${isActive(n.to) ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}`}>
              <n.icon size={17} />{n.label}
            </Link>
          ))}
        </nav>
        <div className="space-y-1 border-t p-3">
          <DbHealthBadge />
          <Link to="/capabilities" className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted-foreground hover:bg-foreground/5"><ShieldCheck size={13} /> Capabilities</Link>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass pt-safe z-30 flex shrink-0 items-center gap-2 rounded-none border-x-0 border-t-0 px-4 md:hidden">
          <Link to="/" className="flex h-12 items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded-xl bg-primary text-primary-foreground"><FileStack size={14} /></span>Studio</Link>
          <div className="ml-auto w-40"><DbHealthBadge compact /></div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto overscroll-contain pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      </div>
      <nav className="glass pb-safe fixed inset-x-3 bottom-3 z-40 rounded-3xl md:hidden">
        <div className="grid grid-cols-6">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-2 text-[10px] transition active:scale-90 ${isActive(n.to) ? "text-primary" : "text-muted-foreground"}`}>
              <n.icon size={19} />{n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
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
