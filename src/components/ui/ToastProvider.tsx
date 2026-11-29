"use client";

import * as React from "react";
import { AnimatePresence } from "framer-motion";
import { Toast, type ToastItem, type ToastType } from "./Toast";

export interface ToastInput {
  type?: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  toast: (input: ToastInput) => string;
  success: (title: string, description?: string, duration?: number) => string;
  error: (title: string, description?: string, duration?: number) => string;
  warning: (title: string, description?: string, duration?: number) => string;
  info: (title: string, description?: string, duration?: number) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export interface ToastProviderProps {
  children: React.ReactNode;
  defaultDuration?: number;
  maxToasts?: number;
}

export function ToastProvider({
  children,
  defaultDuration = 4500,
  maxToasts = 5,
}: ToastProviderProps) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Map<string, number>>(new Map());

  const dismiss = React.useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clear = React.useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
    setToasts([]);
  }, []);

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const toast = React.useCallback(
    ({ type = "info", title, description, duration = defaultDuration }: ToastInput) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => {
        const next = [...prev, { id, type, title, description, duration }];
        if (next.length > maxToasts) {
          const removed = next.slice(0, next.length - maxToasts);
          removed.forEach((r) => {
            const t = timersRef.current.get(r.id);
            if (t !== undefined) {
              window.clearTimeout(t);
              timersRef.current.delete(r.id);
            }
          });
          return next.slice(next.length - maxToasts);
        }
        return next;
      });

      if (duration > 0) {
        const timer = window.setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [defaultDuration, maxToasts, dismiss]
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({
      toasts,
      toast,
      success: (title, description, duration) =>
        toast({ type: "success", title, description, duration }),
      error: (title, description, duration) =>
        toast({ type: "error", title, description, duration }),
      warning: (title, description, duration) =>
        toast({ type: "warning", title, description, duration }),
      info: (title, description, duration) =>
        toast({ type: "info", title, description, duration }),
      dismiss,
      clear,
    }),
    [toasts, toast, dismiss, clear]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 p-2 sm:bottom-6 sm:right-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => (
            <Toast key={item.id} toast={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
