"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  BarChartIcon,
  DollarSignIcon,
  EyeOffIcon,
  LockIcon,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";

export function CompensationSection() {
  const [shareAnonymizedComp, setShareAnonymizedComp] = useState(false);

  return (
    <section
      aria-labelledby="compensation-heading"
      className="relative border-t border-[#19283C] bg-[#0B1220] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Interactive Consent Preview Card */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <Card accent="emerald" padding="lg" className="relative overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-[#19283C] pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#32D583]/35 bg-[#32D583]/12 text-[#32D583]">
                    <LockIcon size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#EAF0F8]">
                      Privacy-by-Default Consent Control
                    </p>
                    <p className="font-mono text-[11px] text-[#EAF0F8]/55">
                      INTERACTIVE CONSENT PREVIEW
                    </p>
                  </div>
                </div>
                <Badge
                  variant={shareAnonymizedComp ? "verified" : "neutral"}
                  size="sm"
                  dot
                >
                  {shareAnonymizedComp ? "Opted In" : "Private (Default)"}
                </Badge>
              </div>

              {/* Interactive Toggle */}
              <div className="mt-5 rounded-xl border border-[#19283C] bg-[#080D18]/80 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#EAF0F8]">
                      Contribute anonymized compensation band
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#EAF0F8]/65">
                      Strips candidate name, email, recruiter, and exact offer
                      dates. Publishes only role, level, region, and verified
                      salary band once threshold k-anonymity is met.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={shareAnonymizedComp}
                    aria-label="Toggle anonymized compensation contribution preview"
                    onClick={() => setShareAnonymizedComp((prev) => !prev)}
                    className={cn(
                      "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]",
                      shareAnonymizedComp
                        ? "border-[#32D583]/70 bg-[#32D583]"
                        : "border-[#19283C] bg-[#19283C]"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-5 w-5 rounded-full bg-[#080D18] shadow transition-transform",
                        shareAnonymizedComp ? "translate-x-6" : "translate-x-1"
                      )}
                    />
                  </button>
                </div>

                {/* Live Payload Preview */}
                <div className="mt-4 rounded-lg border border-[#19283C]/90 bg-[#0B1220] p-3 font-mono text-xs">
                  <p className="text-[10px] uppercase tracking-wider text-[#EAF0F8]/45">
                    Payload Preview
                  </p>
                  {shareAnonymizedComp ? (
                    <pre className="mt-2 overflow-x-auto text-[#32D583]">
{`{
  "role": "Senior Software Engineer",
  "location": "Remote (US)",
  "baseSalary": "$185,000",
  "verifiedOffer": true,
  "candidateIdentity": "[REDACTED]"
}`}
                    </pre>
                  ) : (
                    <div className="mt-2 flex items-center gap-2 text-[#EAF0F8]/65">
                      <EyeOffIcon size={15} className="shrink-0 text-[#18D5E5]" />
                      <span>
                        Zero compensation data leaves your private verification vault.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Mini Benchmark Strip */}
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#19283C] bg-[#080D18]/65 p-3">
                  <p className="font-mono text-[10px] uppercase text-[#EAF0F8]/50">
                    P25 Band
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#EAF0F8]">
                    $158k
                  </p>
                </div>
                <div className="rounded-xl border border-[#32D583]/30 bg-[#32D583]/[0.07] p-3">
                  <p className="font-mono text-[10px] uppercase text-[#32D583]">
                    Median Verified
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#EAF0F8]">
                    $184k
                  </p>
                </div>
                <div className="rounded-xl border border-[#19283C] bg-[#080D18]/65 p-3">
                  <p className="font-mono text-[10px] uppercase text-[#EAF0F8]/50">
                    P75 Band
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#EAF0F8]">
                    $212k
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Copy */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <Badge variant="verified" size="md" dot>
              Verified Compensation Intelligence
            </Badge>
            <h2
              id="compensation-heading"
              className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
            >
              Benchmark real offers with privacy by default
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#EAF0F8]/70">
              Fake job offers often dangle inflated salaries to lure candidates
              into paying upfront fees or sharing sensitive identity documents.
              OfferTrust pairs verified offer benchmarks with explicit, revocable
              opt-in consent.
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-start gap-3">
                <BarChartIcon size={18} className="mt-0.5 shrink-0 text-[#32D583]" />
                <p className="text-sm text-[#EAF0F8]/75">
                  <strong className="text-[#EAF0F8]">Anomaly detection:</strong>{" "}
                  Compare offered base, equity, and sign-on terms against verified
                  market percentiles for the same role and region.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <DollarSignIcon size={18} className="mt-0.5 shrink-0 text-[#18D5E5]" />
                <p className="text-sm text-[#EAF0F8]/75">
                  <strong className="text-[#EAF0F8]">Granular opt-in only:</strong>{" "}
                  Your offer never enters compensation aggregates unless you
                  explicitly grant consent—and you can revoke it anytime.
                </p>
              </div>
            </div>

            <div className="mt-8">
              <Link
                href="/compensation"
                className="inline-flex h-11 items-center gap-2.5 rounded-xl bg-[#32D583] px-5 text-sm font-semibold text-[#080D18] shadow-[0_0_22px_rgba(50,213,131,0.28)] transition-all hover:bg-[#32D583]/90"
              >
                <span>Explore Compensation Insights</span>
                <ArrowRightIcon size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
