"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Plus } from "lucide-react";
import { RequestRow } from "@/components/domain/RequestRow";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  EmptyState,
  Panel,
  Skeleton,
  StatCard,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { transactionsApi } from "@/lib/api/transactions";
import { usersApi } from "@/lib/api/users";
import type { Transaction } from "@/types/api";

export function DashboardOverviewView() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const { data: summaryRes, isLoading: summaryLoading } = useAsyncData(
    `dashboard:summary:${user?.id ?? "guest"}`,
    () => usersApi.getDashboardSummary(),
    { enabled: Boolean(user) },
  );

  const { data: incomingRes, isLoading: incomingLoading } = useAsyncData(
    `dashboard:incoming:${user?.id ?? "guest"}`,
    () => transactionsApi.listIncoming({ status: "REQUESTED", limit: 5 }),
    { enabled: Boolean(user?.isVerified) },
  );

  const { data: outgoingRes, isLoading: outgoingLoading } = useAsyncData(
    `dashboard:outgoing:${user?.id ?? "guest"}`,
    () => transactionsApi.listOutgoing({ limit: 5 }),
    { enabled: Boolean(user?.isVerified) },
  );

  async function handleQuickAccept(tx: Transaction) {
    try {
      await transactionsApi.decide(tx.id, { decision: "ACCEPT" });
      invalidateCache("dashboard");
      invalidateCache("transactions");
      showToast("Request accepted! Transaction Room is now open.", "success");
      router.push(`/transactions/${tx.id}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to accept request",
        "error",
      );
    }
  }

  async function handleQuickReject(tx: Transaction) {
    try {
      await transactionsApi.decide(tx.id, { decision: "REJECT" });
      invalidateCache("dashboard");
      invalidateCache("transactions");
      showToast("Request declined.", "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to decline request",
        "error",
      );
    }
  }

  const summary = summaryRes?.summary;
  const incomingList = incomingRes?.transactions ?? [];
  const outgoingList = outgoingRes?.transactions ?? [];

  return (
    <div>
      {/* Stats Row */}
      {summaryLoading ? (
        <div className="mb-6 grid gap-3.5 sm:grid-cols-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : (
        <div className="mb-6 grid gap-3.5 sm:grid-cols-3">
          <StatCard
            label="Active listings"
            value={summary?.activeListingsCount ?? 0}
            hint={
              summary?.reservedListingsCount
                ? `${summary.reservedListingsCount} currently reserved`
                : undefined
            }
          />
          <StatCard
            label="Waiting for you"
            value={summary?.pendingIncomingRequestsCount ?? 0}
            hint="Incoming requests needing a decision"
          />
          <StatCard
            label="Active handoffs"
            value={summary?.activeTransactionsCount ?? 0}
            hint={`${summary?.pendingOutgoingRequestsCount ?? 0} outgoing pending`}
          />
        </div>
      )}

      {/* Pending Incoming Requests */}
      <Panel
        title="Requests that need a little love"
        action={
          <Link
            href="/dashboard/transactions"
            className="text-xs font-bold text-primary hover:underline"
          >
            See all ↗
          </Link>
        }
      >
        {incomingLoading ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : incomingList.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-5 w-5" />}
            title="No pending incoming requests"
            description="When a neighbour requests one of your listings, it will appear right here."
            action={
              <Link href="/post">
                <Button variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  List an item
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col">
            {incomingList.map((tx) => (
              <RequestRow
                key={tx.id}
                transaction={tx}
                perspective="incoming"
                onAccept={handleQuickAccept}
                onReject={handleQuickReject}
              />
            ))}
          </div>
        )}
      </Panel>

      {/* Outgoing Requests */}
      <Panel
        title="Your recent outgoing requests"
        action={
          <Link
            href="/dashboard/transactions"
            className="text-xs font-bold text-primary hover:underline"
          >
            View all ↗
          </Link>
        }
      >
        {outgoingLoading ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : outgoingList.length === 0 ? (
          <EmptyState
            title="No outgoing requests yet"
            description="Explore items nearby and send a friendly request to start a local handoff."
            action={
              <Link href="/browse">
                <Button variant="outline" size="sm">
                  Explore nearby
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col">
            {outgoingList.map((tx) => (
              <RequestRow key={tx.id} transaction={tx} perspective="outgoing" />
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
