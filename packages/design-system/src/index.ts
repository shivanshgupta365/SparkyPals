export const sparkyTokens = {
  color: {
    canvas: "#F8F8FC",
    surface: "#FFFFFF",
    cream: "#FFFCF5",
    lilac: "#F4F0FF",
    ink: "#17214B",
    muted: "#697392",
    line: "#E2E7F3",
    indigo: "#20265D",
    blue: "#5865F2",
    cyan: "#35C7EE",
    coral: "#FF7C74",
    yellow: "#F6C955",
    mint: "#53CDA8",
    violet: "#8D6DEB",
    success: "#26B88A",
    warning: "#D98524",
    danger: "#D94B61",
  },
  radius: {
    sm: 12,
    md: 18,
    lg: 24,
    xl: 30,
    full: 999,
  },
  space: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    "2xl": 32,
  },
  shadow: {
    card: "0 14px 38px rgba(42, 58, 110, 0.08)",
    drawer: "0 26px 80px rgba(29, 38, 81, 0.18)",
  },
} as const;

export type SparkyTokens = typeof sparkyTokens;
