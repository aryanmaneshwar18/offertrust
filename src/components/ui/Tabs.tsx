"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
  content?: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (tabId: string) => void;
  layoutId?: string;
  variant?: "pill" | "underline";
  className?: string;
  panelClassName?: string;
}

export function Tabs({
  items,
  value,
  defaultValue,
  onChange,
  layoutId,
  variant = "pill",
  className,
  panelClassName,
}: TabsProps) {
  const prefersReducedMotion = useReducedMotion();
  const generatedId = React.useId();
  const activeLayoutId = layoutId ?? `offertrust-tabs-${generatedId}`;

  const firstEnabled = items.find((item) => !item.disabled)?.id ?? items[0]?.id ?? "";
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? firstEnabled);
  const activeTabId = value !== undefined ? value : internalValue;
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const selectTab = (id: string) => {
    if (value === undefined) {
      setInternalValue(id);
    }
    onChange?.(id);
  };

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const enabledIndices = items
      .map((item, idx) => (!item.disabled ? idx : -1))
      .filter((idx) => idx !== -1);
    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(index);
    let targetIndex: number | undefined;

    if (event.key === "ArrowRight") {
      targetIndex = enabledIndices[(currentPos + 1) % enabledIndices.length];
    } else if (event.key === "ArrowLeft") {
      targetIndex =
        enabledIndices[(currentPos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (event.key === "Home") {
      targetIndex = enabledIndices[0];
    } else if (event.key === "End") {
      targetIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (targetIndex !== undefined) {
      event.preventDefault();
      const targetItem = items[targetIndex];
      selectTab(targetItem.id);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  const activeItem = items.find((item) => item.id === activeTabId);

  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        aria-orientation="horizontal"
        className={cn(
          "inline-flex flex-wrap items-center gap-1",
          variant === "pill"
            ? "rounded-xl bg-navy/85 p-1 border border-offwhite/10"
            : "w-full border-b border-offwhite/10 gap-2"
        )}
      >
        {items.map((item, index) => {
          const isActive = item.id === activeTabId;
          const tabId = `${generatedId}-tab-${item.id}`;
          const panelId = `${generatedId}-panel-${item.id}`;

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={isActive ? 0 : -1}
              disabled={item.disabled}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={cn(
                "relative inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded-lg",
                "disabled:opacity-45 disabled:cursor-not-allowed",
                variant === "pill" ? "rounded-lg" : "pb-3 rounded-t-lg",
                isActive ? "text-offwhite" : "text-offwhite/60 hover:text-offwhite/85"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId={activeLayoutId}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 34 }
                  }
                  className={cn(
                    "absolute inset-0",
                    variant === "pill"
                      ? "rounded-lg bg-slate border border-cyan/35 shadow-[0_0_16px_rgba(24,213,229,0.16)]"
                      : "border-b-2 border-cyan rounded-none"
                  )}
                  aria-hidden="true"
                />
              )}

              <span className="relative z-10 inline-flex items-center gap-2">
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[11px] font-mono leading-none",
                      isActive ? "bg-cyan/20 text-cyan" : "bg-offwhite/10 text-offwhite/65"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {activeItem?.content !== undefined && (
        <div
          id={`${generatedId}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${generatedId}-tab-${activeItem.id}`}
          tabIndex={0}
          className={cn("mt-4 focus:outline-none", panelClassName)}
        >
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
