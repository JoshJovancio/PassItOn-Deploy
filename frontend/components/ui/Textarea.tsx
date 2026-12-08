import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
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
    const textareaId = id ?? generatedId;

    return (
      <div className={cn("mb-3.5 flex flex-col gap-1.5", wrapperClassName)}>
        {label && (
          <label htmlFor={textareaId} className="text-xs font-bold text-ink">
            {label}
            {required && <span className="ml-0.5 text-danger">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${textareaId}-error`
              : hint
                ? `${textareaId}-hint`
                : undefined
          }
          className={cn(
            "min-h-[100px] min-w-0 w-full resize-y rounded-[11px] border border-line bg-paper px-3.5 py-3 text-sm text-ink placeholder:text-muted/80 transition",
            "disabled:cursor-not-allowed disabled:bg-surface/40 disabled:text-muted",
            error && "border-danger",
            className,
          )}
          {...props}
        />
        {error ? (
          <span
            id={`${textareaId}-error`}
            className="text-[11px] font-medium text-danger"
          >
            {error}
          </span>
        ) : (
          hint && (
            <span id={`${textareaId}-hint`} className="text-[11px] text-muted">
              {hint}
            </span>
          )
        )}
      </div>
    );
  },
);
