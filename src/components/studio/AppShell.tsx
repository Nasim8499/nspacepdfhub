import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Home, PenLine, MessageSquare, Library, Wand2, Settings, ShieldCheck, FileStack } from "lucide-react";
import { DbHealthBadge } from "./DbHealth";

const nav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/editor", label: "Editor", icon: PenLine },
  { to: "/chat", label: "AI agent", icon: MessageSquare },
  { to: "/library", label: "Library", icon: Library },
  { to: "/skills", label: "Skills", icon: Wand2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));
  if (path === "/") return <div className="fixed inset-0 overflow-hidden bg-background text-foreground pt-safe">{children}</div>;
  return (
    <div className="flex h-dvh bg-background text-foreground">
      <aside className="glass pt-safe z-30 hidden w-60 shrink-0 flex-col rounded-none border-y-0 border-l-0 md:flex">
        <Link to="/" className="flex items-center gap-2.5 px-5 py-5 font-semibold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><FileStack size={17} /></span>
          <span className="leading-tight">Studio<span className="block text-[11px] font-normal text-muted-foreground">AI document agent</span></span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5 px-3">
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
