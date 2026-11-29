"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, Card } from "@/components/ui";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  RefreshIcon,
} from "@/components/layout/Icons";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("OfferTrust runtime error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080D18] gradient-mesh px-4 py-16 text-[#EAF0F8]">
      <Card accent="coral" padding="lg" className="w-full max-w-lg text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F36B72]/40 bg-[#F36B72]/12 text-[#F36B72]">
          <AlertTriangleIcon size={26} />
        </div>

        <p className="mt-4 font-mono text-xs uppercase tracking-widest text-[#F36B72]">
          Verification Stream Interrupted
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#EAF0F8]">
          Something went wrong
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#EAF0F8]/70">
          An unexpected application error occurred while rendering this view.
          Your session and documents remain safe.
        </p>

        {error.digest && (
          <p className="mt-3 rounded-lg border border-[#19283C] bg-[#080D18]/80 px-3 py-1.5 font-mono text-xs text-[#EAF0F8]/55">
            Reference Digest: {error.digest}
          </p>
        )}

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            variant="danger"
            onClick={reset}
            icon={<RefreshIcon size={16} />}
          >
            Retry View
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#19283C] bg-[#101B2D] px-4 text-sm font-medium text-[#EAF0F8] transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
          >
            <ArrowLeftIcon size={16} />
            <span>Back to Home</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
