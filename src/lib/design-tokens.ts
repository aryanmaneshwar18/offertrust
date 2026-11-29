/**
 * OfferTrust Design System Tokens
 * Visual Identity: "Recruitment Trust Intelligence Network"
 * Aesthetic: Cybersecurity meets premium fintech
 */

export const colors = {
  obsidian: "#080D18",
  navy: "#101B2D",
  slate: "#19283C",
  cyan: "#18D5E5",
  emerald: "#32D583",
  amber: "#F5B942",
  coral: "#F36B72",
  offwhite: "#EAF0F8",
} as const;

export const semanticColors = {
  background: {
    primary: colors.obsidian,
    surface: colors.navy,
    elevated: colors.slate,
    glass: "rgba(16, 27, 45, 0.72)",
    glassElevated: "rgba(25, 40, 60, 0.82)",
    overlay: "rgba(8, 13, 24, 0.78)",
  },
  text: {
    primary: colors.offwhite,
    secondary: "#A9B8CE",
    muted: "#6F829E",
    inverse: colors.obsidian,
  },
  border: {
    subtle: "rgba(234, 240, 248, 0.08)",
    default: "rgba(234, 240, 248, 0.14)",
    strong: "rgba(234, 240, 248, 0.24)",
    accent: "rgba(24, 213, 229, 0.42)",
  },
  status: {
    verified: colors.emerald,
    active: colors.cyan,
    pending: colors.amber,
    suspicious: colors.coral,
    neutral: "#8899B2",
  },
} as const;

export const typography = {
  fontFamily: {
    sans: "var(--font-geist-sans), ui-sans-serif, system-ui, -apple-system, sans-serif",
    mono: "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  fontSize: {
    xs: ["0.75rem", { lineHeight: "1rem", letterSpacing: "0.02em" }],
    sm: ["0.875rem", { lineHeight: "1.25rem", letterSpacing: "0.01em" }],
    base: ["1rem", { lineHeight: "1.5rem", letterSpacing: "0em" }],
    lg: ["1.125rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em" }],
    xl: ["1.25rem", { lineHeight: "1.75rem", letterSpacing: "-0.015em" }],
    "2xl": ["1.5rem", { lineHeight: "2rem", letterSpacing: "-0.02em" }],
    "3xl": ["1.875rem", { lineHeight: "2.25rem", letterSpacing: "-0.025em" }],
  },
} as const;

export const spacing = {
  px: "1px",
  0: "0rem",
  1: "0.25rem",
  2: "0.5rem",
  3: "0.75rem",
  4: "1rem",
  5: "1.25rem",
  6: "1.5rem",
  8: "2rem",
  10: "2.5rem",
  12: "3rem",
  16: "4rem",
} as const;

export const radii = {
  sm: "0.375rem",
  md: "0.5rem",
  lg: "0.75rem",
  xl: "1rem",
  "2xl": "1.25rem",
  full: "9999px",
} as const;

export const shadows = {
  surface: "0 8px 32px rgba(4, 8, 16, 0.45)",
  elevated: "0 20px 50px rgba(3, 6, 14, 0.65)",
  glowCyan: "0 0 24px rgba(24, 213, 229, 0.25), 0 0 6px rgba(24, 213, 229, 0.18)",
  glowEmerald: "0 0 24px rgba(50, 213, 131, 0.24), 0 0 6px rgba(50, 213, 131, 0.16)",
  glowAmber: "0 0 24px rgba(245, 185, 66, 0.24), 0 0 6px rgba(245, 185, 66, 0.16)",
  glowCoral: "0 0 24px rgba(243, 107, 114, 0.26), 0 0 6px rgba(243, 107, 114, 0.18)",
} as const;

export const zIndex = {
  base: 0,
  dropdown: 20,
  sticky: 30,
  drawer: 40,
  modal: 50,
  toast: 60,
  tooltip: 70,
} as const;

export const motionTokens = {
  duration: {
    fast: 0.14,
    normal: 0.22,
    slow: 0.36,
  },
  ease: {
    standard: [0.22, 1, 0.36, 1] as const,
    snappy: [0.16, 1, 0.3, 1] as const,
  },
  spring: {
    tactile: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 },
    panel: { type: "spring" as const, stiffness: 320, damping: 30, mass: 0.9 },
  },
} as const;

export const designTokens = {
  colors,
  semanticColors,
  typography,
  spacing,
  radii,
  shadows,
  zIndex,
  motion: motionTokens,
} as const;

export type DesignTokens = typeof designTokens;
export type BrandColor = keyof typeof colors;
export type TrustStatus = keyof typeof semanticColors.status;
