import { LoadingSkeleton } from "@/components/ui";
import { ShieldCheckIcon } from "@/components/layout/Icons";

export default function GlobalLoading() {
  return (
    <div
      role="status"
      aria-label="Loading OfferTrust"
      className="flex min-h-screen flex-col items-center justify-center bg-[#080D18] px-4 py-16 text-[#EAF0F8]"
    >
      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#18D5E5]/40 bg-[#101B2D] text-[#18D5E5] shadow-[0_0_24px_rgba(24,213,229,0.22)]">
            <ShieldCheckIcon size={22} />
          </span>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#18D5E5]">
            Initializing Trust Telemetry…
          </p>
        </div>

        <LoadingSkeleton variant="card" count={1} />
      </div>
    </div>
  );
}
