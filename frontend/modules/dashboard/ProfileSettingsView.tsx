"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, LocateFixed, MapPin } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Avatar,
  Button,
  Input,
  RangeSlider,
  useToast,
} from "@/components/ui";
import { invalidateCache } from "@/hooks/useAsyncData";
import { usersApi } from "@/lib/api/users";
import { updateProfileSchema } from "@/lib/validators/auth";

interface CalibrationStatus {
  resolvedArea: string | null;
  accuracyMeters: number | null;
  calibratedAt: string;
}

export function ProfileSettingsView() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? "");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>(
    {},
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [areaName, setAreaName] = useState(user?.areaName ?? "");
  const [searchRadiusKm, setSearchRadiusKm] = useState(
    user?.searchRadiusKm ?? 5,
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [calibration, setCalibration] = useState<CalibrationStatus | null>(
    null,
  );
  const [isLocating, setIsLocating] = useState(false);
  const [isSavingLocation, setIsSavingLocation] = useState(false);

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileErrors({});

    const parsed = updateProfileSchema.safeParse({
      fullName,
      email,
      phoneNumber,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !errs[key]) errs[key] = issue.message;
      }
      setProfileErrors(errs);
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await usersApi.updateProfile(parsed.data);
      setUser(res.user);
      showToast("Account details updated!", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update profile",
        "error",
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  function handleCaptureBrowserLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("Geolocation is not supported by your browser.", "error");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracyMeters = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : null;

        setCoords({ lat, lng });

        try {
          // Intentionally omit areaName so the backend auto-resolves the approximate neighbourhood
          const res = await usersApi.updateLocation({
            latitude: lat,
            longitude: lng,
            searchRadiusKm,
          });
          setUser(res.user);
          const nextArea = res.user.areaName ?? null;
          if (nextArea) {
            setAreaName(nextArea);
          }
          setCalibration({
            resolvedArea: nextArea,
            accuracyMeters,
            calibratedAt: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          });
          invalidateCache("listings");
          showToast(
            nextArea
              ? `GPS calibrated! Approximate area updated to ${nextArea}.`
              : "GPS calibrated and saved! You can enter a custom area name below.",
            "success",
          );
        } catch (err) {
          showToast(
            err instanceof Error
              ? err.message
              : "GPS captured, but failed to save location.",
            "error",
          );
        } finally {
          setIsLocating(false);
        }
      },
      (geoError) => {
        setIsLocating(false);
        const reason =
          geoError.code === geoError.PERMISSION_DENIED
            ? "Location permission was denied in your browser."
            : "Unable to read browser GPS. Check location settings and try again.";
        showToast(reason, "error");
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  async function handleLocationSubmit(event: FormEvent) {
    event.preventDefault();
    if (!coords) {
      showToast(
        "Click 'Calibrate with browser GPS' first to update your search centre.",
        "error",
      );
      return;
    }

    setIsSavingLocation(true);
    try {
      const res = await usersApi.updateLocation({
        latitude: coords.lat,
        longitude: coords.lng,
        areaName: areaName.trim() || undefined,
        searchRadiusKm,
      });
      setUser(res.user);
      if (res.user.areaName) setAreaName(res.user.areaName);
      invalidateCache("listings");
      showToast("Neighbourhood & search radius saved!", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update location",
        "error",
      );
    } finally {
      setIsSavingLocation(false);
    }
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {/* Account Info Card */}
      <form
        onSubmit={handleProfileSubmit}
        className="rounded-[17px] border border-line bg-paper p-6"
      >
        <Avatar name={user?.fullName} size="xl" className="mb-4" />
        <h3 className="mb-4 text-[17px] font-semibold text-ink">
          Account information
        </h3>

        <Input
          label="Full name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={profileErrors.fullName}
        />

        <Input
          label="Email address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={profileErrors.email}
          hint={
            user?.isVerified
              ? "✓ Verified email"
              : "Pending 6-digit OTP verification"
          }
        />

        <Input
          label="Phone number"
          type="tel"
          required
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          error={profileErrors.phoneNumber}
        />

        <Button type="submit" isLoading={isSavingProfile} className="mt-2">
          Save changes
        </Button>
      </form>

      {/* Location & Radius Card */}
      <form
        onSubmit={handleLocationSubmit}
        className="rounded-[17px] border border-line bg-paper p-6"
      >
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-surface text-primary">
          <MapPin className="h-6 w-6" />
        </div>
        <h3 className="text-[17px] font-semibold text-ink">
          Your neighbourhood
        </h3>
        <p className="mt-1 mb-4 text-xs text-muted">
          Your coordinates power Haversine distance sorting. Other members see
          your approximate neighbourhood name and distance only, never raw
          coordinates.
        </p>

        <div className="mb-4 space-y-2.5">
          <Button
            variant="secondary"
            size="sm"
            isLoading={isLocating}
            onClick={handleCaptureBrowserLocation}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {isLocating
              ? "Calibrating GPS & resolving area..."
              : calibration
                ? "Recalibrate browser GPS"
                : "Calibrate with browser GPS"}
          </Button>

          {calibration && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-status-completed-line bg-status-completed-bg px-3.5 py-2.5 text-xs text-ink"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <strong className="block text-primary">
                  GPS calibrated at {calibration.calibratedAt}
                  {calibration.accuracyMeters
                    ? ` (±${calibration.accuracyMeters} m)`
                    : ""}
                </strong>
                <span>
                  {calibration.resolvedArea
                    ? `Auto-resolved area: ${calibration.resolvedArea}`
                    : "Coordinates saved. Enter an approximate area name below if needed."}
                </span>
              </div>
            </div>
          )}
        </div>

        <Input
          label="Approximate area name"
          placeholder="e.g. Kotabaru, Yogyakarta"
          hint="Auto-filled when you calibrate GPS, or edit manually without street numbers."
          value={areaName}
          onChange={(e) => setAreaName(e.target.value)}
        />

        <div className="my-5">
          <RangeSlider
            label="Default search radius"
            min={1}
            max={25}
            step={1}
            value={searchRadiusKm}
            valueLabel={`${searchRadiusKm} km`}
            hint="Between 1 km and 25 km"
            onChange={setSearchRadiusKm}
          />
        </div>

        <Button type="submit" isLoading={isSavingLocation}>
          Save location
        </Button>
      </form>
    </div>
  );
}
