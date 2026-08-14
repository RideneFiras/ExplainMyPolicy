import type { ReactNode } from "react";
import type { Severity } from "../lib/types";

export function Card({
  children,
  className = "",
  ...rest
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`panel ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Spinner({ large = false }: { large?: boolean }) {
  return <span className={`spinner${large ? " spinner-lg" : ""}`} role="status" aria-label="Loading" />;
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "warn";
}) {
  const cls = tone === "error" ? "notice notice-error" : tone === "warn" ? "notice notice-warn" : "notice";
  return (
    <div className={cls} role={tone === "error" ? "alert" : undefined}>
      {children}
    </div>
  );
}

/** Severity carries an icon and a word, never color alone. */
export const SEVERITY_META: Record<Severity, { label: string; icon: string; description: string }> = {
  red: {
    label: "High impact",
    icon: "▲", // filled triangle
    description: "Commonly triggered and expensive, or removes cover you'd assume you had",
  },
  yellow: {
    label: "Worth knowing",
    icon: "◆", // filled diamond
    description: "Situational, or has a workaround such as a rider",
  },
  green: {
    label: "Standard",
    icon: "●", // filled circle
    description: "Boilerplate found in nearly every policy of this type",
  },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span className={`badge badge-${severity}`} title={meta.description}>
      <span aria-hidden="true">{meta.icon}</span>
      {meta.label}
    </span>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: Severity }) {
  return <span className={tone ? `badge badge-${tone}` : "badge"}>{children}</span>;
}

export function PageLabel({ page }: { page: number | null }) {
  if (page == null) return null;
  return <span className="tiny muted">Page {page}</span>;
}
