import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Home, PenLine, MessageSquare, Library, Wand2, Settings, ShieldCheck, FileStack } from "lucide-react";

const nav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/editor", label: "Editor", icon: PenLine },
  { to: "/chat", label: "AI chat", icon: MessageSquare },
  { to: "/library", label: "Library", icon: Library },
  { to: "/skills", label: "Skills", icon: Wand2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="glass pt-safe z-30 shrink-0 rounded-none border-x-0 border-t-0">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm"><FileStack size={16} /></span>
            <span>Studio<span className="ml-2 hidden text-xs font-normal text-muted-foreground lg:inline">Document workspace</span></span>
          </Link>
          <nav className="ml-6 hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} className={`rounded-full px-3 py-1.5 text-sm transition ${isActive(n.to) ? "bg-foreground text-background" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"}`}>{n.label}</Link>
            ))}
          </nav>
          <Link to="/capabilities" className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5"><ShieldCheck size={14} /> Capabilities</Link>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      <nav className="glass pb-safe fixed inset-x-3 bottom-3 z-40 rounded-3xl md:hidden">
        <div className="grid grid-cols-6">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${isActive(n.to) ? "text-primary" : "text-muted-foreground"}`}>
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
