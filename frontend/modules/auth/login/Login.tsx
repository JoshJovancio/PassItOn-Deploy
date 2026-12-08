"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button, Eyebrow, Input, useToast } from "@/components/ui";
import { authApi } from "@/lib/api/auth";
import { loginSchema } from "@/lib/validators/auth";

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, refreshUnreadCount } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.login(parsed.data);
      setUser(res.user);
      await refreshUnreadCount();
      showToast(`Welcome back, ${res.user.fullName}!`, "success");

      if (!res.user.isVerified) {
        router.push(`/verify-otp?email=${encodeURIComponent(res.user.email)}`);
        return;
      }

      const nextPath = searchParams.get("next");
      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      } else if (res.user.role === "ADMIN" || res.user.role === "OPERATOR") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-10 lg:px-8">
      <div className="mx-auto grid max-w-[980px] overflow-hidden rounded-[25px] border border-line bg-paper shadow-card md:grid-cols-[0.85fr_1.15fr]">
        {/* Left Art Column */}
        <div className="flex min-h-[300px] flex-col justify-between bg-surface p-8 md:min-h-[450px] md:p-10">
          <div className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-ink">
            <span className="grid h-9 w-9 -rotate-3 place-items-center rounded-[12px_12px_12px_4px] bg-primary text-base text-white">
              P
            </span>
            <span>
              PassIt<span className="text-primary">On</span>
            </span>
          </div>

          <div className="my-6">
            <div className="mb-4 text-4xl text-ink">✿ ♡ ✳</div>
            <h2 className="font-serif text-3xl leading-tight text-ink md:text-4xl">
              Good things are better when they&apos;re shared.
            </h2>
            <p className="mt-3 text-[13px] text-ink/80">
              A local little marketplace for the things you love, and the
              neighbours who&apos;ll love them next.
            </p>
          </div>

          <span className="text-xs font-medium text-ink/80">
            Neighbourhood first. Always. ♡
          </span>
        </div>

        {/* Right Form Column */}
        <div className="p-8 md:p-10">
          <Eyebrow>Welcome back, neighbour</Eyebrow>
          <h1 className="mt-3 font-serif text-3xl text-ink md:text-4xl">
            Good to see you again.
          </h1>
          <p className="mt-1 mb-6 text-xs text-muted">
            Log in to your little corner of PassItOn.
          </p>

          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
            />

            <Button
              type="submit"
              isLoading={isSubmitting}
              className="mt-2 w-full"
            >
              Log in
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted">
            New around here?{" "}
            <Link
              href="/register"
              className="font-bold text-primary hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
