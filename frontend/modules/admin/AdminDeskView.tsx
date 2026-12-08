"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Flag,
  FolderTree,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  EmptyState,
  Eyebrow,
  Input,
  Modal,
  Panel,
  Select,
  Skeleton,
  StatCard,
  StatusPill,
  Textarea,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { useCategories } from "@/hooks/useCategories";
import { adminApi } from "@/lib/api/admin";
import { categoriesApi } from "@/lib/api/categories";
import { moderationApi } from "@/lib/api/moderation";
import { cn } from "@/lib/cn";
import {
  formatRelativeTime,
  formatReportCategory,
} from "@/lib/format";
import type {
  IncidentReport,
  ModerationAction,
  ReportStatus,
  Role,
  UserStatus,
} from "@/types/api";

type AdminTab = "moderation" | "metrics" | "users" | "categories";

export function AdminDeskView() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<AdminTab>("moderation");

  // Moderation state
  const [reportStatusFilter, setReportStatusFilter] =
    useState<ReportStatus | "">("PENDING");
  const [selectedReport, setSelectedReport] = useState<IncidentReport | null>(
    null,
  );
  const [resolveAction, setResolveAction] =
    useState<ModerationAction>("DISMISS");
  const [resolutionNote, setResolutionNote] = useState("");
  const [isResolving, setIsResolving] = useState(false);

  // Admin Users state
  const [userSearch, setUserSearch] = useState("");
  const [appliedUserSearch, setAppliedUserSearch] = useState("");

  // Admin Categories state
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const {
    data: reportsRes,
    isLoading: reportsLoading,
    refetch: refetchReports,
  } = useAsyncData(
    `moderation:reports:${reportStatusFilter}`,
    () =>
      moderationApi.listReports({
        status: reportStatusFilter || undefined,
        limit: 40,
      }),
    { enabled: Boolean(user) },
  );

  const {
    data: metricsRes,
    isLoading: metricsLoading,
  } = useAsyncData(
    "admin:metrics",
    () => adminApi.getSystemMetrics({ errorLimit: 20, auditLimit: 20 }),
    { enabled: isAdmin },
  );

  const {
    data: usersRes,
    isLoading: usersLoading,
    refetch: refetchUsers,
  } = useAsyncData(
    `admin:users:${appliedUserSearch}`,
    () =>
      adminApi.listUsers({
        q: appliedUserSearch || undefined,
        limit: 40,
      }),
    { enabled: isAdmin && activeTab === "users" },
  );

  const {
    categories,
    isLoading: categoriesLoading,
    refetch: refetchCategories,
  } = useCategories(isAdmin);

  async function handleResolveReport(event: FormEvent) {
    event.preventDefault();
    if (!selectedReport) return;
    if (resolutionNote.trim().length < 3) {
      showToast("Enter a resolution note (at least 3 characters).", "error");
      return;
    }

    setIsResolving(true);
    try {
      await moderationApi.resolveReport(selectedReport.id, {
        action: resolveAction,
        resolutionNote: resolutionNote.trim(),
      });
      invalidateCache("moderation");
      invalidateCache("admin:metrics");
      await refetchReports();
      setSelectedReport(null);
      setResolutionNote("");
      showToast(`Report resolved with ${resolveAction}.`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to resolve report",
        "error",
      );
    } finally {
      setIsResolving(false);
    }
  }

  async function handleRoleChange(targetUserId: string, nextRole: Role) {
    try {
      await adminApi.updateUserRole(targetUserId, nextRole);
      invalidateCache("admin");
      await refetchUsers();
      showToast(`Updated role to ${nextRole}.`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update user role",
        "error",
      );
    }
  }

  async function handleStatusChange(
    targetUserId: string,
    nextStatus: UserStatus,
  ) {
    try {
      await adminApi.updateUserStatus(targetUserId, nextStatus);
      invalidateCache("admin");
      await refetchUsers();
      showToast(`Updated account status to ${nextStatus}.`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update account status",
        "error",
      );
    }
  }

  async function handleCreateCategory(event: FormEvent) {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsCreatingCategory(true);
    try {
      await categoriesApi.create({
        name: newCategoryName.trim(),
        slug: newCategorySlug.trim() || undefined,
      });
      invalidateCache("categories");
      await refetchCategories();
      setNewCategoryName("");
      setNewCategorySlug("");
      showToast("Category added!", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to create category",
        "error",
      );
    } finally {
      setIsCreatingCategory(false);
    }
  }

  async function handleToggleCategory(id: string, nextActive: boolean) {
    try {
      await categoriesApi.update(id, { isActive: nextActive });
      invalidateCache("categories");
      await refetchCategories();
      showToast(
        nextActive ? "Category re-activated." : "Category retired.",
        "info",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update category",
        "error",
      );
    }
  }

  const metrics = metricsRes?.metrics;
  const reports = reportsRes?.reports ?? [];
  const managedUsers = usersRes?.users ?? [];

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 lg:px-8">
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Community care &amp; operations</Eyebrow>
          <h1 className="mt-2.5 font-serif text-[clamp(32px,4vw,43px)] leading-tight text-ink">
            {isAdmin ? "Admin & Moderation Desk" : "Moderation Desk"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Keep the neighbourhood marketplace trustworthy, kind, and running
            smoothly.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-primary">
          <ShieldCheck className="h-4 w-4" />
          {user?.role}
        </span>
      </div>

      {/* Admin Summary Cards */}
      {isAdmin && (
        <div className="mb-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {metricsLoading ? (
            <>
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </>
          ) : (
            <>
              <StatCard
                label="Active listings"
                value={metrics?.listings.active ?? 0}
                hint={`${metrics?.listings.total ?? 0} total listings`}
              />
              <StatCard
                label="Pending reports"
                value={metrics?.reports.pending ?? 0}
                hint={`${metrics?.reports.resolved ?? 0} resolved`}
              />
              <StatCard
                label="Active handoffs"
                value={metrics?.transactions.active ?? 0}
                hint={`${metrics?.transactions.completed ?? 0} completed`}
              />
              <StatCard
                label="Members"
                value={metrics?.users.total ?? 0}
                hint={`${metrics?.errors.countLast24h ?? 0} 5xx errors (24h)`}
              />
            </>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        className="mb-5 flex flex-wrap gap-1.5 rounded-xl bg-surface p-1.5 w-max max-w-full"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "moderation"}
          onClick={() => setActiveTab("moderation")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition",
            activeTab === "moderation"
              ? "bg-paper font-bold text-primary shadow-xs"
              : "font-medium text-ink hover:text-primary",
          )}
        >
          <Flag className="h-3.5 w-3.5" />
          Moderation queue
        </button>

        {isAdmin && (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "metrics"}
              onClick={() => setActiveTab("metrics")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition",
                activeTab === "metrics"
                  ? "bg-paper font-bold text-primary shadow-xs"
                  : "font-medium text-ink hover:text-primary",
              )}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              5xx logs &amp; audit
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "users"}
              onClick={() => setActiveTab("users")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition",
                activeTab === "users"
                  ? "bg-paper font-bold text-primary shadow-xs"
                  : "font-medium text-ink hover:text-primary",
              )}
            >
              <Users className="h-3.5 w-3.5" />
              Users &amp; roles
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "categories"}
              onClick={() => setActiveTab("categories")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition",
                activeTab === "categories"
                  ? "bg-paper font-bold text-primary shadow-xs"
                  : "font-medium text-ink hover:text-primary",
              )}
            >
              <FolderTree className="h-3.5 w-3.5" />
              Category taxonomy
            </button>
          </>
        )}
      </div>

      {/* TAB 1: Moderation Desk */}
      {activeTab === "moderation" && (
        <Panel
          title="Incident reports"
          action={
            <select
              aria-label="Filter report status"
              value={reportStatusFilter}
              onChange={(e) =>
                setReportStatusFilter(e.target.value as ReportStatus | "")
              }
              className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="UNDER_REVIEW">Under review</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          }
        >
          {reportsLoading ? (
            <Skeleton className="h-36 w-full rounded-2xl" />
          ) : reports.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-5 w-5" />}
              title="No reports matching this filter"
              description="Everything in the neighbourhood queue is clear right now."
            />
          ) : (
            <div className="divide-y divide-line">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-status-danger-bg text-danger">
                      <Flag className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-[13px] text-ink">
                          {formatReportCategory(rep.category)}
                        </strong>
                        <StatusPill status={rep.status} />
                      </div>
                      <p className="mt-1 text-xs text-ink/90">
                        {rep.explanation}
                      </p>
                      <small className="mt-1 block text-[11px] text-muted">
                        Reported by {rep.reporter?.fullName ?? "Member"} ·{" "}
                        {formatRelativeTime(rep.createdAt)}
                        {rep.reportedListing && (
                          <>
                            {" · Listing: "}
                            <Link
                              href={`/listings/${rep.reportedListing.id}`}
                              className="font-semibold text-primary hover:underline"
                            >
                              {rep.reportedListing.title}
                            </Link>
                          </>
                        )}
                        {rep.reportedUser && (
                          <> · User: {rep.reportedUser.fullName}</>
                        )}
                      </small>
                    </div>
                  </div>

                  {(rep.status === "PENDING" ||
                    rep.status === "UNDER_REVIEW") && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedReport(rep);
                        setResolveAction("DISMISS");
                        setResolutionNote("");
                      }}
                    >
                      Review &amp; resolve
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* TAB 2: Admin 5xx Logs & Audit */}
      {isAdmin && activeTab === "metrics" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Recent 5xx system errors">
            {!metrics?.errors.recent.length ? (
              <EmptyState
                title="Zero 5xx errors recorded"
                description="No unhandled server exceptions logged recently."
              />
            ) : (
              <div className="divide-y divide-line">
                {metrics.errors.recent.map((errItem) => (
                  <div key={errItem.id} className="py-3 text-xs first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-danger">
                        {errItem.statusCode} {errItem.method} {errItem.path}
                      </span>
                      <span className="text-[11px] text-muted">
                        {formatRelativeTime(errItem.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-ink">{errItem.message}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Recent admin & moderation audit trail">
            {!metrics?.recentAuditLogs.length ? (
              <EmptyState
                title="No audit events yet"
                description="Role, status, taxonomy, and moderation actions are logged here."
              />
            ) : (
              <div className="divide-y divide-line">
                {metrics.recentAuditLogs.map((log) => (
                  <div key={log.id} className="py-3 text-xs first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-ink">{log.action}</strong>
                      <span className="text-[11px] text-muted">
                        {formatRelativeTime(log.createdAt)}
                      </span>
                    </div>
                    <small className="text-[11px] text-muted">
                      By {log.admin?.fullName ?? "Admin"} · Target:{" "}
                      {log.targetType}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* TAB 3: Admin User Roles & Status */}
      {isAdmin && activeTab === "users" && (
        <Panel title="Member, Operator & Admin accounts">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedUserSearch(userSearch.trim());
            }}
            className="mb-4 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-muted" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full rounded-xl border border-line bg-paper py-2 pr-3 pl-9 text-xs text-ink"
              />
            </div>
            <Button type="submit" size="sm">
              Search
            </Button>
          </form>

          {usersLoading ? (
            <Skeleton className="h-40 w-full rounded-2xl" />
          ) : (
            <div className="divide-y divide-line">
              {managedUsers.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[13px] text-ink">
                        {member.fullName}
                      </strong>
                      <StatusPill status={member.status} />
                      {!member.isVerified && (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                          Unverified
                        </span>
                      )}
                    </div>
                    <small className="block text-[11px] text-muted">
                      {member.email} · {member.phoneNumber}
                    </small>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${member.fullName}`}
                      value={member.role}
                      disabled={member.id === user?.id}
                      onChange={(e) =>
                        handleRoleChange(member.id, e.target.value as Role)
                      }
                      className="rounded-xl border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink disabled:opacity-50"
                    >
                      <option value="MEMBER">MEMBER</option>
                      <option value="OPERATOR">OPERATOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>

                    <select
                      aria-label={`Status for ${member.fullName}`}
                      value={member.status}
                      disabled={member.id === user?.id}
                      onChange={(e) =>
                        handleStatusChange(
                          member.id,
                          e.target.value as UserStatus,
                        )
                      }
                      className="rounded-xl border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold text-ink disabled:opacity-50"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="FLAGGED">FLAGGED</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* TAB 4: Category Taxonomy */}
      {isAdmin && activeTab === "categories" && (
        <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Panel title="Add category">
            <form onSubmit={handleCreateCategory}>
              <Input
                label="Category name"
                required
                placeholder="e.g. Musical Instruments"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
              />
              <Input
                label="Slug (optional)"
                placeholder="e.g. musical-instruments"
                value={newCategorySlug}
                onChange={(e) => setNewCategorySlug(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                isLoading={isCreatingCategory}
                className="w-full"
              >
                <Plus className="h-3.5 w-3.5" />
                Create category
              </Button>
            </form>
          </Panel>

          <Panel title="Existing marketplace categories">
            {categoriesLoading ? (
              <Skeleton className="h-36 w-full rounded-2xl" />
            ) : (
              <div className="divide-y divide-line">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0"
                  >
                    <div>
                      <strong className="text-[13px] text-ink">
                        {cat.name}
                      </strong>
                      <small className="ml-2 font-mono text-[11px] text-muted">
                        /{cat.slug}
                      </small>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill
                        status={cat.isActive ? "ACTIVE" : "ARCHIVED"}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleToggleCategory(cat.id, !cat.isActive)
                        }
                      >
                        {cat.isActive ? "Retire" : "Activate"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* Moderation Resolution Modal */}
      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Resolve incident report"
        description="Choose an enforcement action. Every action is recorded in the immutable audit log."
      >
        <form onSubmit={handleResolveReport}>
          <Select
            label="Moderation action"
            value={resolveAction}
            onChange={(e) =>
              setResolveAction(e.target.value as ModerationAction)
            }
            options={[
              { value: "DISMISS", label: "Dismiss report (no violation)" },
              {
                value: "REMOVE_LISTING",
                label: "Remove reported listing",
              },
              { value: "FLAG_USER", label: "Flag reported user account" },
              {
                value: "SUSPEND_USER",
                label: "Suspend reported user account",
              },
            ]}
          />

          <Textarea
            label="Resolution note"
            required
            placeholder="Document why this moderation action was selected..."
            value={resolutionNote}
            onChange={(e) => setResolutionNote(e.target.value)}
          />

          <div className="mt-5 flex justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setSelectedReport(null)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isResolving}>
              Apply action
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
