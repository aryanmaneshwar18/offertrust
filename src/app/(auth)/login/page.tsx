"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";

interface LoginErrors {
  email?: string;
  password?: string;
  form?: string;
}

function getSafeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const { login } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [dismissedUrlError, setDismissedUrlError] = useState(false);

  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const authErrorParam = searchParams.get("error");

  const urlAuthError = !dismissedUrlError
    ? authErrorParam === "CredentialsSignin"
      ? "Invalid email or password. Please verify your credentials."
      : authErrorParam === "AccessDenied"
        ? "Access denied. Please sign in with an authorized account."
        : undefined
    : undefined;
  const formError = errors.form ?? urlAuthError;

  function validate(): boolean {
    const nextErrors: LoginErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Password is required.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setErrors({});
    setDismissedUrlError(true);

    const result = await login(email, password, callbackUrl);

    if (!result.ok) {
      const message = result.error ?? "Invalid email or password.";
      setErrors({ form: message });
      toast.error("Authentication failed", message);
      setSubmitting(false);
      return;
    }

    toast.success("Welcome back", "Your verified session is now active.");
    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-2xl border border-[#19283C] bg-[#101B2D]/90 p-6 shadow-[0_24px_60px_rgba(3,6,14,0.75)] backdrop-blur-xl sm:p-8"
    >
      {/* Subtle top cyan highlight line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#18D5E5]/70 to-transparent"
      />

      {/* Header */}
      <div className="mb-7 space-y-2 text-center">
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#18D5E5]/35 bg-[#080D18]/80 text-[#18D5E5] shadow-[0_0_24px_rgba(24,213,229,0.22)]">
          <ShieldCheckIcon size={24} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#EAF0F8]">
          Sign in to OfferTrust
        </h1>
        <p className="text-sm text-[#EAF0F8]/65">
          Access cryptographic offer analysis, organization trust signals, and threat intel.
        </p>
      </div>

      {/* Form Error Banner */}
      {formError && (
        <motion.div
          role="alert"
          initial={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#F36B72]/40 bg-[#F36B72]/10 p-3.5 text-sm text-[#F36B72]"
        >
          <AlertCircleIcon size={18} className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="security@organization.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (!dismissedUrlError) setDismissedUrlError(true);
            if (errors.email || errors.form) {
              setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
            }
          }}
          error={errors.email}
          icon={<MailIcon size={16} />}
          required
          disabled={submitting}
        />

        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (!dismissedUrlError) setDismissedUrlError(true);
            if (errors.password || errors.form) {
              setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
            }
          }}
          error={errors.password}
          icon={<LockIcon size={16} />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="rounded p-1 text-[#EAF0F8]/50 transition-colors hover:text-[#18D5E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
            >
              {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
            </button>
          }
          required
          disabled={submitting}
        />

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            icon={<ArrowRightIcon size={17} />}
            iconPosition="right"
          >
            {submitting ? "Verifying Credentials..." : "Sign In Securely"}
          </Button>
        </div>
      </form>

      <div className="mt-6 border-t border-[#19283C] pt-5 text-center text-sm text-[#EAF0F8]/65">
        New to OfferTrust?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#18D5E5] transition-colors hover:text-[#18D5E5]/80 focus-visible:outline-none focus-visible:underline"
        >
          Create a verified account
        </Link>
      </div>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="h-[460px] w-full animate-pulse rounded-2xl border border-[#19283C] bg-[#101B2D]/70 p-8" />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
