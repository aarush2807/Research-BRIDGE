import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/format";

type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";

const buttonBase =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-none px-4 py-2 text-sm font-medium no-underline transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-45";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "rb-btn-primary border border-ink bg-ink text-canvas hover:bg-[#303030]",
  secondary: "border border-ink bg-transparent text-ink hover:bg-subtle",
  ghost:
    "border border-transparent bg-transparent px-2 text-accent underline underline-offset-[3px] hover:text-accent-hover",
  destructive:
    "border border-error bg-transparent text-error hover:bg-error-soft",
};

export function Button({
  variant = "secondary",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
}) {
  return (
    <button
      className={cn(buttonBase, buttonVariants[variant], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? "Working…" : children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "secondary",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(buttonBase, buttonVariants[variant], className)}>
      {children}
    </Link>
  );
}

export function TextLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn("rb-link text-[15px]", className)}>
      {children}
    </Link>
  );
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-ink-secondary" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-2 text-xs font-normal text-ink-muted">Optional</span>
        )}
      </label>
      {hint ? <p className="text-xs leading-relaxed text-ink-muted">{hint}</p> : null}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const inputClass =
  "w-full rounded-none border border-[#bdbab2] bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-ink-muted transition-colors focus-visible:border-accent";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, "min-h-28 resize-y", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, "pr-8", props.className)} />;
}

export type ToneKey = "neutral" | "accent" | "success" | "warning" | "error" | "info";

const badgeTone: Record<ToneKey, string> = {
  neutral: "border-divider bg-subtle text-ink-secondary",
  accent: "border-accent/35 bg-accent-soft text-accent",
  success: "border-success/35 bg-success-soft text-success",
  warning: "border-warning/35 bg-warning-soft text-warning",
  error: "border-error/35 bg-error-soft text-error",
  info: "border-info/35 bg-info-soft text-info",
};

const calloutTone: Record<ToneKey, string> = {
  neutral: "border-l-border-strong text-ink-secondary",
  accent: "border-l-accent text-ink",
  success: "border-l-success text-ink",
  warning: "border-l-warning text-ink",
  error: "border-l-error text-error",
  info: "border-l-accent text-ink",
};

export function Badge({ tone = "neutral", children }: { tone?: ToneKey; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-none border px-2 py-0.5 text-xs font-medium",
        badgeTone[tone],
      )}
    >
      {children}
    </span>
  );
}

export function StatusCallout({
  tone = "info",
  title,
  children,
}: {
  tone?: ToneKey;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-y border-divider border-l-2 py-3 pl-4 pr-3 text-[15px]",
        calloutTone[tone],
      )}
      role={tone === "error" ? "alert" : "status"}
    >
      {title ? <p className="text-sm font-semibold text-ink">{title}</p> : null}
      <div className={cn(title ? "mt-1" : "", "leading-relaxed")}>{children}</div>
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string | undefined;
  description?: string | undefined;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section className={cn("border-t border-divider pt-6", className)}>
      {(title || action || description) && (
        <header className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            {title ? (
              <h2 className="text-[1.35rem] leading-snug text-ink">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                {description}
              </p>
            ) : null}
          </div>
          {action}
        </header>
      )}
      <div>{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="border-y border-divider py-8">
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-secondary">{children}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rb-skeleton h-4 w-full", className)} aria-hidden="true" />;
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={index === lines - 1 ? "w-2/3" : "w-full"} />
      ))}
    </div>
  );
}

export function ScoreBar({
  label,
  valueBp,
  weightPercent,
}: {
  label: string;
  valueBp: number;
  weightPercent?: string | undefined;
}) {
  const pct = Math.max(0, Math.min(100, valueBp / 100));
  return (
    <div className="grid grid-cols-[minmax(9rem,1.3fr)_minmax(6rem,2fr)_auto] items-center gap-4">
      <span className="text-sm text-ink">{label}</span>
      <span className="h-1.5 overflow-hidden bg-divider" aria-hidden="true">
        <span
          className="block h-full bg-ink transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="tnum text-sm text-ink-secondary">
        {pct.toFixed(1)}
        {weightPercent ? (
          <span className="ml-1 text-xs text-ink-muted">({weightPercent}%)</span>
        ) : null}
      </span>
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-[15px] text-ink">{value}</dd>
    </div>
  );
}

export function MetricStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: ReactNode;
    sublabel?: ReactNode;
  }>;
}) {
  return (
    <dl className="grid grid-cols-2 border-y border-divider sm:grid-cols-4">
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={cn(
            "py-4 pr-4",
            idx > 0 ? "sm:border-l sm:border-divider sm:pl-5" : "",
            idx >= 2 ? "border-t border-divider sm:border-t-0" : "",
          )}
        >
          <dt className="text-xs text-ink-muted">{item.label}</dt>
          <dd className="tnum mt-1 text-2xl font-normal text-ink">{item.value}</dd>
          {item.sublabel ? (
            <dd className="mt-0.5 text-xs text-ink-secondary">{item.sublabel}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

/* Interactive or Read-only 0–4 Linear Proficiency Indicator */
export function PipMeter({
  value,
  max = 4,
  onSelect,
  label,
}: {
  value: number;
  max?: number;
  onSelect?: (level: number) => void;
  label?: string;
}) {
  return (
    <div
      className="inline-flex items-center gap-1"
      role={label ? "group" : undefined}
      aria-label={label}
    >
      {Array.from({ length: max }).map((_, idx) => {
        const level = idx + 1;
        const filled = value >= level;
        const barClass = cn(
          "block h-2 w-4 border transition-colors",
          filled ? "border-ink bg-ink" : "border-[#bdbab2] bg-transparent",
        );
        if (onSelect) {
          return (
            <button
              key={level}
              type="button"
              onClick={() => onSelect(value === level ? 0 : level)}
              title={`Set level ${level}`}
              aria-label={`Set proficiency ${level} of ${max}`}
              className="inline-flex min-h-7 min-w-6 cursor-pointer items-center justify-center focus-visible:outline-2"
            >
              <span className={barClass} aria-hidden="true" />
            </button>
          );
        }
        return <span key={level} className={barClass} aria-hidden="true" />;
      })}
    </div>
  );
}

/* Minimal Linear Progress Bar */
export function ProgressSeal({
  value,
  max,
  label,
  detail,
}: {
  value: number;
  max: number;
  label: string;
  detail?: string;
}) {
  const safeMax = Math.max(1, max);
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-secondary">{label}</span>
        <span className="tnum text-ink-secondary">
          {detail ?? `${value}/${max} (${pct.toFixed(0)}%)`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden bg-divider"
      >
        <div
          className="h-full bg-ink transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
