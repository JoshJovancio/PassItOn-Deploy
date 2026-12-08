"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { RequestRow } from "@/components/domain/RequestRow";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  EmptyState,
  Modal,
  Panel,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { transactionsApi } from "@/lib/api/transactions";
import { cn } from "@/lib/cn";
import { formatRelativeTime, formatTransactionStatus } from "@/lib/format";
import type { Transaction, TransactionStatus } from "@/types/api";

type TabKey = "incoming" | "outgoing" | "history";

export function TransactionsDashboardView() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<TabKey>("incoming");
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | "">("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<Transaction | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  const queryKey = `transactions:${activeTab}:${statusFilter}:${user?.id ?? "guest"}`;
  const { data, isLoading, error } = useAsyncData(
    queryKey,
    () => {
      const params = statusFilter
        ? { status: statusFilter, limit: 30 }
        : { limit: 30 };
      if (activeTab === "incoming") return transactionsApi.listIncoming(params);
      if (activeTab === "outgoing") return transactionsApi.listOutgoing(params);
      return transactionsApi.listHistory(params);
    },
    { enabled: Boolean(user?.isVerified) },
  );

  const transactions = data?.transactions ?? [];

  async function handleAccept(tx: Transaction) {
    setBusyId(tx.id);
    try {
      await transactionsApi.decide(tx.id, { decision: "ACCEPT" });
      invalidateCache("transactions");
      invalidateCache("dashboard");
      showToast(
        "Request accepted! Opening your private Transaction Room.",
        "success",
      );
      router.push(`/transactions/${tx.id}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to accept request",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmReject(event: FormEvent) {
    event.preventDefault();
    if (!rejectTarget) return;
    setIsRejecting(true);
    try {
      await transactionsApi.decide(rejectTarget.id, {
        decision: "REJECT",
        rejectionReason: rejectionReason.trim() || undefined,
      });
      invalidateCache("transactions");
      invalidateCache("dashboard");
      showToast("Request declined.", "info");
      setRejectTarget(null);
      setRejectionReason("");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to decline request",
        "error",
      );
    } finally {
      setIsRejecting(false);
    }
  }

  return (
    <div>
      {/* Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="flex flex-wrap gap-1.5 rounded-xl bg-surface p-1.5"
        >
          {(
            [
              ["incoming", "Incoming requests"],
              ["outgoing", "Outgoing requests"],
              ["history", "History & audit"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => {
                setActiveTab(key);
                setStatusFilter("");
              }}
              className={cn(
                "rounded-lg px-3.5 py-2 text-xs transition",
                activeTab === key
                  ? "bg-paper font-bold text-primary shadow-xs"
                  : "font-medium text-ink hover:text-primary",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab !== "history" && (
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TransactionStatus | "")
            }
            className="rounded-xl border border-line bg-paper px-3 py-2 text-xs font-medium text-ink"
          >
            <option value="">All statuses</option>
            <option value="REQUESTED">Requested</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="IN_MEETING">In meeting</option>
            <option value="COMPLETION_PENDING">Confirming handoff</option>
          </select>
        )}
      </div>

      <Panel
        title={
          activeTab === "incoming"
            ? "Incoming requests on your items"
            : activeTab === "outgoing"
              ? "Requests you've sent to neighbours"
              : "Completed, cancelled & disputed history"
        }
      >
        {error && (
          <div className="mb-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="h-5 w-5" />}
            title="Nothing here just yet"
            description="When requests and handoffs start moving, you will see them here."
            action={
              <Link href="/browse">
                <Button variant="outline" size="sm">
                  Explore items
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col">
            {transactions.map((tx) => (
              <div key={tx.id}>
                <RequestRow
                  transaction={tx}
                  perspective={activeTab}
                  isBusy={busyId === tx.id}
                  onAccept={
                    activeTab === "incoming" ? handleAccept : undefined
                  }
                  onReject={
                    activeTab === "incoming"
                      ? (target) => {
                          setRejectTarget(target);
                          setRejectionReason("");
                        }
                      : undefined
                  }
                />

                {activeTab === "history" &&
                  tx.auditLogs &&
                  tx.auditLogs.length > 0 && (
                    <div className="mb-3 ml-0 rounded-xl border border-line bg-surface/35 px-3.5 py-2.5 text-[11px] text-muted sm:ml-[68px]">
                      <strong className="mb-1 block text-ink">
                        Audit trail:
                      </strong>
                      <ul className="space-y-1">
                        {tx.auditLogs.map((log) => (
                          <li key={log.id}>
                            <span className="font-semibold text-ink">
                              {formatTransactionStatus(log.newStatus)}
                            </span>
                            {log.note ? ` — ${log.note}` : ""} ·{" "}
                            {formatRelativeTime(log.createdAt)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Decline this request?"
        description="You can optionally share a polite note so the requester knows why."
      >
        <form onSubmit={handleConfirmReject}>
          <Textarea
            label="Reason (optional)"
            placeholder="e.g. Sorry, another neighbour is picking it up earlier today."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
          <div className="mt-5 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={isRejecting}>
              Decline request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
