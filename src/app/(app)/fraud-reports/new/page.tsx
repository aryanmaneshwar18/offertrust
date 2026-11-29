"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Badge,
  Button,
  Card,
  Input,
  LoadingSkeleton,
  ProgressBar,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";

const REPORT_TYPES = [
  {
    value: "fake_offer",
    title: "Fake Offer Letter",
    desc: "Forged employment agreement or fabricated offer document.",
  },
  {
    value: "payment_request",
    title: "Upfront Payment / Equipment Fee",
    desc: "Asked to pay for laptops, certifications, or deposit checks.",
  },
  {
    value: "recruiter_impersonation",
    title: "Recruiter Impersonation",
    desc: "Someone posing as a real recruiter using a personal/fake account.",
  },
  {
    value: "company_impersonation",
    title: "Company Impersonation",
    desc: "Fraudsters using a legitimate brand name without authorization.",
  },
  {
    value: "suspicious_domain",
    title: "Lookalike / Suspicious Domain",
    desc: "Typo-squatted email domain mimicking an official employer.",
  },
  {
    value: "fraudulent_website",
    title: "Fraudulent Onboarding Portal",
    desc: "Phishing site collecting SSN, banking, or passport info.",
  },
  {
    value: "suspicious_interview",
    title: "Suspicious Interview Process",
    desc: "Text-only chat interview (Telegram/Signal) followed by instant offer.",
  },
  {
    value: "duplicate_document",
    title: "Duplicate / Recycled Offer Template",
    desc: "Identical offer text issued across unrelated candidates.",
  },
  {
    value: "other",
    title: "Other Employment Fraud",
    desc: "Any other suspicious recruiting or onboarding activity.",
  },
] as const;

const STEPS = [
  { id: 0, label: "Report Type" },
  { id: 1, label: "Target Info" },
  { id: 2, label: "Description & Evidence" },
  { id: 3, label: "Privacy & Consent" },
  { id: 4, label: "Review & Submit" },
];

function FraudReportWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [reportType, setReportType] = useState<string>("fake_offer");
  const [companyName, setCompanyName] = useState(
    searchParams.get("company") ?? ""
  );
  const [recruiterName, setRecruiterName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [emailDomain, setEmailDomain] = useState(
    searchParams.get("domain") ?? ""
  );
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [incidentDate, setIncidentDate] = useState("");

  const [description, setDescription] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState("");
  const [emailHeaders, setEmailHeaders] = useState("");
  const [attachmentNames, setAttachmentNames] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");

  const [isAnonymous, setIsAnonymous] = useState(false);
  const [consentToShare, setConsentToShare] = useState(true);

  const validateCurrentStep = (): boolean => {
    if (step === 1) {
      if (websiteUrl.trim()) {
        try {
          new URL(websiteUrl.trim());
        } catch {
          toast.error(
            "Invalid Website URL",
            "Include https:// or http:// for the suspicious portal URL."
          );
          return false;
        }
      }
    }
    if (step === 2) {
      if (description.trim().length < 20) {
        toast.error(
          "Description too short",
          "Please provide at least 20 characters describing what happened."
        );
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleBack = () => {
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSubmit = async () => {
    if (description.trim().length < 20) {
      toast.error(
        "Description required",
        "Provide at least 20 characters in Step 3."
      );
      setStep(2);
      return;
    }

    setSubmitting(true);
    try {
      const parsedUrls = evidenceUrls
        .split(/[\n,]+/)
        .map((u) => u.trim())
        .filter(Boolean);
      const parsedAttachments = attachmentNames
        .split(/[\n,]+/)
        .map((a) => a.trim())
        .filter(Boolean);

      const hasEvidence =
        parsedUrls.length > 0 ||
        parsedAttachments.length > 0 ||
        requestedAmount.trim() ||
        paymentMethod.trim() ||
        emailHeaders.trim() ||
        additionalNotes.trim();

      const payload = {
        reportType,
        companyName: companyName.trim() || undefined,
        recruiterName: recruiterName.trim() || undefined,
        contactInfo: contactInfo.trim() || undefined,
        emailDomain: emailDomain.trim().toLowerCase() || undefined,
        websiteUrl: websiteUrl.trim() || undefined,
        incidentDate: incidentDate.trim() || undefined,
        description: description.trim(),
        isAnonymous,
        consentToShare,
        ...(hasEvidence
          ? {
              evidence: {
                ...(parsedUrls.length > 0 ? { urls: parsedUrls } : {}),
                ...(parsedAttachments.length > 0
                  ? { attachmentNames: parsedAttachments }
                  : {}),
                ...(requestedAmount.trim()
                  ? { requestedAmount: requestedAmount.trim() }
                  : {}),
                ...(paymentMethod.trim()
                  ? { paymentMethod: paymentMethod.trim() }
                  : {}),
                ...(emailHeaders.trim()
                  ? { emailHeaders: emailHeaders.trim() }
                  : {}),
                ...(additionalNotes.trim()
                  ? { additionalNotes: additionalNotes.trim() }
                  : {}),
              },
            }
          : {}),
      };

      const res = await fetch("/api/fraud-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to submit fraud report."
        );
      }

      toast.success(
        "Fraud report submitted",
        "Trust & Safety has received your report and logged an audit trail."
      );
      router.push(`/fraud-reports/${json.data.report.id}`);
    } catch (err) {
      toast.error(
        "Submission failed",
        err instanceof Error ? err.message : "Could not submit report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = ((step + 1) / STEPS.length) * 100;
  const selectedTypeMeta = REPORT_TYPES.find((t) => t.value === reportType);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/fraud-reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-offwhite/65 transition-colors hover:text-cyan"
        >
          <ArrowLeftIcon size={14} />
          <span>Back to Fraud Reports</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
          Submit Fraud Intelligence Report
        </h1>
        <p className="mt-1 text-sm text-offwhite/65">
          Help protect job seekers by reporting suspicious offers, impersonated recruiters, or lookalike domains.
        </p>
      </div>

      {/* Stepper Header */}
      <Card padding="sm">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {STEPS.map((s) => {
              const active = s.id === step;
              const completed = s.id < step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => s.id < step && setStep(s.id)}
                  disabled={s.id > step}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    active
                      ? "bg-cyan/15 text-cyan border border-cyan/35"
                      : completed
                        ? "text-emerald cursor-pointer hover:bg-emerald/10"
                        : "text-offwhite/40 cursor-not-allowed"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px]",
                      active
                        ? "bg-cyan text-obsidian font-bold"
                        : completed
                          ? "bg-emerald/20 text-emerald"
                          : "bg-slate text-offwhite/50"
                    )}
                  >
                    {completed ? "✓" : s.id + 1}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              );
            })}
          </div>
          <ProgressBar value={progressPct} color="cyan" size="sm" />
        </div>
      </Card>

      {/* Step Panels */}
      <Card>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, x: -12 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="space-y-6"
          >
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-offwhite">
                    Step 1: Select Incident Category
                  </h2>
                  <p className="text-xs text-offwhite/60">
                    Choose the threat classification that best describes what you encountered.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {REPORT_TYPES.map((item) => {
                    const selected = reportType === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setReportType(item.value)}
                        className={cn(
                          "rounded-xl border p-4 text-left transition-all cursor-pointer",
                          selected
                            ? "border-cyan bg-cyan/12 shadow-[0_0_20px_rgba(24,213,229,0.16)]"
                            : "border-offwhite/12 bg-navy/60 hover:border-offwhite/30"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <ShieldAlertIcon
                            size={18}
                            className={selected ? "text-cyan" : "text-amber/80"}
                          />
                          {selected && (
                            <Badge variant="active" size="sm">
                              Selected
                            </Badge>
                          )}
                        </div>
                        <p className="mt-3 text-sm font-semibold text-offwhite">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-offwhite/60">
                          {item.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-offwhite">
                    Step 2: Target Organization & Sender Info
                  </h2>
                  <p className="text-xs text-offwhite/60">
                    Provide any details from the offer email, website, or recruiter profile.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Impersonated or Target Company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. NovaTech Solutions"
                  />
                  <Input
                    label="Recruiter / Sender Name"
                    value={recruiterName}
                    onChange={(e) => setRecruiterName(e.target.value)}
                    placeholder="e.g. Julian Mercer"
                  />
                  <Input
                    label="Sender Email Domain"
                    value={emailDomain}
                    onChange={(e) => setEmailDomain(e.target.value)}
                    placeholder="e.g. novatech-careers-hr.com or gmail.com"
                  />
                  <Input
                    label="Contact Email or Phone Used"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="e.g. hr.onboarding@gmail.com"
                  />
                  <Input
                    label="Suspicious Website / Portal URL"
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://suspicious-portal.example.com"
                  />
                  <Input
                    label="Incident Date"
                    type="date"
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-offwhite">
                    Step 3: Incident Description & Evidence
                  </h2>
                  <p className="text-xs text-offwhite/60">
                    Describe the timeline, red flags, and any requested fees or suspicious links.
                  </p>
                </div>

                <Textarea
                  label="Incident Description"
                  required
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe how you were contacted, what was promised or requested, and why it appeared fraudulent (minimum 20 characters)..."
                  helperText={`${description.trim().length} / 20 minimum characters`}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Requested Payment Amount (if any)"
                    value={requestedAmount}
                    onChange={(e) => setRequestedAmount(e.target.value)}
                    placeholder="e.g. $1,450 USD"
                  />
                  <Input
                    label="Requested Payment Method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    placeholder="e.g. Wire transfer, Zelle, Crypto, Gift Cards"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Related URLs (comma-separated)"
                    value={evidenceUrls}
                    onChange={(e) => setEvidenceUrls(e.target.value)}
                    placeholder="https://portal.example.com"
                  />
                  <Input
                    label="Attachment Filenames (comma-separated)"
                    value={attachmentNames}
                    onChange={(e) => setAttachmentNames(e.target.value)}
                    placeholder="Offer_Letter_URGENT.pdf"
                  />
                </div>

                <Textarea
                  label="Email Headers (optional)"
                  rows={3}
                  value={emailHeaders}
                  onChange={(e) => setEmailHeaders(e.target.value)}
                  placeholder="Paste SPF/DKIM/DMARC headers if available..."
                />

                <Textarea
                  label="Additional Notes (optional)"
                  rows={3}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="Any extra context, timeline details, or red flags..."
                />
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-offwhite">
                    Step 4: Privacy & Intelligence Sharing Consent
                  </h2>
                  <p className="text-xs text-offwhite/60">
                    Control how your identity and threat indicators are handled by OfferTrust Trust & Safety.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="flex items-start gap-3 rounded-xl border border-offwhite/12 bg-navy/60 p-4 cursor-pointer hover:border-cyan/35">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#18D5E5]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-offwhite">
                        Submit Anonymously
                      </p>
                      <p className="mt-0.5 text-xs text-offwhite/65">
                        Mask your identity from external brand security partners and display only redacted threat patterns.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-offwhite/12 bg-navy/60 p-4 cursor-pointer hover:border-cyan/35">
                    <input
                      type="checkbox"
                      checked={consentToShare}
                      onChange={(e) => setConsentToShare(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#18D5E5]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-offwhite">
                        Share Confirmed Threat Indicators
                      </p>
                      <p className="mt-0.5 text-xs text-offwhite/65">
                        Once confirmed by Trust & Safety, allow lookalike domains and scam patterns (never your personal info) to warn other candidates.
                      </p>
                    </div>
                  </label>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-cyan/25 bg-cyan/[0.06] p-4 text-xs text-offwhite/75">
                  <LockIcon size={16} className="mt-0.5 shrink-0 text-cyan" />
                  <p>
                    Unconfirmed reports are never published as accusations. All submissions undergo admin verification before updating the Trust Network.
                  </p>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-offwhite">
                    Step 5: Review & Submit Report
                  </h2>
                  <p className="text-xs text-offwhite/60">
                    Verify all details before logging this report to Trust & Safety.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 rounded-xl border border-offwhite/12 bg-navy/60 p-5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
                      Category
                    </p>
                    <p className="mt-1 text-sm font-semibold text-cyan">
                      {selectedTypeMeta?.title}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
                      Target Organization
                    </p>
                    <p className="mt-1 text-sm font-semibold text-offwhite">
                      {companyName.trim() || "Not specified"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
                      Recruiter / Contact
                    </p>
                    <p className="mt-1 text-sm text-offwhite/85">
                      {recruiterName.trim() || "—"} {contactInfo.trim() ? `(${contactInfo.trim()})` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
                      Email Domain
                    </p>
                    <p className="mt-1 font-mono text-sm text-offwhite/85">
                      {emailDomain.trim() || "—"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
                      Description
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-offwhite/80">
                      {description.trim()}
                    </p>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2 border-t border-offwhite/10">
                    <Badge variant={isAnonymous ? "active" : "neutral"} size="sm">
                      {isAnonymous ? "Anonymous Submission" : "Attributed to Your Account"}
                    </Badge>
                    <Badge variant={consentToShare ? "verified" : "neutral"} size="sm">
                      {consentToShare ? "Confirmed Indicators Shared" : "Private Investigation Only"}
                    </Badge>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Wizard Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-offwhite/10 pt-5">
          <Button
            variant="ghost"
            disabled={step === 0 || submitting}
            onClick={handleBack}
            icon={<ArrowLeftIcon size={15} />}
          >
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              variant="primary"
              onClick={handleNext}
              icon={<ArrowRightIcon size={15} />}
              iconPosition="right"
            >
              Continue
            </Button>
          ) : (
            <Button
              variant="primary"
              loading={submitting}
              onClick={handleSubmit}
              icon={<ShieldCheckIcon size={16} />}
            >
              Submit Fraud Report
            </Button>
          )}
        </div>
      </Card>

      <div className="flex items-center gap-2 text-xs text-offwhite/45">
        <CheckCircleIcon size={14} className="text-emerald" />
        <span>All submissions are cryptographically timestamped in the OfferTrust audit log.</span>
      </div>
    </div>
  );
}

export default function NewFraudReportPage() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="card" count={2} />}>
      <FraudReportWizardContent />
    </Suspense>
  );
}
