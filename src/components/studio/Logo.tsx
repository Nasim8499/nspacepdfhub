import { useId } from "react";

// Studio's app mark: a layered continuous-corner document badge with an
// indigo-to-cyan gradient, a crisp fold corner and a central AI spark.
export function Logo({ size = 36, className = "" }: { size?: number; className?: string }) {
  const raw = useId().replace(/[:]/g, "");
  const grad = `studio-grad-${raw}`;
  const sheen = `studio-sheen-${raw}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <defs>
        <linearGradient id={grad} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={sheen} x1="6" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="5" y="5" width="54" height="54" rx="17" fill={`url(#${grad})`} />
      <rect x="5" y="5" width="54" height="54" rx="17" fill={`url(#${sheen})`} />
      <path
        d="M24 17h11.5L45 26.5V47a4.5 4.5 0 0 1-4.5 4.5h-16.5A4.5 4.5 0 0 1 19.5 47V21.5A4.5 4.5 0 0 1 24 17Z"
        fill="#ffffff"
        fillOpacity="0.95"
      />
      <path d="M35.5 17l9.5 9.5h-7a2.5 2.5 0 0 1-2.5-2.5v-7Z" fill="#A5B4FC" />
      <path d="M32 29.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9 1.9-5Z" fill="#4F46E5" />
      <circle cx="43.5" cy="43.5" r="2.2" fill="#06B6D4" />
    </svg>
  );
}
