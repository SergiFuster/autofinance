import clsx, { type ClassValue } from "clsx";

export const cn = (...args: ClassValue[]) => clsx(args);

export function formatCurrency(value: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value || 0);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-ES").format(value || 0);
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
}

export function relativeTime(value: string): string {
  const d = new Date(value).getTime();
  const diff = Date.now() - d;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

// Validated categorical palette (8 hues), stepped per surface for light & dark.
// Clears every adjacent CVD/normal-vision gate in both modes (dataviz reference set).
export const CHART_COLORS_LIGHT = [
  "#2a78d6", "#eb6834", "#1baf7a", "#eda100",
  "#e87ba4", "#008300", "#4a3aa7", "#e34948",
];
export const CHART_COLORS_DARK = [
  "#3987e5", "#d95926", "#199e70", "#c98500",
  "#d55181", "#008300", "#9085e9", "#e66767",
];
const OVERFLOW = "#94a3b8"; // 9th+ series folds to a neutral "Otros"

export function palette(theme: "light" | "dark"): string[] {
  return theme === "dark" ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;
}

export function colorAt(i: number, theme: "light" | "dark" = "dark"): string {
  const p = palette(theme);
  return i < p.length ? p[i] : OVERFLOW;
}

export const CHART_SURFACE = { light: "#fcfcfb", dark: "#1a1a19" };

export const prefersReducedMotion =
  typeof window !== "undefined" &&
  (new URLSearchParams(window.location.search).has("noanim") ||
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Staggered entrance transition that collapses to instant under reduced motion. */
export function stagger(i: number, step = 0.05) {
  return prefersReducedMotion ? { duration: 0 } : { delay: i * step };
}
