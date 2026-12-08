import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    id,
    required,
    className,
    wrapperClassName,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={cn("mb-3.5 flex flex-col gap-1.5", wrapperClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-bold text-ink"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
        }
        className={cn(
          "min-w-0 w-full rounded-[11px] border border-line bg-paper px-3.5 py-3 text-sm text-ink placeholder:text-muted/80 transition",
          "disabled:cursor-not-allowed disabled:bg-surface/40 disabled:text-muted",
          error && "border-danger",
          className,
        )}
        {...props}
      />
      {error ? (
        <span id={`${inputId}-error`} className="text-[11px] font-medium text-danger">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${inputId}-hint`} className="text-[11px] text-muted">
            {hint}
          </span>
        )
      )}
    </div>
  );
});
