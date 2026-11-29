import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/landing/Footer";
import { VerificationWorkflow } from "@/components/landing/VerificationWorkflow";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  FileCheckIcon,
  FlagIcon,
  ScanIcon,
  ShieldCheckIcon,
  UploadIcon,
} from "@/components/layout/Icons";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "Step-by-step walkthrough of OfferTrust's 10-stage offer verification pipeline, evidence scoring, and responsible fraud review lifecycle.",
};

const WALKTHROUGH_PHASES = [
  {
    phase: "Phase 01",
    title: "Secure Intake & Cryptographic Hashing",
    icon: UploadIcon,
    accent: "cyan" as const,
    details: [
      "Upload PDF, DOCX, or paste offer text and email headers into a private verification session.",
      "File magic bytes and structural bounds are checked before parsing begins.",
      "A deterministic SHA-256 digest fingerprints the document for duplicate and tamper checks.",
    ],
  },
  {
    phase: "Phase 02",
    title: "Entity, Domain & Recruiter Correlation",
    icon: ScanIcon,
    accent: "amber" as const,
    details: [
      "Extracts claimed employer name, recruiter email address, compensation terms, and start dates.",
      "Cross-references the sender domain against verified corporate registries and DNS/MX signals.",
      "Detects homoglyph lookalike domains (e.g., acme-careers[.]co) and unverified freemail accounts.",
    ],
  },
  {
    phase: "Phase 03",
    title: "Explainable Trust Report & Action Guidance",
    icon: FileCheckIcon,
    accent: "emerald" as const,
    details: [
      "Produces a calibrated 0–100 trust score backed by concrete signal evidence.",
      "Highlights positive authentications alongside suspicious indicators such as advance-fee language.",
      "Provides clear next steps: confirm via official corporate directory or file redacted evidence.",
    ],
  },
];

const FAQ_ITEMS = [
  {
    question: "Does uploading an offer letter make it public?",
    answer:
      "No. Every verification is private by default. Neither the uploaded file, your name, nor your compensation terms are shared publicly or added to benchmarks unless you explicitly grant revocable consent.",
  },
  {
    question: "What makes a recruitment offer suspicious?",
    answer:
      "Common fraud signals include recruiter emails sent from free webmail or newly registered lookalike domains, requests for upfront hardware/training fees, check-cashing reimbursements, missing official company domain alignment, or templates matching known scam hashes.",
  },
  {
    question: "How are companies and recruiters verified?",
    answer:
      "Employers verify ownership of their official corporate domain and publish an authorized recruiter roster. When an offer arrives from an authorized recruiter on a verified domain, that correlation strengthens the trust score.",
  },
  {
    question: "Can a fraud report falsely accuse a legitimate company?",
    answer:
      "No. OfferTrust enforces a no-automatic-public-accusation policy. Reports enter a confidential triage queue where moderators distinguish the impersonating scammer domain from the legitimate brand being impersonated. Organizations also have a formal appeals workflow.",
  },
  {
    question: "How does OfferTrust compute its trust score?",
    answer:
      "The score combines deterministic checks across file integrity, company registry match, email domain alignment, duplicate template fingerprints, and semantic consistency heuristics. Every point adjustment is visible in the evidence breakdown.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080D18] text-[#EAF0F8]">
      <Navbar />

      <main className="flex-1 pt-24 pb-20">
        {/* Hero Header */}
        <section className="relative overflow-hidden gradient-mesh border-b border-[#19283C] py-16 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-60"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <Badge variant="active" size="md" dot>
                Technical Walkthrough
              </Badge>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#EAF0F8] sm:text-5xl">
                How OfferTrust verifies recruitment offers
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-[#EAF0F8]/75">
                Inspect the exact pipeline from encrypted document intake to
                explainable risk reports, recruiter validation, and moderated
                fraud intelligence.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/verify"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18D5E5] px-5 text-sm font-semibold text-[#080D18] shadow-[0_0_20px_rgba(24,213,229,0.28)] transition-all hover:bg-[#18D5E5]/90"
                >
                  <ShieldCheckIcon size={17} />
                  <span>Verify an Offer Now</span>
                  <ArrowRightIcon size={15} />
                </Link>
                <Link
                  href="/security"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D] px-5 text-sm font-medium text-[#EAF0F8]/85 transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
                >
                  <span>Review Security Architecture</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Three-Phase Walkthrough */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {WALKTHROUGH_PHASES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.phase} accent={item.accent} padding="lg">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#19283C] bg-[#080D18] text-[#18D5E5]">
                      <Icon size={20} />
                    </span>
                    <span className="font-mono text-xs uppercase tracking-wider text-[#EAF0F8]/55">
                      {item.phase}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-bold text-[#EAF0F8]">
                    {item.title}
                  </h2>
                  <ul className="mt-4 space-y-3">
                    {item.details.map((detail) => (
                      <li
                        key={detail}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-[#EAF0F8]/70"
                      >
                        <CheckCircleIcon
                          size={16}
                          className="mt-0.5 shrink-0 text-[#32D583]"
                        />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Interactive 10-Stage Pipeline */}
        <VerificationWorkflow />

        {/* Moderation & Appeals */}
        <section
          id="appeals"
          className="scroll-mt-24 border-t border-[#19283C] bg-[#080D18] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Card accent="amber" padding="lg">
              <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="flex items-center gap-2.5">
                    <FlagIcon size={18} className="text-[#F5B942]" />
                    <span className="font-mono text-xs uppercase tracking-wider text-[#F5B942]">
                      Fairness & Appeals Governance
                    </span>
                  </div>
                  <h2 className="mt-3 text-2xl font-bold text-[#EAF0F8]">
                    Due process for employers and threat reporters
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#EAF0F8]/75">
                    Fraud reports undergo manual corroboration before any threat
                    advisory is surfaced. Verified employers can contest
                    inaccurate attributions, submit updated DNS/recruiter proofs,
                    and track every resolution step in the immutable audit log.
                  </p>
                </div>
                <div className="flex flex-col gap-3 lg:col-span-4 lg:items-end">
                  <Link
                    href="/fraud-reports"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#F5B942]/45 bg-[#F5B942]/12 px-5 text-sm font-semibold text-[#F5B942] transition-colors hover:bg-[#F5B942]/20"
                  >
                    <span>Browse Threat Advisories</span>
                    <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-[#19283C] bg-[#0B1220] py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <Badge variant="neutral" size="sm">
                Frequently Asked Questions
              </Badge>
              <h2 className="mt-3 text-3xl font-bold text-[#EAF0F8]">
                Common questions about OfferTrust
              </h2>
            </div>

            <div className="mt-10 space-y-4">
              {FAQ_ITEMS.map((item) => (
                <Card key={item.question} padding="md" className="bg-[#101B2D]/70">
                  <h3 className="text-base font-semibold text-[#EAF0F8]">
                    {item.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#EAF0F8]/70">
                    {item.answer}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
