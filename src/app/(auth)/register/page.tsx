"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BuildingIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserIcon,
} from "@/components/layout/Icons";

type RegistrationRole = "candidate" | "hr" | "company";

interface RegisterErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  organizationName?: string;
  form?: string;
}

const ROLE_OPTIONS: Array<{
  value: RegistrationRole;
  label: string;
  description: string;
  icon: typeof UserIcon;
}> = [
  {
    value: "candidate",
    label: "Candidate",
    description: "Verify offers & check recruiters",
    icon: UserIcon,
  },
  {
    value: "hr",
    label: "HR / Recruiter",
    description: "Issue verifiable hiring trust",
    icon: UserCheckIcon,
  },
  {
    value: "company",
    label: "Organization",
    description: "Verify domains & authorize staff",
    icon: BuildingIcon,
  },
];

interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
  textClass: string;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  const passedCore = [
    checks.minLength,
    checks.hasUpper,
    checks.hasLower,
    checks.hasNumber,
  ].filter(Boolean).length;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length > 0) {
    if (passedCore <= 1) score = 1;
    else if (passedCore === 2) score = 2;
    else if (passedCore === 3 || (passedCore === 4 && !checks.hasSpecial && password.length < 12))
      score = 3;
    else score = 4;
  }

  const meta: Record<
    0 | 1 | 2 | 3 | 4,
    { label: string; colorClass: string; textClass: string }
  > = {
    0: { label: "Enter a password", colorClass: "bg-[#19283C]", textClass: "text-[#EAF0F8]/50" },
    1: { label: "Weak", colorClass: "bg-[#F36B72]", textClass: "text-[#F36B72]" },
    2: { label: "Fair", colorClass: "bg-[#F5B942]", textClass: "text-[#F5B942]" },
    3: { label: "Strong", colorClass: "bg-[#18D5E5]", textClass: "text-[#18D5E5]" },
    4: { label: "Hardened", colorClass: "bg-[#32D583]", textClass: "text-[#32D583]" },
  };

  return { score, checks, ...meta[score] };
}

