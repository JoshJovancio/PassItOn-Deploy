"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Flag,
  MapPin,
  Package,
  Pencil,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Avatar,
  Button,
  ConditionBadge,
  EmptyState,
  Eyebrow,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusPill,
  Textarea,
  TypeTag,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { listingsApi } from "@/lib/api/listings";
import { transactionsApi } from "@/lib/api/transactions";
import {
  formatCondition,
  formatDistance,
  formatListingPrice,
  resolveImageUrl,
} from "@/lib/format";
import { ReportModal } from "@/modules/moderation/ReportModal";

export function ListingDetailView({ listingId }: { listingId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Request modal state
  const [proposedRentalDays, setProposedRentalDays] = useState(1);
  const [rentalStartDate, setRentalStartDate] = useState("");
  const [rentalEndDate, setRentalEndDate] = useState("");
  const [offeredListingId, setOfferedListingId] = useState("");
  const [cashAgreementNote, setCashAgreementNote] = useState("");
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  const {
    data: listingRes,
    isLoading,
    error,
  } = useAsyncData(`listing:${listingId}`, () => listingsApi.getById(listingId));

  const listing = listingRes?.listing;
  const isOwner = Boolean(user && listing && user.id === listing.ownerId);

  const { data: myActiveListingsRes } = useAsyncData(
    `my-active-listings:${user?.id ?? "guest"}`,
    () => listingsApi.getMyListings("ACTIVE"),
    {
      enabled: Boolean(
        requestModalOpen &&
          user?.isVerified &&
          listing?.transactionType === "EXCHANGE",
      ),
    },
  );

  const { data: outgoingRes } = useAsyncData(
    `outgoing-pending:${user?.id ?? "guest"}`,
    () => transactionsApi.listOutgoing({ status: "REQUESTED", limit: 50 }),
    { enabled: Boolean(user?.isVerified && !isOwner) },
  );

  const hasDuplicatePending = Boolean(
    outgoingRes?.transactions?.some(
      (tx) => tx.listingId === listingId && tx.status === "REQUESTED",
    ),
  );

  function handleOpenRequestModal() {
    if (!user) {
      router.push(`/login?next=/listings/${listingId}`);
      return;
    }
    if (!user.isVerified) {
      router.push(`/verify-otp?email=${encodeURIComponent(user.email)}`);
      return;
    }
    setRequestError(null);
    setRequestModalOpen(true);
  }

  function handleOpenReportModal() {
    if (!user) {
      router.push(`/login?next=/listings/${listingId}`);
      return;
    }
    if (!user.isVerified) {
      router.push(`/verify-otp?email=${encodeURIComponent(user.email)}`);
      return;
    }
    setReportModalOpen(true);
  }

  async function handleSubmitRequest(event: FormEvent) {
    event.preventDefault();
    if (!listing) return;
    setRequestError(null);

    if (listing.transactionType === "SALE" && !cashAgreementNote.trim()) {
      setRequestError(
        "Please add a brief note confirming local cash-on-handoff agreement.",
      );
      return;
    }

    if (listing.transactionType === "RENT") {
      const maxDays = listing.maxRentalDays ?? 30;
      if (proposedRentalDays < 1 || proposedRentalDays > maxDays) {
        setRequestError(`Rental days must be between 1 and ${maxDays}.`);
        return;
      }
    }

    if (listing.transactionType === "EXCHANGE" && !offeredListingId) {
      setRequestError("Select one of your active listings to offer in exchange.");
      return;
    }

    setIsSubmittingRequest(true);
    try {
      await transactionsApi.create({
        listingId: listing.id,
        proposedRentalDays:
          listing.transactionType === "RENT" ? proposedRentalDays : undefined,
        rentalStartDate:
          listing.transactionType === "RENT" && rentalStartDate
            ? new Date(rentalStartDate).toISOString()
            : undefined,
        rentalEndDate:
          listing.transactionType === "RENT" && rentalEndDate
            ? new Date(rentalEndDate).toISOString()
            : undefined,
        offeredListingId:
          listing.transactionType === "EXCHANGE" ? offeredListingId : undefined,
        cashAgreementNote: cashAgreementNote.trim() || undefined,
      });

      invalidateCache("outgoing");
      invalidateCache("dashboard");
      showToast(
        "Request sent! You will be notified when the owner responds.",
        "success",
      );
      setRequestModalOpen(false);
      router.push("/dashboard/transactions");
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Failed to submit request",
      );
    } finally {
      setIsSubmittingRequest(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-10 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-3xl" />
          <div className="space-y-4 py-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-14 lg:px-8">
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Listing unavailable"
          description={
            error ??
            "We couldn't find that item. It may have been archived or removed."
          }
          action={
            <Link href="/browse">
              <Button variant="primary">Back to exploring</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const images = [...(listing.images ?? [])].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const activeImageUrl = resolveImageUrl(
    images[selectedImageIdx]?.imageUrl ?? images[0]?.imageUrl,
  );
  const priceMeta = formatListingPrice(listing);
  const distanceLabel = formatDistance(listing.distanceKm);
  const myActiveListings = (myActiveListingsRes?.listings ?? []).filter(
    (item) => item.status === "ACTIVE",
  );

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 lg:px-8">
      <Link
        href="/browse"
        className="inline-flex items-center gap-1.5 text-[13px] font-bold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to exploring
      </Link>

      <div className="mt-5 grid gap-10 md:grid-cols-2">
        {/* Image Gallery */}
        <div>
          <div className="aspect-[1/0.9] w-full overflow-hidden rounded-3xl border border-line bg-surface">
            {activeImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeImageUrl}
                alt={listing.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-primary/60">
                <Package className="h-14 w-14" />
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {images.map((img, idx) => {
                const thumbUrl = resolveImageUrl(img.imageUrl);
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-16 w-20 overflow-hidden rounded-xl border-2 transition ${
                      idx === selectedImageIdx
                        ? "border-primary"
                        : "border-transparent opacity-80 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbUrl}
                      alt={`${listing.title} photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Listing Details */}
        <div className="py-2">
          <Eyebrow>
            {listing.category?.name ?? "Item"} ·{" "}
            {formatCondition(listing.condition)}
          </Eyebrow>

          <h1 className="mt-3 font-serif text-[clamp(32px,4vw,43px)] leading-tight text-ink">
            {listing.title}
          </h1>

          <div className="my-3.5 text-[27px] font-bold text-primary">
            {priceMeta.primary}
            {priceMeta.suffix && (
              <small className="ml-1 text-[13px] font-medium text-muted">
                {priceMeta.suffix}
              </small>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <TypeTag type={listing.transactionType} />
            <ConditionBadge condition={listing.condition} />
            {distanceLabel && (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1 text-[11px] font-medium text-ink">
                <MapPin className="h-3 w-3 text-primary" />
                {distanceLabel}
              </span>
            )}
            {listing.areaName && (
              <span className="rounded-full border border-line bg-paper px-3 py-1 text-[11px] font-medium text-ink">
                {listing.areaName} area
              </span>
            )}
          </div>

          {listing.transactionType === "RENT" && listing.maxRentalDays && (
            <p className="mt-3 text-xs font-semibold text-muted">
              Available for up to{" "}
              <strong className="text-ink">{listing.maxRentalDays} days</strong>{" "}
              per rental.
            </p>
          )}

          {listing.transactionType === "EXCHANGE" &&
            listing.desiredExchangeInfo && (
              <div className="mt-4 rounded-xl border border-line bg-surface/50 px-3.5 py-2.5 text-xs text-ink">
                <strong className="text-primary">Looking to swap for: </strong>
                {listing.desiredExchangeInfo}
              </div>
            )}

          <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-ink/90">
            {listing.description}
          </p>

          {/* Seller Row */}
          <div className="my-6 flex items-center gap-3 border-y border-line py-4">
            <Avatar name={listing.owner?.fullName} size="md" />
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-[13px] text-ink">
                {listing.owner?.fullName ?? "PassItOn Neighbour"}
              </strong>
              <small className="text-[11px] text-muted">
                {listing.areaName
                  ? `${listing.areaName} · Local handoff`
                  : "PassItOn neighbour · Local handoff"}
              </small>
            </div>
            <StatusPill status={listing.status} />
          </div>

          {/* Actions */}
          <div className="my-6 flex flex-wrap gap-2.5">
            {isOwner ? (
              <Link href={`/listings/${listing.id}/edit`}>
                <Button variant="primary">
                  <Pencil className="h-4 w-4" />
                  Edit your listing
                </Button>
              </Link>
            ) : (
              <>
                <Button
                  variant="primary"
                  disabled={
                    listing.status !== "ACTIVE" || hasDuplicatePending
                  }
                  onClick={handleOpenRequestModal}
                >
                  {hasDuplicatePending
                    ? "Request already pending"
                    : listing.status !== "ACTIVE"
                      ? "Currently unavailable"
                      : "Send a request"}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>

                <Button variant="outline" onClick={handleOpenReportModal}>
                  <Flag className="h-4 w-4" />
                  Report
                </Button>
              </>
            )}
          </div>

          <div className="rounded-[13px] border border-line bg-surface px-4 py-3.5 text-xs text-ink">
            <strong className="text-primary">Keep it neighbourly.</strong> Once
            the owner accepts your request, a private Transaction Room opens so
            you can agree on a safe public meeting place. Exact addresses are
            never shown publicly.
          </div>
        </div>
      </div>

      {/* Request Submission Modal */}
      <Modal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        title={`Request "${listing.title}"`}
        description="Review the handoff terms below before sending your request to the owner."
      >
        {requestError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {requestError}
          </div>
        )}

        <form onSubmit={handleSubmitRequest}>
          {listing.transactionType === "RENT" && (
            <>
              <Input
                label={`Proposed rental days (max ${listing.maxRentalDays ?? 30})`}
                type="number"
                required
                min={1}
                max={listing.maxRentalDays ?? 365}
                value={proposedRentalDays}
                onChange={(e) =>
                  setProposedRentalDays(Math.max(1, Number(e.target.value)))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Start date (optional)"
                  type="date"
                  value={rentalStartDate}
                  onChange={(e) => setRentalStartDate(e.target.value)}
                />
                <Input
                  label="End date (optional)"
                  type="date"
                  value={rentalEndDate}
                  onChange={(e) => setRentalEndDate(e.target.value)}
                />
              </div>
            </>
          )}

          {listing.transactionType === "EXCHANGE" && (
            <>
              {myActiveListings.length === 0 ? (
                <div className="mb-4 rounded-xl border border-line bg-surface/60 p-3.5 text-xs text-ink">
                  You need at least one <strong>Active</strong> listing on your
                  shelf to offer in an exchange.{" "}
                  <Link
                    href="/post"
                    className="font-bold text-primary underline"
                  >
                    List an item first
                  </Link>
                </div>
              ) : (
                <Select
                  label="Select your item to offer in exchange"
                  required
                  value={offeredListingId}
                  onChange={(e) => setOfferedListingId(e.target.value)}
                >
                  <option value="">Choose one of your active listings...</option>
                  {myActiveListings.map((myItem) => (
                    <option key={myItem.id} value={myItem.id}>
                      {myItem.title}
                    </option>
                  ))}
                </Select>
              )}
            </>
          )}

          <Textarea
            label={
              listing.transactionType === "SALE"
                ? "Cash-on-handoff agreement & note"
                : "Friendly note to owner (optional)"
            }
            required={listing.transactionType === "SALE"}
            placeholder={
              listing.transactionType === "SALE"
                ? `e.g. Happy to pay ${priceMeta.primary} in cash upon inspecting the item at a public meetup spot.`
                : "Say hello and share your preferred meetup availability..."
            }
            value={cashAgreementNote}
            onChange={(e) => setCashAgreementNote(e.target.value)}
          />

          <div className="mt-5 flex justify-end gap-2.5">
            <Button
              variant="outline"
              onClick={() => setRequestModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmittingRequest}
              disabled={
                listing.transactionType === "EXCHANGE" &&
                myActiveListings.length === 0
              }
            >
              Send request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Modal */}
      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        reportedListingId={listing.id}
        reportedUserId={listing.ownerId}
        targetLabel={`"${listing.title}"`}
      />
    </div>
  );
}
