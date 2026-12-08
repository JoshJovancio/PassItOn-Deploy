import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "mb-5 rounded-[17px] border border-line bg-paper p-[21px]",
        className,
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h3 className="text-[17px] font-semibold leading-snug text-ink">
              {title}
            </h3>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: number | string;
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-paper p-[18px]",
        className,
      )}
    >
      <span className="text-[11px] font-medium text-muted">{label}</span>
      <strong className="mt-1 block font-serif text-[27px] font-normal leading-tight text-ink">
        {value}
      </strong>
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </div>
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-ink before:h-0.5 before:w-4 before:bg-line before:content-['']",
        className,
      )}
    >
      {children}
    </div>
  );
}
