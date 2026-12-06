import { isRentalsCategory } from "@/lib/defaults";

export const COLOR_PALETTE = {
  blue: {
    label: "Azul",
    badge:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60",
    bar: "bg-blue-500",
    dot: "bg-blue-500",
    hex: "#3b82f6",
  },
  emerald: {
    label: "Esmeralda",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
    hex: "#10b981",
  },
  rose: {
    label: "Rosa / Alerta",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
    bar: "bg-rose-500",
    dot: "bg-rose-500",
    hex: "#f43f5e",
  },
  orange: {
    label: "Laranja",
    badge:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60",
    bar: "bg-orange-500",
    dot: "bg-orange-500",
    hex: "#f97316",
  },
  indigo: {
    label: "Índigo",
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
    bar: "bg-indigo-500",
    dot: "bg-indigo-500",
    hex: "#6366f1",
  },
  amber: {
    label: "Âmbar",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
    bar: "bg-amber-500",
    dot: "bg-amber-500",
    hex: "#f59e0b",
  },
  sky: {
    label: "Céu",
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60",
    bar: "bg-sky-500",
    dot: "bg-sky-500",
    hex: "#0ea5e9",
  },
  teal: {
    label: "Turquesa",
    badge:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/60",
    bar: "bg-teal-500",
    dot: "bg-teal-500",
    hex: "#14b8a6",
  },
  violet: {
    label: "Violeta",
    badge:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60",
    bar: "bg-violet-500",
    dot: "bg-violet-500",
    hex: "#8b5cf6",
  },
  cyan: {
    label: "Ciano",
    badge:
      "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/60",
    bar: "bg-cyan-500",
    dot: "bg-cyan-500",
    hex: "#06b6d4",
  },
  slate: {
    label: "Neutro",
    badge:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    bar: "bg-slate-500",
    dot: "bg-slate-500",
    hex: "#64748b",
  },
};

export function getCategoryStyle(
  categoryName,
  rules = [],
  trackingCategoryName = null
) {
  if (
    isRentalsCategory(categoryName) ||
    (trackingCategoryName && categoryName === trackingCategoryName)
  ) {
    return COLOR_PALETTE.blue;
  }
  if (categoryName === "Outras Entradas") return COLOR_PALETTE.emerald;
  if (categoryName === "Outros") return COLOR_PALETTE.slate;

  const matchedRule = rules.find((r) => r.name === categoryName);
  if (matchedRule && COLOR_PALETTE[matchedRule.color]) {
    return COLOR_PALETTE[matchedRule.color];
  }
  return COLOR_PALETTE.slate;
}

export function getTenantStatusMeta(status) {
  switch (status) {
    case "paid":
      return {
        label: "Pago",
        pillClass:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
        barClass: "bg-emerald-500",
      };
    case "partial":
      return {
        label: "Parcial",
        pillClass:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
        barClass: "bg-amber-500",
      };
    case "pending":
      return {
        label: "Pendente",
        pillClass:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
        barClass: "bg-rose-500",
      };
    default:
      return {
        label: "Sem dados",
        pillClass:
          "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
        barClass: "bg-slate-400",
      };
  }
}
