"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      const focusable = dialogRef.current?.querySelector<HTMLElement>(
        "input, select, textarea, button:not([data-modal-close])",
      );
      (focusable ?? dialogRef.current)?.focus();
    }, 10);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-backdrop p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          "relative max-h-[90vh] w-full max-w-[500px] overflow-y-auto rounded-[22px] border border-line bg-paper p-7 shadow-card",
          className,
        )}
      >
        <button
          type="button"
          data-modal-close
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-3.5 top-3.5 grid h-11 w-11 place-items-center rounded-full bg-surface text-ink transition hover:opacity-85"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {title && (
          <h2
            id={titleId}
            className="pr-8 font-serif text-[29px] leading-tight tracking-[-0.6px] text-ink"
          >
            {title}
          </h2>
        )}
        {description && (
          <p id={descId} className="mt-1.5 text-[13px] text-muted">
            {description}
          </p>
        )}

        <div className={cn((title || description) && "mt-5")}>{children}</div>

        {footer && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
