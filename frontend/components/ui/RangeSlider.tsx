import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface RangeSliderProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  label: string;
  valueLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  hint?: string;
  onChange: (value: number) => void;
}

export function RangeSlider({
  label,
  valueLabel,
  value,
  min,
  max,
  step = 1,
  hint,
  onChange,
  id,
  className,
  ...props
}: RangeSliderProps) {
  const generatedId = useId();
  const sliderId = id ?? generatedId;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between text-xs text-ink">
        <label htmlFor={sliderId} className="font-bold">
          {label}
        </label>
        <span className="font-semibold text-primary">
          {valueLabel ?? value}
        </span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-primary"
        {...props}
      />
      {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </div>
  );
}
