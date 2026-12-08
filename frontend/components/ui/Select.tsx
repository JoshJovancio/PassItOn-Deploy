import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options?: SelectOption[];
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      label,
      hint,
      error,
      options,
      children,
      id,
      required,
      className,
      wrapperClassName,
      ...props
    },
    ref,
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;

    return (
      <div className={cn("mb-3.5 flex flex-col gap-1.5", wrapperClassName)}>
        {label && (
          <label htmlFor={selectId} className="text-xs font-bold text-ink">
            {label}
            {required && <span className="ml-0.5 text-danger">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined
          }
          className={cn(
            "min-w-0 w-full rounded-[11px] border border-line bg-paper px-3.5 py-3 text-sm text-ink transition",
            "disabled:cursor-not-allowed disabled:bg-surface/40 disabled:text-muted",
            error && "border-danger",
            className,
          )}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {error ? (
          <span
            id={`${selectId}-error`}
            className="text-[11px] font-medium text-danger"
          >
            {error}
          </span>
        ) : (
          hint && (
            <span id={`${selectId}-hint`} className="text-[11px] text-muted">
              {hint}
            </span>
          )
        )}
      </div>
    );
  },
);
