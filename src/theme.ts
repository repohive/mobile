/**
 * RepoHive brand palette, mirrored from site/platform `src/app/globals.css`.
 */
export const colors = {
  /** Warm alabaster paper background. */
  paper: "#F7F5F0",
  surface: "#FFFFFF",
  stone: "#EFECE4",
  border: "#DDD8CC",
  borderStrong: "#C6BFB0",
  ink: "#141413",
  inkMuted: "#52514C",
  /** Obsidian tile behind the honeycomb mark. */
  obsidian: "#181816",
  /** Signature vermilion accent (centre hexagon of the BrandMark). */
  accent: "#C23E1B",
  accentHover: "#A63315",
  ok: "#0F766E",
  warn: "#B45309",
} as const;

export type BrandColor = keyof typeof colors;
