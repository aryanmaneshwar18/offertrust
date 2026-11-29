"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { InteractiveBackground } from "@/components/layout/InteractiveBackground";

export interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <ThemeProvider>
        <InteractiveBackground />
        <ToastProvider>
          <div className="relative z-10 min-h-full">{children}</div>
        </ToastProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
