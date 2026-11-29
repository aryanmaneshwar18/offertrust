"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Badge, Card, ProgressBar } from "@/components/ui";
import {
  ActivityIcon,
  BuildingIcon,
  CheckCircleIcon,
  DatabaseIcon,
  FileCheckIcon,
  FileTextIcon,
  FingerprintIcon,
  MailIcon,
  ScanIcon,
  ShieldCheckIcon,
  type IconProps,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";

interface PipelineStage {
  id: number;
  name: string;
  code: string;
  category: "Intake" | "Identity" | "Forensics" | "Output";
  latency: string;
  weight: number;
  summary: string;
  checks: string[];
  icon: React.ComponentType<IconProps>;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 1,
    name: "File Validation",
    code: "STG-01",
    category: "Intake",
    latency: "12 ms",
    weight: 10,
    summary:
      "Inspects magic bytes, MIME signatures, file size limits, and strips unsafe active PDF scripts before parsing.",
    checks: ["Magic byte verification", "Polyglot payload guard", "Size & page bounds"],
    icon: ShieldCheckIcon,
  },
  {
    id: 2,
    name: "Document Ingestion",
    code: "STG-02",
    category: "Intake",
    latency: "18 ms",
    weight: 20,
    summary:
      "Generates an immutable SHA-256 cryptographic digest and creates a privacy-scoped verification session record.",
    checks: ["SHA-256 fingerprinting", "Encrypted session binding", "Metadata snapshot"],
    icon: FingerprintIcon,
  },
  {
    id: 3,
    name: "Text Extraction",
    code: "STG-03",
    category: "Intake",
    latency: "94 ms",
    weight: 30,
    summary:
      "Extracts structured text blocks, embedded hyperlinks, fonts, and PDF producer metadata from the offer document.",
    checks: ["PDF object stream parse", "Embedded link extraction", "Producer & font audit"],
    icon: FileTextIcon,
  },
  {
    id: 4,
    name: "Entity Extraction",
    code: "STG-04",
    category: "Identity",
    latency: "65 ms",
    weight: 40,
    summary:
      "Identifies claimed company names, recruiter identities, compensation figures, start dates, and signatory blocks.",
    checks: ["Company & EIN markers", "Recruiter contact extraction", "Compensation tuple parse"],
    icon: ScanIcon,
  },
  {
    id: 5,
    name: "Company Matching",
    code: "STG-05",
    category: "Identity",
    latency: "42 ms",
    weight: 50,
    summary:
      "Resolves extracted company entities against the OfferTrust verified employer registry and official corporate domains.",
    checks: ["Registry exact & fuzzy match", "Official domain mapping", "Authorization status"],
    icon: BuildingIcon,
  },
  {
    id: 6,
    name: "Email Analysis",
    code: "STG-06",
    category: "Identity",
    latency: "38 ms",
    weight: 60,
    summary:
      "Detects lookalike domains, free webmail recruiters, reply-to mismatches, and missing SPF/DKIM/DMARC alignment.",
    checks: ["Homoglyph & typosquat scan", "Freemail domain flagging", "SPF / DKIM / DMARC check"],
    icon: MailIcon,
  },
  {
    id: 7,
    name: "Duplicate Check",
    code: "STG-07",
    category: "Forensics",
    latency: "24 ms",
    weight: 70,
    summary:
      "Compares document hashes and structural boilerplate fingerprints against previously verified offers and known scam templates.",
    checks: ["Exact hash collision check", "Template similarity index", "Cross-report correlation"],
    icon: DatabaseIcon,
  },
  {
    id: 8,
    name: "Consistency Analysis",
    code: "STG-08",
    category: "Forensics",
    latency: "51 ms",
    weight: 80,
    summary:
      "Evaluates internal coherence across salary currency, advance-fee keywords, urgent wire clauses, and signatory timelines.",
    checks: ["Advance-fee scam heuristics", "Timeline & date coherence", "Jurisdiction & tax flags"],
    icon: ActivityIcon,
  },
  {
    id: 9,
    name: "Evidence Aggregation",
    code: "STG-09",
    category: "Output",
    latency: "15 ms",
    weight: 90,
    summary:
      "Combines deterministic forensic signals into a weighted confidence score without opaque black-box verdicts.",
    checks: ["Weighted signal matrix", "Severity classification", "Confidence calibration"],
    icon: CheckCircleIcon,
  },
  {
    id: 10,
    name: "Report Generation",
    code: "STG-10",
    category: "Output",
    latency: "22 ms",
    weight: 100,
    summary:
      "Produces an auditable, explainable Trust Report detailing every verified signal, warning indicator, and recommended action.",
    checks: ["Explainable evidence JSON", "Audit log append", "Candidate action playbook"],
    icon: FileCheckIcon,
  },
];

