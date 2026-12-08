"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Flag,
  Lock,
  MapPin,
  Package,
  Send,
  XCircle,
} from "lucide-react";
import { ChatBubble } from "@/components/domain/ChatBubble";
import { TransactionStepper } from "@/components/domain/TransactionStepper";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Avatar,
  Button,
  EmptyState,
  Eyebrow,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusPill,
  Textarea,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { useTransactionRoom } from "@/hooks/useTransactionRoom";
import { transactionsApi } from "@/lib/api/transactions";
import { formatListingPrice, resolveImageUrl } from "@/lib/format";
import { ReportModal } from "@/modules/moderation/ReportModal";

const CLOSED_STATUSES = new Set(["COMPLETED", "CANCELLED", "DISPUTED"]);

export function TransactionRoomView({
  transactionId,
}: {
  transactionId: string;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const {
    data: txRes,
    isLoading: txLoading,
    error: txError,
    refetch: refetchTransaction,
  } = useAsyncData(
    `transaction:${transactionId}`,
    () => transactionsApi.getById(transactionId),
    { enabled: Boolean(user) },
  );

  const transaction = txRes?.transaction;

  const {
    messages,
    isLoading: messagesLoading,
    roomOpen,
    roomStatus,
    connectionState,
    sendMessage,
  } = useTransactionRoom({
    transactionId,
    currentUserId: user?.id,
    enabled: Boolean(
      user &&
        transaction &&
        transaction.status !== "REQUESTED" &&
        transaction.status !== "REJECTED",
    ),
  });

  const [draft, setDraft] = useState("");
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [meetingLocation, setMeetingLocation] = useState("");
  const [meetingScheduledAt, setMeetingScheduledAt] = useState("");
  const [lockMeeting, setLockMeeting] = useState(true);
  const [isSavingMeeting, setIsSavingMeeting] = useState(false);

  const [isConfirmingComplete, setIsConfirmingComplete] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelType, setCancelType] = useState<"CANCEL" | "DISPUTE">("CANCEL");
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);

  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const hasHydratedScrollRef = useRef(false);

  useEffect(() => {
    const container = messagesScrollRef.current;
    if (!container || messages.length === 0) return;

    // Scroll only the inner chat container so incoming replies never jump window scroll
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const latestMessage = messages[messages.length - 1];
    const sentByMe = latestMessage?.senderId === user?.id;

    if (!hasHydratedScrollRef.current || sentByMe || distanceFromBottom < 140) {
      container.scrollTop = container.scrollHeight;
      hasHydratedScrollRef.current = true;
    }
  }, [messages, user?.id]);

  const effectiveStatus = roomStatus ?? transaction?.status ?? "ACCEPTED";
  const isClosed =
    !roomOpen ||
    CLOSED_STATUSES.has(effectiveStatus) ||
    Boolean(transaction?.roomClosedAt);

  function openMeetingModal() {
    setMeetingLocation(transaction?.meetingLocation ?? "");
    if (transaction?.meetingScheduledAt) {
      const dt = new Date(transaction.meetingScheduledAt);
      if (!Number.isNaN(dt.getTime())) {
        const localIso = new Date(
          dt.getTime() - dt.getTimezoneOffset() * 60000,
        )
          .toISOString()
          .slice(0, 16);
        setMeetingScheduledAt(localIso);
      }
    } else {
      setMeetingScheduledAt("");
    }
    setLockMeeting(true);
    setMeetingModalOpen(true);
  }

  function handleSendChat(event: FormEvent) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isClosed) return;
    const ok = sendMessage(trimmed);
    if (ok) {
      setDraft("");
    } else {
      showToast(
        "Waiting for live room connection. Try sending again in a moment.",
        "error",
      );
    }
  }

  async function handleSaveMeeting(event: FormEvent) {
    event.preventDefault();
    if (!meetingLocation.trim() || !meetingScheduledAt) {
      showToast("Enter both meeting location and date/time.", "error");
      return;
    }

    setIsSavingMeeting(true);
    try {
      await transactionsApi.updateMeeting(transactionId, {
        meetingLocation: meetingLocation.trim(),
        meetingScheduledAt: new Date(meetingScheduledAt).toISOString(),
        lock: lockMeeting,
      });
      invalidateCache("transactions");
      invalidateCache("dashboard");
      await refetchTransaction();
      setMeetingModalOpen(false);
      showToast(
        lockMeeting
          ? "Meeting schedule locked. Status updated to In Meeting."
          : "Meeting proposal updated.",
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update meeting",
        "error",
      );
    } finally {
      setIsSavingMeeting(false);
    }
  }

  async function handleConfirmComplete() {
    setIsConfirmingComplete(true);
    try {
      const res = await transactionsApi.confirmComplete(transactionId);
      invalidateCache("transactions");
      invalidateCache("dashboard");
      await refetchTransaction();
      showToast(
        res.transaction.status === "COMPLETED"
          ? "Handoff completed by both neighbours."
          : "Confirmed. Waiting for the other neighbour (or 48h auto-complete).",
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Unable to confirm completion yet",
        "error",
      );
    } finally {
      setIsConfirmingComplete(false);
    }
  }

  async function handleCancelOrDispute(event: FormEvent) {
    event.preventDefault();
    if (cancelReason.trim().length < 3) {
      showToast("Please provide a brief reason (at least 3 characters).", "error");
      return;
    }

    setIsCancelling(true);
    try {
      await transactionsApi.cancelOrDispute(transactionId, {
        type: cancelType,
        reason: cancelReason.trim(),
      });
      invalidateCache("transactions");
      invalidateCache("dashboard");
      await refetchTransaction();
      setCancelModalOpen(false);
      showToast(
        cancelType === "DISPUTE"
          ? "Transaction marked as disputed."
          : "Transaction cancelled.",
        "info",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update transaction",
        "error",
      );
    } finally {
      setIsCancelling(false);
    }
  }

  if (txLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-5 lg:px-8">
        <Skeleton className="h-[520px] w-full rounded-3xl" />
      </div>
    );
  }

  if (txError || !transaction) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-5 lg:px-8">
        <EmptyState
          title="Transaction Room unavailable"
          description={
            txError ??
            "Only accepted transaction participants can open this room."
          }
          action={
            <Link href="/dashboard/transactions">
              <Button variant="primary">Back to transactions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const isOwner = user?.id === transaction.ownerId;
  const counterparty = isOwner ? transaction.requester : transaction.owner;
  const listing = transaction.listing;
  const coverUrl = resolveImageUrl(listing?.images?.[0]?.imageUrl);
  const priceMeta = listing ? formatListingPrice(listing) : { primary: "" };

  const currentUserConfirmed = isOwner
    ? Boolean(transaction.ownerConfirmedAt)
    : Boolean(transaction.requesterConfirmedAt);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-14 sm:px-5 lg:px-8">
      <Link
        href="/dashboard/transactions"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-bold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to transactions
      </Link>

      <div className="mt-2 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Private handoff coordination</Eyebrow>
          <h1 className="mt-2 font-serif text-[clamp(28px,4vw,40px)] leading-tight text-ink">
            Transaction room
          </h1>
          <p className="mt-1 text-sm text-muted">
            Coordinate a public meetup spot, ask questions, and confirm your
            handoff.
          </p>
        </div>
        <StatusPill status={effectiveStatus} />
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Chat Panel: fills full column height so messages stretch cleanly to the compose bar */}
        <section className="flex min-h-[540px] max-h-[82dvh] flex-col overflow-hidden rounded-[18px] border border-line bg-paper lg:max-h-none">
          <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <Avatar name={counterparty?.fullName} size="md" />
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-[13px] text-ink">
                {counterparty?.fullName ?? "Neighbour"}
              </strong>
              <small className="text-[11px] text-muted">
                PassItOn neighbour · Private room for participants only
              </small>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-ink">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isClosed
                    ? "bg-muted"
                    : connectionState === "connected"
                      ? "bg-primary"
                      : "bg-accent-yellow"
                }`}
              />
              {isClosed
                ? "Read-only"
                : connectionState === "connected"
                  ? "Live"
                  : connectionState === "reconnecting"
                    ? "Reconnecting..."
                    : "Connecting..."}
            </span>
          </div>

          {/* Scrollable Messages Area */}
          <div
            ref={messagesScrollRef}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-surface p-4 sm:p-5"
          >
            <div className="text-center text-[11px] font-semibold text-ink/75">
              Private handoff chat between participants
            </div>

            {messagesLoading ? (
              <div className="space-y-2 py-4">
                <Skeleton className="h-12 w-2/3 rounded-2xl bg-paper/70" />
                <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl bg-paper/70" />
              </div>
            ) : messages.length === 0 ? (
              <p className="my-auto text-center text-xs text-ink/80">
                No messages yet. Say hello to{" "}
                {counterparty?.fullName ?? "your neighbour"} to propose a public
                meeting spot.
              </p>
            ) : (
              messages.map((msg) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  isMine={msg.senderId === user?.id}
                />
              ))
            )}
          </div>

          {/* Compose Bar */}
          {isClosed ? (
            <div className="flex shrink-0 items-center justify-center gap-2 border-t border-line bg-paper px-4 py-3.5 text-xs font-semibold text-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              This Transaction Room is permanently closed and read-only.
            </div>
          ) : (
            <form
              onSubmit={handleSendChat}
              className="flex shrink-0 items-center gap-2 border-t border-line bg-paper p-3"
            >
              <label htmlFor="room-chat-input" className="sr-only">
                Write a message
              </label>
              <input
                id="room-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                placeholder="Write a message..."
                className="min-h-[44px] min-w-0 flex-1 rounded-full border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-white transition hover:opacity-95 active:scale-95 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </section>

        {/* Transaction Aside */}
        <aside className="self-start rounded-[18px] border border-line bg-paper p-5">
          <div className="mb-3 aspect-[1.35] w-full overflow-hidden rounded-xl bg-surface">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverUrl}
                alt={listing?.title ?? "Listing"}
                width={320}
                height={237}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-primary/60">
                <Package className="h-8 w-8" aria-hidden="true" />
              </div>
            )}
          </div>

          <Eyebrow>Item details</Eyebrow>
          <h2 className="mt-1.5 font-sans text-base font-bold text-ink">
            {listing ? (
              <Link
                href={`/listings/${listing.id}`}
                className="hover:text-primary"
              >
                {listing.title}
              </Link>
            ) : (
              "Listing item"
            )}
          </h2>
          {priceMeta.primary && (
            <div className="mb-3 text-sm font-bold text-primary">
              {priceMeta.primary}
              {priceMeta.suffix ? ` ${priceMeta.suffix}` : ""}
            </div>
          )}

          {/* Meeting Info Box */}
          <div className="mb-4 rounded-xl border border-line bg-surface/65 p-3 text-xs text-ink">
            <strong className="flex items-center gap-1.5 text-primary">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Handoff plan
            </strong>
            {transaction.meetingLocation ? (
              <div className="mt-1 space-y-0.5">
                <p className="font-semibold">{transaction.meetingLocation}</p>
                {transaction.meetingScheduledAt && (
                  <p className="text-[11px] text-ink/80">
                    {new Date(transaction.meetingScheduledAt).toLocaleString()}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-ink/80">
                No meeting spot locked yet. Propose a safe public spot below.
              </p>
            )}
          </div>

          <TransactionStepper status={effectiveStatus} />

          {effectiveStatus === "COMPLETION_PENDING" &&
            transaction.autoCompleteAt && (
              <p className="mt-3 rounded-xl border border-status-pending-line bg-status-pending-bg px-3 py-2 text-[11px] text-status-pending-ink">
                One party has confirmed handoff. Auto-completes at{" "}
                {new Date(transaction.autoCompleteAt).toLocaleString()} unless
                disputed.
              </p>
            )}

          {/* Room Action Buttons */}
          <div className="mt-5 grid gap-2.5">
            {!isClosed && (
              <Button variant="secondary" size="sm" onClick={openMeetingModal}>
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                {transaction.meetingLocation
                  ? "Update / lock meeting"
                  : "Set meeting place & time"}
              </Button>
            )}

            {!isClosed &&
              (effectiveStatus === "IN_MEETING" ||
                effectiveStatus === "COMPLETION_PENDING") && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={currentUserConfirmed}
                  isLoading={isConfirmingComplete}
                  onClick={handleConfirmComplete}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {currentUserConfirmed
                    ? "You confirmed handoff"
                    : "Confirm handoff complete"}
                </Button>
              )}

            {!isClosed && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCancelType("CANCEL");
                  setCancelReason("");
                  setCancelModalOpen(true);
                }}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel or dispute
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setReportModalOpen(true)}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Report a concern
            </Button>
          </div>
        </aside>
      </div>

      {/* Meeting Proposal & Lock Modal */}
      <Modal
        open={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        title="Arrange handoff meeting"
        description="Choose a well-lit public location and date/time. Locking moves the transaction to In Meeting."
      >
        <form onSubmit={handleSaveMeeting}>
          <Input
            label="Public meeting location"
            required
            placeholder="e.g. Campus central library lobby"
            value={meetingLocation}
            onChange={(e) => setMeetingLocation(e.target.value)}
          />

          <Input
            label="Scheduled date & time"
            type="datetime-local"
            required
            value={meetingScheduledAt}
            onChange={(e) => setMeetingScheduledAt(e.target.value)}
          />

          <label className="mt-2 flex min-h-[44px] items-center gap-2.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={lockMeeting}
              onChange={(e) => setLockMeeting(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span className="font-semibold">
              Lock schedule &amp; move transaction to In Meeting
            </span>
          </label>

          <div className="mt-5 flex justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setMeetingModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSavingMeeting}>
              Save meeting plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel / Dispute Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel or raise a dispute"
        description="Cancelling releases the item back to Active. Raising a dispute flags the handoff."
      >
        <form onSubmit={handleCancelOrDispute}>
          <Select
            label="Action"
            value={cancelType}
            onChange={(e) =>
              setCancelType(e.target.value as "CANCEL" | "DISPUTE")
            }
            options={[
              { value: "CANCEL", label: "Cancel transaction" },
              { value: "DISPUTE", label: "Raise a handoff dispute" },
            ]}
          />

          <Textarea
            label="Reason"
            required
            placeholder="Briefly explain what happened..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />

          <div className="mt-5 flex justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setCancelModalOpen(false)}
            >
              Keep open
            </Button>
            <Button type="submit" variant="danger" isLoading={isCancelling}>
              Confirm {cancelType === "DISPUTE" ? "dispute" : "cancellation"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        reportedUserId={counterparty?.id}
        reportedListingId={listing?.id}
        targetLabel={counterparty?.fullName ?? "this transaction"}
      />
    </div>
  );
}