export default function RegisterPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { login } = useAuth();
  const toast = useToast();

  const [role, setRole] = useState<RegistrationRole>("candidate");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  function validate(): boolean {
    const nextErrors: RegisterErrors = {};

    if (!firstName.trim()) nextErrors.firstName = "First name is required.";
    if (!lastName.trim()) nextErrors.lastName = "Last name is required.";

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!strength.checks.minLength) {
      nextErrors.password = "Password must be at least 8 characters.";
    } else if (!strength.checks.hasUpper) {
      nextErrors.password = "Password must contain an uppercase letter.";
    } else if (!strength.checks.hasLower) {
      nextErrors.password = "Password must contain a lowercase letter.";
    } else if (!strength.checks.hasNumber) {
      nextErrors.password = "Password must contain a number.";
    }

    if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setErrors({});

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          organizationName:
            role !== "candidate" && organizationName.trim()
              ? organizationName.trim()
              : undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!response.ok) {
        const message = payload.error ?? "Unable to create your account.";
        setErrors({
          ...(payload.fieldErrors as RegisterErrors | undefined),
          form: message,
        });
        toast.error("Registration failed", message);
        setSubmitting(false);
        return;
      }

      // Auto-login immediately after registration
      const loginRes = await login(email, password, "/dashboard");
      if (loginRes.ok) {
        toast.success(
          "Account verified & active",
          "Welcome to OfferTrust. Your workspace is ready."
        );
        router.push("/dashboard");
        router.refresh();
        return;
      }

      toast.success("Account created", "Please sign in with your new credentials.");
      router.push("/login");
    } catch {
      const msg = "Network error while creating your account. Please retry.";
      setErrors({ form: msg });
      toast.error("Connection error", msg);
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-2xl border border-[#19283C] bg-[#101B2D]/90 p-6 shadow-[0_24px_60px_rgba(3,6,14,0.75)] backdrop-blur-xl sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#18D5E5]/70 to-transparent"
      />

      <div className="mb-6 space-y-2 text-center">
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#18D5E5]/35 bg-[#080D18]/80 text-[#18D5E5] shadow-[0_0_24px_rgba(24,213,229,0.22)]">
          <ShieldCheckIcon size={24} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#EAF0F8]">
          Create your OfferTrust ID
        </h1>
        <p className="text-sm text-[#EAF0F8]/65">
          Join the recruitment trust network to verify offers and protect your career.
        </p>
      </div>

      {errors.form && (
        <motion.div
          role="alert"
          initial={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#F36B72]/40 bg-[#F36B72]/10 p-3.5 text-sm text-[#F36B72]"
        >
          <AlertCircleIcon size={18} className="mt-0.5 shrink-0" />
          <span>{errors.form}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Role Selector */}
        <fieldset className="space-y-2">
          <legend className="block text-xs font-medium uppercase tracking-wider text-[#EAF0F8]/75">
            Account Role <span className="text-[#F36B72]">*</span>
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRole(option.value)}
                  disabled={submitting}
                  aria-pressed={selected}
                  className={cn(
                    "group flex flex-col items-start rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]",
                    selected
                      ? "border-[#18D5E5] bg-[#18D5E5]/10 shadow-[0_0_18px_rgba(24,213,229,0.18)]"
                      : "border-[#19283C] bg-[#080D18]/60 hover:border-[#18D5E5]/40 hover:bg-[#19283C]/40"
                  )}
                >
                  <span
                    className={cn(
                      "mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg border transition-colors",
                      selected
                        ? "border-[#18D5E5]/50 bg-[#18D5E5]/15 text-[#18D5E5]"
                        : "border-[#19283C] bg-[#101B2D] text-[#EAF0F8]/65 group-hover:text-[#EAF0F8]"
                    )}
                  >
                    <Icon size={15} />
                  </span>
                  <span className="text-xs font-semibold text-[#EAF0F8]">
                    {option.label}
                  </span>
                  <span className="mt-0.5 text-[11px] leading-tight text-[#EAF0F8]/55">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Name Fields */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="First Name"
            name="firstName"
            autoComplete="given-name"
            placeholder="Alex"
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              if (errors.firstName) {
                setErrors((prev) => ({ ...prev, firstName: undefined }));
              }
            }}
            error={errors.firstName}
            required
            disabled={submitting}
          />
          <Input
            label="Last Name"
            name="lastName"
            autoComplete="family-name"
            placeholder="Morgan"
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              if (errors.lastName) {
                setErrors((prev) => ({ ...prev, lastName: undefined }));
              }
            }}
            error={errors.lastName}
            required
            disabled={submitting}
          />
        </div>

        {/* Optional Organization Name for HR / Company */}
        {role !== "candidate" && (
          <Input
            label="Organization Name"
            name="organizationName"
            placeholder="Acme Security Corp"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            icon={<BuildingIcon size={16} />}
            helperText="You can complete DNS domain verification inside your workspace."
            disabled={submitting}
          />
        )}

        <Input
          label="Work or Personal Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="alex@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email || errors.form) {
              setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
            }
          }}
          error={errors.email}
          icon={<MailIcon size={16} />}
          required
          disabled={submitting}
        />

        <div className="space-y-2.5">
          <Input
            label="Password"
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) {
                setErrors((prev) => ({ ...prev, password: undefined }));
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

          {/* Password Strength Meter */}
          <div className="rounded-xl border border-[#19283C] bg-[#080D18]/75 p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-[#EAF0F8]/60">Password strength</span>
              <span className={cn("font-mono font-semibold", strength.textClass)}>
                {strength.label}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((segment) => (
                <div
                  key={segment}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300",
                    strength.score >= segment ? strength.colorClass : "bg-[#19283C]"
                  )}
                />
              ))}
            </div>

            <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {[
                { ok: strength.checks.minLength, label: "8+ characters" },
                { ok: strength.checks.hasUpper, label: "Uppercase letter" },
                { ok: strength.checks.hasLower, label: "Lowercase letter" },
                { ok: strength.checks.hasNumber, label: "Number (0-9)" },
              ].map((item) => (
                <li
                  key={item.label}
                  className={cn(
                    "flex items-center gap-1.5 transition-colors",
                    item.ok ? "text-[#32D583]" : "text-[#EAF0F8]/45"
                  )}
                >
                  <CheckIcon size={12} className={item.ok ? "opacity-100" : "opacity-35"} />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Input
          label="Confirm Password"
          type={showPassword ? "text" : "password"}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={errors.confirmPassword}
          icon={<LockIcon size={16} />}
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
            {submitting ? "Creating Trust Identity..." : "Create Account"}
          </Button>
        </div>
      </form>

      <div className="mt-6 border-t border-[#19283C] pt-5 text-center text-sm text-[#EAF0F8]/65">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#18D5E5] transition-colors hover:text-[#18D5E5]/80 focus-visible:outline-none focus-visible:underline"
        >
          Sign in
        </Link>
      </div>
    </motion.div>
  );
}