export function VerificationWorkflow() {
  const [selectedId, setSelectedId] = useState<number>(6);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const activeStage =
    PIPELINE_STAGES.find((s) => s.id === selectedId) ?? PIPELINE_STAGES[0];
  const ActiveIcon = activeStage.icon;

  return (
    <section
      aria-labelledby="pipeline-heading"
      className="relative overflow-hidden border-t border-[#19283C] bg-[#0B1220] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <Badge variant="active" size="md" dot>
              10-Stage Forensic Pipeline
            </Badge>
            <h2
              id="pipeline-heading"
              className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
            >
              Every document passes through ten deterministic inspection gates
            </h2>
            <p className="mt-3 text-base text-[#EAF0F8]/70">
              Hover or select any stage below to inspect the exact forensic checks,
              timing budget, and evidence produced during verification.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D]/80 px-4 py-2.5 font-mono text-xs text-[#18D5E5]">
            <span className="h-2 w-2 rounded-full bg-[#32D583]" />
            <span>AVG PIPELINE LATENCY: ~377 MS</span>
          </div>
        </div>

        {/* Interactive Pipeline Matrix + Detail Inspector */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 10 Stages Grid */}
          <div className="relative overflow-hidden rounded-2xl border border-[#19283C] bg-[#080D18]/90 p-4 sm:p-6 lg:col-span-8">
            {/* Animated horizontal/vertical scan line */}
            {!prefersReducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-[#18D5E5]/10 to-transparent animate-[scan-line_4.5s_linear_infinite]"
              />
            )}

            <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PIPELINE_STAGES.map((stage) => {
                const Icon = stage.icon;
                const isSelected = stage.id === activeStage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onMouseEnter={() => setSelectedId(stage.id)}
                    onFocus={() => setSelectedId(stage.id)}
                    onClick={() => setSelectedId(stage.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      "group relative flex items-center gap-3.5 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]",
                      isSelected
                        ? "border-[#18D5E5]/70 bg-[#101B2D] shadow-[0_0_24px_rgba(24,213,229,0.16)]"
                        : "border-[#19283C] bg-[#101B2D]/45 hover:border-[#18D5E5]/35 hover:bg-[#101B2D]/80"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                        isSelected
                          ? "border-[#18D5E5]/50 bg-[#18D5E5]/15 text-[#18D5E5]"
                          : "border-[#19283C] bg-[#080D18] text-[#EAF0F8]/60 group-hover:text-[#18D5E5]"
                      )}
                    >
                      <Icon size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#18D5E5]">
                          {stage.code} • {stage.category}
                        </span>
                        <span className="font-mono text-[10px] text-[#EAF0F8]/45">
                          {stage.latency}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[#EAF0F8]">
                        {stage.name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stage Inspector Panel */}
          <div className="lg:col-span-4">
            <Card accent="cyan" padding="lg" className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#18D5E5]">
                    {activeStage.code} / 10
                  </span>
                  <Badge variant="active" size="sm">
                    {activeStage.category}
                  </Badge>
                </div>

                <motion.div
                  key={activeStage.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#18D5E5]/40 bg-[#18D5E5]/12 text-[#18D5E5]">
                      <ActiveIcon size={21} />
                    </span>
                    <div>
                      <h3 className="text-xl font-bold text-[#EAF0F8]">
                        {activeStage.name}
                      </h3>
                      <p className="font-mono text-xs text-[#32D583]">
                        NOMINAL LATENCY: {activeStage.latency}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#EAF0F8]/75">
                    {activeStage.summary}
                  </p>

                  <div className="mt-6 space-y-2.5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAF0F8]/50">
                      Signals Evaluated
                    </p>
                    {activeStage.checks.map((check) => (
                      <div
                        key={check}
                        className="flex items-center gap-2.5 rounded-lg border border-[#19283C] bg-[#080D18]/75 px-3 py-2 text-xs text-[#EAF0F8]/85"
                      >
                        <CheckCircleIcon
                          size={14}
                          className="shrink-0 text-[#32D583]"
                        />
                        <span>{check}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </div>

              <div className="mt-6 border-t border-[#19283C] pt-4">
                <ProgressBar
                  value={activeStage.weight}
                  color="cyan"
                  size="sm"
                  label="Pipeline Progress"
                  showValue
                />
              </div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
