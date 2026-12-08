import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/format";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizeClasses: Record<AvatarSize, string> = {
  sm: "h-8 w-8 text-xs rounded-full",
  md: "h-11 w-11 text-sm rounded-full",
  lg: "h-14 w-14 text-lg rounded-2xl",
  xl: "h-[70px] w-[70px] text-2xl rounded-[25px]",
};

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name?: string | null;
  size?: AvatarSize;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center border border-line bg-surface font-bold text-ink",
        sizeClasses[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
