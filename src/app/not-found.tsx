import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Badge, Card } from "@/components/ui";
import {
  ArrowLeftIcon,
  ScanIcon,
  ShieldAlertIcon,
} from "@/components/layout/Icons";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080D18] text-[#EAF0F8]">
      <Navbar />
      <main className="relative flex flex-1 items-center justify-center overflow-hidden gradient-mesh px-4 pt-24 pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-60"
        />
        <Card accent="cyan" padding="lg" className="relative w-full max-w-lg text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#18D5E5]/35 bg-[#18D5E5]/10 text-[#18D5E5]">
            <ShieldAlertIcon size={26} />
          </div>

          <div className="mt-4 flex justify-center">
            <Badge variant="active" size="sm" dot>
              HTTP 404 • ROUTE NOT FOUND
            </Badge>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8]">
            Trust Node Not Located
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#EAF0F8]/70">
            The requested route or intelligence record does not exist or may have
            been moved. Return to the main network or launch a new offer check.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D] px-5 text-sm font-medium text-[#EAF0F8] transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
            >
              <ArrowLeftIcon size={16} />
              <span>Return Home</span>
            </Link>
            <Link
              href="/verify"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#18D5E5] px-5 text-sm font-semibold text-[#080D18] shadow-[0_0_20px_rgba(24,213,229,0.28)] transition-all hover:bg-[#18D5E5]/90"
            >
              <ScanIcon size={16} />
              <span>Verify an Offer</span>
            </Link>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
