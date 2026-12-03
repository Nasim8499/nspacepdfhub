import { useEffect, useState } from "react";
import { Logo } from "./Logo";

const SEEN_KEY = "studio_splash_seen";

// Cold-start launch splash. Runs once per browsing session, dissolves to reveal
// the already-hydrated workspace, and is skipped entirely for reduced motion.
export function LaunchSplash() {
  const [phase, setPhase] = useState<"idle" | "show" | "out" | "done">("idle");

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || sessionStorage.getItem(SEEN_KEY)) {
      setPhase("done");
      return;
    }
    sessionStorage.setItem(SEEN_KEY, "1");
    setPhase("show");
    const out = window.setTimeout(() => setPhase("out"), 700);
    const done = window.setTimeout(() => setPhase("done"), 920);
    return () => {
      window.clearTimeout(out);
      window.clearTimeout(done);
    };
  }, []);

  if (phase === "idle" || phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] grid place-items-center bg-background/95 backdrop-blur-3xl ${
        phase === "out" ? "splash-out pointer-events-none" : ""
      }`}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="splash-icon relative">
          <Logo size={96} className="rounded-[1.75rem] shadow-glass" />
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[1.75rem]">
            <span className="splash-shimmer absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
          </span>
        </div>
        <p className="splash-sub type-footnote uppercase tracking-[0.18em] text-muted-foreground">
          AI Document &amp; PDF Studio
        </p>
      </div>
    </div>
  );
}
