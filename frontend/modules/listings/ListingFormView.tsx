"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  LocateFixed,
  MapPin,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  Eyebrow,
  Input,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { invalidateCache } from "@/hooks/useAsyncData";
import { useCategories } from "@/hooks/useCategories";
import { listingsApi } from "@/lib/api/listings";
import { resolveImageUrl } from "@/lib/format";
import { listingFormSchema } from "@/lib/validators/listing";
import type {
  ItemCondition,
  ListingStatus,
  TransactionType,
} from "@/types/api";

const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export function ListingFormView({ listingId }: { listingId?: string }) {
  const isEditMode = Boolean(listingId);
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { categories } = useCategories();

  const [isInitialLoading, setIsInitialLoading] = useState(isEditMode);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [condition, setCondition] = useState<ItemCondition>("LIKE_NEW");
  const [transactionType, setTransactionType] =
    useState<TransactionType>("SALE");
  const [status, setStatus] =
    useState<Extract<ListingStatus, "ACTIVE" | "UNAVAILABLE" | "ARCHIVED">>(
      "ACTIVE",
    );
  const [price, setPrice] = useState("");
  const [pricePerDay, setPricePerDay] = useState("");
  const [maxRentalDays, setMaxRentalDays] = useState("7");
  const [desiredExchangeInfo, setDesiredExchangeInfo] = useState("");
  const [description, setDescription] = useState("");
  const [savedListingArea, setSavedListingArea] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [replaceImages, setReplaceImages] = useState(false);

  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveCategoryId = categoryId || categories[0]?.id || "";

  useEffect(() => {
    if (!listingId) return;
    let active = true;

    async function hydrateListing() {
      try {
        const res = await listingsApi.getById(listingId!);
        if (!active) return;
        const item = res.listing;
        setTitle(item.title);
        setCategoryId(item.categoryId);
        setCondition(item.condition);
        setTransactionType(item.transactionType);
        if (
          item.status === "ACTIVE" ||
          item.status === "UNAVAILABLE" ||
          item.status === "ARCHIVED"
        ) {
          setStatus(item.status);
        }
        setPrice(item.price !== null ? String(item.price) : "");
        setPricePerDay(
          item.pricePerDay !== null ? String(item.pricePerDay) : "",
        );
        setMaxRentalDays(
          item.maxRentalDays !== null ? String(item.maxRentalDays) : "7",
        );
        setDesiredExchangeInfo(item.desiredExchangeInfo ?? "");
        setDescription(item.description);
        setSavedListingArea(item.areaName ?? null);
        setExistingImageUrls(
          (item.images ?? [])
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((img) => img.imageUrl),
        );
      } catch (err) {
        if (!active) return;
        setFormError(
          err instanceof Error ? err.message : "Failed to load listing",
        );
      } finally {
        if (active) setIsInitialLoading(false);
      }
    }

    void hydrateListing();
    return () => {
      active = false;
    };
  }, [listingId]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const valid: File[] = [];
    for (const file of selected) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        showToast(`"${file.name}" exceeds the 5 MB image limit.`, "error");
        continue;
      }
      valid.push(file);
    }
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
    event.target.value = "";
  }

  function handleCaptureGeolocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("Geolocation is not supported by your browser.", "error");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setIsLocating(false);
        showToast(
          "Coordinates captured! Only your approximate neighbourhood will be shown publicly.",
          "success",
        );
      },
      () => {
        setIsLocating(false);
        showToast("Could not access browser location permissions.", "error");
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = listingFormSchema.safeParse({
      title,
      description,
      categoryId: effectiveCategoryId,
      condition,
      transactionType,
      price:
        transactionType === "SALE" && price !== "" ? Number(price) : null,
      pricePerDay:
        transactionType === "RENT" && pricePerDay !== ""
          ? Number(pricePerDay)
          : null,
      maxRentalDays:
        transactionType === "RENT" && maxRentalDays !== ""
          ? Number(maxRentalDays)
          : null,
      desiredExchangeInfo:
        transactionType === "EXCHANGE" ? desiredExchangeInfo : null,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    if (!isEditMode && files.length === 0) {
      setFormError("Please upload at least 1 photo of your item (max 5).");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: parsed.data.title,
        description: parsed.data.description,
        categoryId: parsed.data.categoryId,
        condition: parsed.data.condition,
        transactionType: parsed.data.transactionType,
        status: isEditMode ? status : undefined,
        price:
          parsed.data.transactionType === "SALE" ? parsed.data.price : undefined,
        pricePerDay:
          parsed.data.transactionType === "RENT"
            ? parsed.data.pricePerDay
            : undefined,
        maxRentalDays:
          parsed.data.transactionType === "RENT"
            ? parsed.data.maxRentalDays
            : undefined,
        desiredExchangeInfo:
          parsed.data.transactionType === "EXCHANGE"
            ? parsed.data.desiredExchangeInfo
            : undefined,
        latitude: coords?.lat,
        longitude: coords?.lng,
        replaceImages: isEditMode && files.length > 0 ? replaceImages : undefined,
        files: files.length > 0 ? files : undefined,
      };

      const res = isEditMode
        ? await listingsApi.update(listingId!, payload)
        : await listingsApi.create(payload);

      invalidateCache("listings");
      invalidateCache(`listing:${res.listing.id}`);
      invalidateCache("dashboard");
      showToast(
        isEditMode
          ? "Listing updated successfully!"
          : "Listing published to your neighbourhood!",
        "success",
      );
      router.push(`/listings/${res.listing.id}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save listing",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isInitialLoading) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-12">
        <Skeleton className="h-[520px] w-full rounded-[22px]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 lg:px-8">
      <Link
        href="/dashboard/listings"
        className="inline-flex items-center gap-1.5 text-[13px] font-bold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to your dashboard
      </Link>

      <div className="mx-auto mt-5 max-w-[720px] rounded-[22px] border border-line bg-paper p-7 shadow-card sm:p-9">
        <Eyebrow>Give a good thing a new chapter</Eyebrow>
        <h1 className="mt-2.5 font-serif text-3xl text-ink sm:text-4xl">
          {isEditMode ? "Edit your listing" : "List something lovely"}
        </h1>
        <p className="mt-1 mb-6 text-xs text-muted">
          A few honest details and clear photos help the right neighbour find
          your item.
        </p>

        {formError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-status-danger-line bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger-ink"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Input
              wrapperClassName="sm:col-span-2"
              label="Item name"
              required
              maxLength={80}
              placeholder="e.g. Little oak side table"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              error={fieldErrors.title}
            />

            <Select
              label="Category"
              required
              value={effectiveCategoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              error={fieldErrors.categoryId}
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <Select
              label="Condition"
              required
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition)}
              options={[
                { value: "NEW", label: "New" },
                { value: "LIKE_NEW", label: "Like new" },
                { value: "USED_FAIR", label: "Used (fair)" },
              ]}
            />

            <Select
              label="How do you want to pass it on?"
              required
              value={transactionType}
              onChange={(e) =>
                setTransactionType(e.target.value as TransactionType)
              }
              options={[
                { value: "SALE", label: "Sale" },
                { value: "RENT", label: "Rent" },
                { value: "EXCHANGE", label: "Exchange (Swap)" },
                { value: "FREE", label: "Free (Giveaway)" },
              ]}
            />

            {isEditMode && (
              <Select
                label="Listing status"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as Extract<
                      ListingStatus,
                      "ACTIVE" | "UNAVAILABLE" | "ARCHIVED"
                    >,
                  )
                }
                options={[
                  { value: "ACTIVE", label: "Active (Visible)" },
                  { value: "UNAVAILABLE", label: "Unavailable (Paused)" },
                  { value: "ARCHIVED", label: "Archived" },
                ]}
              />
            )}

            {/* Conditional Pricing / Terms */}
            {transactionType === "SALE" && (
              <Input
                label="Price (IDR)"
                type="number"
                required
                min={0}
                step={5000}
                placeholder="e.g. 150000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                error={fieldErrors.price}
              />
            )}

            {transactionType === "RENT" && (
              <>
                <Input
                  label="Rental price per day (IDR)"
                  type="number"
                  required
                  min={1000}
                  step={5000}
                  placeholder="e.g. 35000"
                  value={pricePerDay}
                  onChange={(e) => setPricePerDay(e.target.value)}
                  error={fieldErrors.pricePerDay}
                />
                <Input
                  label="Max rental days"
                  type="number"
                  required
                  min={1}
                  max={365}
                  value={maxRentalDays}
                  onChange={(e) => setMaxRentalDays(e.target.value)}
                  error={fieldErrors.maxRentalDays}
                />
              </>
            )}

            {transactionType === "EXCHANGE" && (
              <Input
                wrapperClassName="sm:col-span-2"
                label="What would you like in exchange?"
                required
                placeholder="e.g. Easy-care indoor plant cutting or a paperback novel"
                value={desiredExchangeInfo}
                onChange={(e) => setDesiredExchangeInfo(e.target.value)}
                error={fieldErrors.desiredExchangeInfo}
              />
            )}

            <Textarea
              wrapperClassName="sm:col-span-2"
              label="Tell neighbours a little about it"
              required
              maxLength={2000}
              placeholder="Condition details, approximate dimensions, and anything helpful to know..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              error={fieldErrors.description}
            />

            {/* Photos Upload */}
            <div className="mb-4 sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-ink">
                Photos {!isEditMode && <span className="text-danger">*</span>}
              </span>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-muted bg-surface/65 p-5 text-center text-xs text-ink transition hover:bg-surface">
                <ImagePlus className="mb-2 h-6 w-6 text-primary" />
                <span className="font-semibold">
                  Upload 1 to 5 photos (JPEG, PNG, or WebP · max 5 MB each)
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              {files.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-xs"
                    >
                      <span className="max-w-[160px] truncate font-medium text-ink">
                        {file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${file.name}`}
                        className="text-muted hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {isEditMode && existingImageUrls.length > 0 && (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-2">
                    {existingImageUrls.map((url, idx) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={idx}
                        src={resolveImageUrl(url)}
                        alt={`Current photo ${idx + 1}`}
                        className="h-14 w-14 rounded-xl border border-line object-cover"
                      />
                    ))}
                  </div>
                  {files.length > 0 && (
                    <label className="mt-2 flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        checked={replaceImages}
                        onChange={(e) => setReplaceImages(e.target.checked)}
                        className="accent-primary"
                      />
                      Replace existing photos with newly uploaded files
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* Pickup Area (derived from profile location or current GPS so area & coordinates always match) */}
            <div className="sm:col-span-2">
              <div className="rounded-2xl border border-line bg-surface/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-paper text-primary">
                      {coords ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <span className="block text-xs font-bold text-ink">
                        Pickup neighbourhood
                      </span>
                      {coords ? (
                        <p className="mt-0.5 text-xs text-ink">
                          Using your current browser GPS for this item. The
                          approximate neighbourhood will be auto-resolved when
                          you save.
                        </p>
                      ) : savedListingArea || user?.areaName ? (
                        <p className="mt-0.5 text-xs text-ink">
                          Inheriting{" "}
                          <strong className="text-primary">
                            {savedListingArea ?? user?.areaName}
                          </strong>{" "}
                          from your saved location. Exact coordinates are never
                          shown publicly.
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-status-pending-ink">
                          No default neighbourhood calibrated yet. Capture your
                          GPS below or set it in{" "}
                          <Link
                            href="/dashboard/profile"
                            className="font-bold text-primary underline"
                          >
                            Profile &amp; location
                          </Link>
                          .
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      isLoading={isLocating}
                      onClick={handleCaptureGeolocation}
                    >
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      {coords
                        ? "Recapture GPS"
                        : "Use current GPS for this item"}
                    </Button>
                    {coords && (savedListingArea || user?.areaName) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCoords(null)}
                      >
                        Use profile area
                      </Button>
                    )}
                  </div>
                </div>

                {!coords && (savedListingArea || user?.areaName) && (
                  <p className="mt-2.5 text-[11px] text-muted">
                    Want to change your default area?{" "}
                    <Link
                      href="/dashboard/profile"
                      className="font-bold text-primary hover:underline"
                    >
                      Update Profile &amp; location
                    </Link>
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2.5 border-t border-line pt-5">
            <Link href="/dashboard/listings">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" isLoading={isSubmitting}>
              {isEditMode ? "Save changes" : "Publish listing"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
