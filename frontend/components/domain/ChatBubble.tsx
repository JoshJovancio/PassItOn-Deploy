import { Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import type { TransactionMessage } from "@/types/api";

export interface ChatBubbleProps {
  message: TransactionMessage;
  isMine: boolean;
}

export function ChatBubble({ message, isMine }: ChatBubbleProps) {
  const timeLabel = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={cn(
        "max-w-[78%] rounded-[15px] border px-3.5 py-2.5 text-xs leading-relaxed",
        isMine
          ? "self-end rounded-br-[4px] border-primary bg-primary text-white"
          : "self-start border-line bg-paper text-ink",
      )}
    >
      {!isMine && message.sender?.fullName && (
        <span className="mb-0.5 block text-[10px] font-bold text-primary">
          {message.sender.fullName}
        </span>
      )}

      <p className="whitespace-pre-wrap break-words">{message.content}</p>

      <small
        className={cn(
          "mt-1 flex items-center justify-end gap-1 text-[9px] opacity-80",
          isMine ? "text-white" : "text-muted",
        )}
      >
        <span>{timeLabel}</span>
        {isMine &&
          (message.deliveryStatus === "READ" ||
          message.deliveryStatus === "DELIVERED" ? (
            <CheckCheck className="h-3 w-3" />
          ) : (
            <Check className="h-3 w-3" />
          ))}
      </small>
    </div>
  );
}
