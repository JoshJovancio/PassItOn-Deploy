"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, MailCheck } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, Eyebrow, Input, useToast } from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { verifyOtpSchema } from "@/lib/validators/auth";

const OTP_LENGTH = 6;

export function VerifyOtpView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const initialEmail = user?.email ?? searchParams.get("email") ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState<string[]>(
    Array.from({ length: OTP_LENGTH }, () => ""),
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (user?.isVerified) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleDigitChange(index: number, rawValue: string) {
    const cleaned = rawValue.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (cleaned && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    event.preventDefault();
    const next = Array.from(
      { length: OTP_LENGTH },
      (_, idx) => pasted[idx] ?? "",
    );
    setDigits(next);
    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputsRef.current[focusIndex]?.focus();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const code = digits.join("");
    const effectiveEmail = (user?.email || email).trim();
    const parsed = verifyOtpSchema.safeParse({
      email: effectiveEmail || undefined,
      code,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter all 6 digits");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.verifyOtp(parsed.data);
      setUser(res.user);
      showToast("Your email is verified! Welcome to PassItOn.", "success");
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid or expired OTP code",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    const effectiveEmail = (user?.email || email).trim();
    if (!user && !effectiveEmail) {
      setError("Enter your registered email address to resend a code.");
      return;
    }

    setIsResending(true);
    try {
      await authApi.resendOtp(effectiveEmail || undefined);
      setCooldown(30);
      showToast("A fresh 6-digit code has been sent to your inbox.", "info");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend OTP");
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-12 lg:px-8">
      <div className="mx-auto max-w-[500px] rounded-[22px] border border-line bg-paper p-8 text-center shadow-card">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-surface text-primary">
          <MailCheck className="h-7 w-7" />
        </div>

        <Eyebrow className="justify-center">One little security step</Eyebrow>
        <h1 className="mt-3 font-serif text-3xl text-ink md:text-4xl">
          Check your inbox.
        </h1>
        <p className="mt-2 text-[13px] text-muted">
          Enter the 6-digit verification code sent to{" "}
          <strong className="text-ink">
            {user?.email || email || "your email"}
          </strong>
          .
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5">
          {!user?.email && (
            <div className="text-left">
              <Input
                label="Account email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          <div className="my-5 flex justify-center gap-2">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputsRef.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]"
                maxLength={1}
                aria-label={`OTP digit ${index + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className="h-[54px] w-11 rounded-xl border border-line bg-paper text-center text-xl font-bold text-ink sm:w-12"
              />
            ))}
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            className="w-full"
          >
            Verify my account
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-5">
          <button
            type="button"
            disabled={isResending || cooldown > 0}
            onClick={handleResend}
            className="text-xs font-bold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted"
          >
            {cooldown > 0
              ? `Resend code in ${cooldown}s`
              : isResending
                ? "Sending code..."
                : "Didn't receive a code? Resend"}
          </button>
        </div>
      </div>
    </div>
  );
}
