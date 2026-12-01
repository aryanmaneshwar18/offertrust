import Link from "next/link";
import { Badge } from "@/components/ui";
import { ShieldCheckIcon } from "@/components/layout/Icons";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Verify an Offer", href: "/verify" },
      { label: "Trust Network", href: "/trust-network" },
      { label: "Organizations", href: "/organizations" },
      { label: "Compensation Benchmarks", href: "/compensation" },
      { label: "Threat Intelligence", href: "/fraud-reports" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "How It Works", href: "/how-it-works" },
      { label: "Security Architecture", href: "/security" },
      { label: "Submit Fraud Evidence", href: "/fraud-reports/new" },
      { label: "Workspace Dashboard", href: "/dashboard" },
    ],
  },
  {
    title: "Legal & Governance",
    links: [
      { label: "Privacy by Default", href: "/security#privacy-by-default" },
      { label: "Moderation & Appeals", href: "/how-it-works#appeals" },
      { label: "Audit & Verification Policy", href: "/security#audit-trail" },
      { label: "Consent Controls", href: "/consent" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[#19283C] bg-[#060A13] text-[#EAF0F8]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand & Demo Platform Notice */}
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#18D5E5]/35 bg-[#101B2D] text-[#18D5E5]">
                <ShieldCheckIcon size={19} />
              </span>
              <span className="text-lg font-bold tracking-tight text-[#EAF0F8]">
                Offer<span className="text-[#18D5E5]">Trust</span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#EAF0F8]/65">
              Recruitment Trust Intelligence Network for verifying offer
              letters, validating corporate recruiter authorization, and
              defending candidates against hiring fraud.
            </p>

            <div className="mt-5 rounded-xl border border-[#F5B942]/30 bg-[#F5B942]/[0.06] p-3.5">
              <div className="flex items-center gap-2">
                <Badge variant="pending" size="sm" dot>
                  Demo Platform
                </Badge>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5B942]">
                  Evaluation Environment
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#EAF0F8]/70">
                OfferTrust is running as a demonstration intelligence platform.
                Sample metrics, organizations, and threat reports illustrate the
                end-to-end verification and governance architecture.
              </p>
            </div>
          </div>

          {/* Link Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#EAF0F8]/85">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-sm text-[#EAF0F8]/60 transition-colors hover:text-[#18D5E5]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#19283C] pt-6 text-xs text-[#EAF0F8]/50 sm:flex-row sm:items-center">
          <p>
            © 2026 OfferTrust Security. Demo Platform —{" "}
            <Link href="/security" className="underline hover:text-[#18D5E5]">
              Privacy Policy &amp; Security
            </Link>
          </p>
          <p className="font-mono text-[11px] text-[#EAF0F8]/45">
            SHA-256 INTEGRITY • ZERO-TRUST SESSION ARCHITECTURE
          </p>
        </div>
      </div>
    </footer>
  );
}
