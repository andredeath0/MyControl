"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  PieChart,
  PiggyBank,
  Receipt,
  Target,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";
import {
  computeTenantPeriodSummary,
  formatCurrency,
  formatMonthLabel,
} from "@/lib/categorizer";
import { DEFAULT_TRACKING_CONFIG, isRentalsCategory } from "@/lib/defaults";
import {
  computeBudgetProgress,
  computeMonthOverMonthComparison,
  computeRecurringBillsStatus,
} from "@/lib/planning";
import { getCategoryStyle, getTenantStatusMeta } from "./uiHelpers";

function formatCompactCurrency(value) {
  const num = Number(value) || 0;
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);

  if (abs >= 1_000_000) {
    const millions = (abs / 1_000_000).toFixed(1).replace(".", ",");
    return `${sign}R$ ${millions}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    const formatted =
      k >= 10
        ? Math.round(k).toString()
        : k.toFixed(1).replace(".", ",").replace(/,0$/, "");
    return `${sign}R$ ${formatted}k`;
  }
  return `${sign}R$ ${Math.round(abs)}`;
}

function DeltaBadge({ deltaPct, prevLabel, invertColors = false }) {
  if (deltaPct === null || deltaPct === undefined) return null;
  const isPositive = deltaPct > 0;
  const isNeutral = deltaPct === 0;
  const isGood = invertColors ? deltaPct <= 0 : deltaPct >= 0;

  return (
    <span
      className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
        isNeutral
          ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          : isGood
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
          : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
      }`}
    >
      {isPositive ? "▲" : deltaPct < 0 ? "▼" : "="}{" "}
      {isPositive ? `+${deltaPct}%` : `${deltaPct}%`} vs {prevLabel}
    </span>
  );
}

export default function OverviewTab({
  classifiedPeriodTxs,
  allClassifiedTxs,
  tenants,
  rules,
  budgets = {},
  recurringBills = [],
  planningMonthKey = "",
  planningMonthTxs = [],
  selectedMonth,
  rentalsEnabled = false,
  rentalModuleName = DEFAULT_TRACKING_CONFIG.rentalModuleName,
  trackingCategoryName = DEFAULT_TRACKING_CONFIG.trackingCategoryName,
  trackingItemLabel = DEFAULT_TRACKING_CONFIG.trackingItemLabel,
  trackingItemPlural = DEFAULT_TRACKING_CONFIG.trackingItemPlural,
  onSelectMonth,
  onOpenExtratoWithCategory,
  onGoToPlanning,
  onGoToVila,
  onOpenTenantPicker,
}) {
  const [hoveredMonthKey, setHoveredMonthKey] = useState(null);
  const [chartMode, setChartMode] = useState("bars");
  const [hoveredCategory, setHoveredCategory] = useState(null);

  const summary = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    let alugueis = 0;
    let dividas = 0;
    const catTotals = {};

    for (const tx of classifiedPeriodTxs) {
      if (tx.valor > 0) {
        entradas += tx.valor;
        if (
          tx.categoria === trackingCategoryName ||
          isRentalsCategory(tx.categoria)
        ) {
          alugueis += tx.valor;
        }
      } else {
        const abs = Math.abs(tx.valor);
        saidas += abs;
        catTotals[tx.categoria] = (catTotals[tx.categoria] || 0) + abs;
        if (tx.isDebt) {
          dividas += abs;
        }
      }
    }

    const categories = Object.entries(catTotals)
      .map(([nome, valor]) => ({
        nome,
        valor,
        percentagem: saidas > 0 ? Math.round((valor / saidas) * 100) : 0,
      }))
      .sort((a, b) => b.valor - a.valor);

    const saldo = entradas - saidas;

    return {
      entradas,
      saidas,
      saldo,
      alugueis,
      dividas,
      debtRatio: entradas > 0 ? Math.round((dividas / entradas) * 100) : 0,
      savingsRate: entradas > 0 ? Math.round((saldo / entradas) * 100) : 0,
      categories,
    };
  }, [classifiedPeriodTxs, trackingCategoryName]);

  const vilaSummary = useMemo(
    () =>
      rentalsEnabled
        ? computeTenantPeriodSummary(tenants, classifiedPeriodTxs)
        : [],
    [rentalsEnabled, tenants, classifiedPeriodTxs]
  );

  const vilaCounts = useMemo(() => {
    const paid = vilaSummary.filter((s) => s.status === "paid").length;
    const partial = vilaSummary.filter((s) => s.status === "partial").length;
    const pending = vilaSummary.filter((s) => s.status === "pending").length;
    return { paid, partial, pending, total: vilaSummary.length };
  }, [vilaSummary]);

  const monthlySeries = useMemo(() => {
    const map = new Map();
    for (const tx of allClassifiedTxs) {
      if (!tx.monthKey) continue;
      const item = map.get(tx.monthKey) || {
        monthKey: tx.monthKey,
        label: formatMonthLabel(tx.monthKey),
        entradas: 0,
        alugueis: 0,
        saidas: 0,
      };
      if (tx.valor > 0) {
        item.entradas += tx.valor;
        if (
          tx.categoria === trackingCategoryName ||
          isRentalsCategory(tx.categoria)
        ) {
          item.alugueis += tx.valor;
        }
      } else {
        item.saidas += Math.abs(tx.valor);
      }
      map.set(tx.monthKey, item);
    }
    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-12);
  }, [allClassifiedTxs, trackingCategoryName]);

  const maxChartValue = useMemo(() => {
    const maxVal = monthlySeries.reduce(
      (acc, m) =>
        rentalsEnabled
          ? Math.max(acc, m.entradas, m.saidas, m.alugueis)
          : Math.max(acc, m.entradas, m.saidas),
      0
    );
    return maxVal > 0 ? maxVal : 1000;
  }, [monthlySeries, rentalsEnabled]);

  const activeHoverItem = useMemo(() => {
    if (monthlySeries.length === 0) return null;
    if (hoveredMonthKey) {
      const found = monthlySeries.find((m) => m.monthKey === hoveredMonthKey);
      if (found) return found;
    }
    if (selectedMonth && selectedMonth !== "ALL") {
      const found = monthlySeries.find((m) => m.monthKey === selectedMonth);
      if (found) return found;
    }
    return monthlySeries[monthlySeries.length - 1];
  }, [monthlySeries, hoveredMonthKey, selectedMonth]);

  const balanceChart = useMemo(() => {
    const saldos = monthlySeries.map((m) => m.entradas - m.saidas);
    const rawMin = saldos.length > 0 ? Math.min(0, ...saldos) : 0;
    const rawMax = saldos.length > 0 ? Math.max(0, ...saldos) : 0;

    let domainMin = 0;
    let domainMax = 1000;
    if (rawMin !== 0 || rawMax !== 0) {
      domainMin = rawMin < 0 ? rawMin * 1.12 : 0;
      domainMax = rawMax > 0 ? rawMax * 1.12 : 0;
      if (domainMax - domainMin < 1) {
        domainMax = domainMin + 1000;
      }
    }

    const span = domainMax - domainMin;
    const plotLeft = 62;
    const plotRight = 708;
    const plotWidth = plotRight - plotLeft;
    const plotTop = 24;
    const plotBottom = 185;
    const plotHeight = plotBottom - plotTop;

    const toY = (val) => plotBottom - ((val - domainMin) / span) * plotHeight;
    const zeroY = toY(0);

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const value = domainMin + span * ratio;
      return {
        ratio,
        value,
        y: toY(value),
      };
    });

    const slotWidth =
      monthlySeries.length > 0 ? plotWidth / monthlySeries.length : plotWidth;
    const points = monthlySeries.map((m, idx) => {
      const saldo = m.entradas - m.saidas;
      const x = plotLeft + slotWidth * idx + slotWidth / 2;
      const y = toY(saldo);
      return {
        ...m,
        saldo,
        x,
        y,
        slotX: plotLeft + slotWidth * idx,
        slotWidth,
      };
    });

    const linePath =
      points.length >= 2
        ? points
            .map(
              (p, i) =>
                `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
            )
            .join(" ")
        : "";

    const areaPath =
      points.length >= 2
        ? `${linePath} L ${points[points.length - 1].x.toFixed(
            1
          )} ${zeroY.toFixed(1)} L ${points[0].x.toFixed(1)} ${zeroY.toFixed(
            1
          )} Z`
        : "";

    return {
      zeroY,
      ticks,
      points,
      linePath,
      areaPath,
    };
  }, [monthlySeries]);

  const donutSegments = useMemo(() => {
    const cats = summary.categories;
    if (cats.length === 0 || summary.saidas <= 0) {
      return [];
    }

    let baseList = cats.map((cat) => ({
      ...cat,
      hex:
        getCategoryStyle(cat.nome, rules, trackingCategoryName).hex ||
        "#64748b",
      isGroupedOther: false,
      groupedNames: [],
    }));

    if (baseList.length > 8) {
      const head = baseList.slice(0, 7);
      const tail = baseList.slice(7);
      const otherValor = tail.reduce((acc, item) => acc + item.valor, 0);
      const otherPct = Math.max(
        1,
        Math.round((otherValor / summary.saidas) * 100)
      );
      baseList = [
        ...head,
        {
          nome: "Outras categorias",
          valor: otherValor,
          percentagem: otherPct,
          hex: "#64748b",
          isGroupedOther: true,
          groupedNames: tail.map((t) => t.nome),
        },
      ];
    }

    const radius = 66;
    const circumference = 2 * Math.PI * radius;
    const gapPx = baseList.length > 1 ? 2 : 0;
    let accumulatedLength = 0;

    return baseList.map((item) => {
      const fraction = item.valor / summary.saidas;
      const rawLength = fraction * circumference;
      const visibleLength = Math.max(2, rawLength - gapPx);
      const strokeDasharray = `${visibleLength.toFixed(
        2
      )} ${circumference.toFixed(2)}`;
      const strokeDashoffset = (-accumulatedLength).toFixed(2);
      accumulatedLength += rawLength;

      return {
        ...item,
        strokeDasharray,
        strokeDashoffset,
      };
    });
  }, [summary.categories, summary.saidas, rules, trackingCategoryName]);

  const topExpenses = useMemo(() => {
    return (classifiedPeriodTxs || [])
      .filter((tx) => tx.valor < 0)
      .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor))
      .slice(0, 5);
  }, [classifiedPeriodTxs]);

  const momComparison = useMemo(
    () => computeMonthOverMonthComparison(allClassifiedTxs, selectedMonth),
    [allClassifiedTxs, selectedMonth]
  );

  const budgetProgress = useMemo(
    () => computeBudgetProgress(planningMonthTxs, budgets, rules),
    [planningMonthTxs, budgets, rules]
  );

  const billsStatus = useMemo(
    () =>
      computeRecurringBillsStatus(
        recurringBills,
        planningMonthTxs,
        planningMonthKey
      ),
    [recurringBills, planningMonthTxs, planningMonthKey]
  );

  const previewBills = useMemo(() => {
    const ordered = [...billsStatus.items].sort((a, b) => {
      const weight = { overdue: 0, pending: 1, paid_auto: 2, paid_manual: 3 };
      const diff = (weight[a.status] ?? 9) - (weight[b.status] ?? 9);
      return diff !== 0 ? diff : a.dueDay - b.dueDay;
    });
    return ordered.slice(0, 4);
  }, [billsStatus.items]);

  return (
    <div className="space-y-6">
      {/* Cards KPI */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          rentalsEnabled ? "xl:grid-cols-5" : "xl:grid-cols-4"
        }`}
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Saldo do Período</span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight ${
              summary.saldo >= 0
                ? "text-slate-900 dark:text-slate-50"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatCurrency(summary.saldo)}
          </p>
          <span className="mt-1 block text-xs text-slate-400 dark:text-slate-500">
            {formatMonthLabel(selectedMonth)}
          </span>
          {momComparison && (
            <DeltaBadge
              deltaPct={momComparison.saldoDeltaPct}
              prevLabel={momComparison.prevLabel}
            />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total de Entradas</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {formatCurrency(summary.entradas)}
          </p>
          <span className="mt-1 block text-xs text-slate-400 dark:text-slate-500">
            Créditos no período
          </span>
          {momComparison && (
            <DeltaBadge
              deltaPct={momComparison.entradasDeltaPct}
              prevLabel={momComparison.prevLabel}
            />
          )}
        </div>

        {rentalsEnabled && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 shadow-xs dark:border-blue-900/60 dark:bg-blue-950/30">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-blue-700 dark:text-blue-300">
              <span className="truncate">{rentalModuleName}</span>
              <Building2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-blue-700 dark:text-blue-300">
              {formatCurrency(summary.alugueis)}
            </p>
            <span className="mt-1 block text-xs font-medium text-blue-600/80 dark:text-blue-300/80">
              {vilaCounts.total > 0
                ? `${vilaCounts.paid} de ${vilaCounts.total} ${trackingItemPlural.toLowerCase()} pagos`
                : `Nenhum(a) ${trackingItemLabel.toLowerCase()} cadastrado(a)`}
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total de Saídas</span>
            <ArrowDownRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
            {formatCurrency(summary.saidas)}
          </p>
          <span className="mt-1 block text-xs text-slate-400 dark:text-slate-500">
            Despesas categorizadas
          </span>
          {momComparison && (
            <DeltaBadge
              deltaPct={momComparison.saidasDeltaPct}
              prevLabel={momComparison.prevLabel}
              invertColors
            />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Comprometimento Dívidas</span>
            <CreditCard className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-orange-600 dark:text-orange-400">
            {formatCurrency(summary.dividas)}
          </p>
          <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
            {summary.debtRatio}% das entradas (Empréstimos + Cartões)
          </span>
        </div>
      </div>

      {/* Evolução Mensal + Painel Lateral */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Gráfico SVG de Evolução Mensal */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Evolução Mensal
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clique em um mês no gráfico para filtrar o painel por aquele período.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setChartMode("bars")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                    chartMode === "bars"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Barras
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode("balance")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                    chartMode === "balance"
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  Saldo Mensal
                </button>
              </div>

              {chartMode === "bars" ? (
                <div className="flex items-center gap-3 text-xs font-medium">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                    Entradas
                  </span>
                  {rentalsEnabled && (
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
                      {trackingCategoryName}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                    Saídas
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-xs font-medium">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Saldo positivo
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    Saldo negativo
                  </span>
                </div>
              )}
            </div>
          </div>

          {activeHoverItem && (() => {
            const hoverSaldo = activeHoverItem.entradas - activeHoverItem.saidas;
            const hoverSavingsRate =
              activeHoverItem.entradas > 0
                ? Math.round((hoverSaldo / activeHoverItem.entradas) * 100)
                : null;

            return (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-xs dark:bg-slate-800/70">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {activeHoverItem.label}
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Entradas: <strong>{formatCurrency(activeHoverItem.entradas)}</strong>
                  </span>
                  {rentalsEnabled && (
                    <span className="text-blue-600 dark:text-blue-400">
                      {trackingCategoryName}:{" "}
                      <strong>{formatCurrency(activeHoverItem.alugueis)}</strong>
                    </span>
                  )}
                  <span className="text-rose-600 dark:text-rose-400">
                    Saídas: <strong>{formatCurrency(activeHoverItem.saidas)}</strong>
                  </span>
                  <span
                    className={
                      hoverSaldo >= 0
                        ? "text-slate-700 dark:text-slate-200"
                        : "text-rose-600 dark:text-rose-400"
                    }
                  >
                    Saldo: <strong>{formatCurrency(hoverSaldo)}</strong>
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    Economia:{" "}
                    <strong>
                      {hoverSavingsRate !== null ? `${hoverSavingsRate}%` : "—"}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })()}

          {monthlySeries.length > 0 ? (
            <div className="w-full overflow-x-auto">
              {chartMode === "bars" ? (
                <svg
                  viewBox="0 0 720 230"
                  className="h-56 w-full min-w-[480px]"
                  role="img"
                  aria-label={
                    rentalsEnabled
                      ? "Gráfico de evolução mensal de entradas, aluguéis e saídas"
                      : "Gráfico de evolução mensal de entradas e saídas"
                  }
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 185 - ratio * 161;
                    const labelVal = maxChartValue * ratio;
                    return (
                      <g key={ratio}>
                        <line
                          x1="62"
                          y1={y}
                          x2="708"
                          y2={y}
                          className={
                            ratio === 0
                              ? "stroke-slate-300 dark:stroke-slate-700"
                              : "stroke-slate-200 dark:stroke-slate-800"
                          }
                          strokeDasharray={ratio === 0 ? undefined : "4 4"}
                          strokeWidth="1"
                        />
                        <text
                          x="54"
                          y={y}
                          textAnchor="end"
                          dominantBaseline="middle"
                          className="fill-slate-400 text-[10px] font-medium dark:fill-slate-500"
                        >
                          {formatCompactCurrency(labelVal)}
                        </text>
                      </g>
                    );
                  })}

                  {monthlySeries.map((m, idx) => {
                    const plotLeft = 62;
                    const plotWidth = 646;
                    const slotWidth = plotWidth / monthlySeries.length;
                    const centerX = plotLeft + slotWidth * idx + slotWidth / 2;
                    const barW = rentalsEnabled
                      ? Math.min(18, Math.max(8, slotWidth * 0.2))
                      : Math.min(22, Math.max(10, slotWidth * 0.26));
                    const gap = rentalsEnabled ? 3 : 4;

                    const hIn = Math.max(2, (m.entradas / maxChartValue) * 161);
                    const hRent = Math.max(
                      m.alugueis > 0 ? 2 : 0,
                      (m.alugueis / maxChartValue) * 161
                    );
                    const hOut = Math.max(2, (m.saidas / maxChartValue) * 161);

                    const isSelected = selectedMonth === m.monthKey;

                    return (
                      <g
                        key={m.monthKey}
                        onMouseEnter={() => setHoveredMonthKey(m.monthKey)}
                        onMouseLeave={() => setHoveredMonthKey(null)}
                        onClick={() => onSelectMonth(m.monthKey)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={plotLeft + slotWidth * idx + 2}
                          y="16"
                          width={Math.max(8, slotWidth - 4)}
                          height="196"
                          rx="8"
                          className={
                            isSelected
                              ? "fill-blue-500/10 stroke-blue-500/40"
                              : "fill-transparent hover:fill-slate-500/5"
                          }
                        />
                        {rentalsEnabled ? (
                          <>
                            <rect
                              x={centerX - barW * 1.5 - gap}
                              y={185 - hIn}
                              width={barW}
                              height={hIn}
                              rx="3"
                              className="fill-emerald-500"
                            />
                            <rect
                              x={centerX - barW * 0.5}
                              y={185 - hRent}
                              width={barW}
                              height={hRent}
                              rx="3"
                              className="fill-blue-500"
                            />
                            <rect
                              x={centerX + barW * 0.5 + gap}
                              y={185 - hOut}
                              width={barW}
                              height={hOut}
                              rx="3"
                              className="fill-rose-500"
                            />
                          </>
                        ) : (
                          <>
                            <rect
                              x={centerX - barW - gap / 2}
                              y={185 - hIn}
                              width={barW}
                              height={hIn}
                              rx="3"
                              className="fill-emerald-500"
                            />
                            <rect
                              x={centerX + gap / 2}
                              y={185 - hOut}
                              width={barW}
                              height={hOut}
                              rx="3"
                              className="fill-rose-500"
                            />
                          </>
                        )}
                        <text
                          x={centerX}
                          y="204"
                          textAnchor="middle"
                          className={`text-[10px] font-medium ${
                            isSelected
                              ? "fill-blue-600 dark:fill-blue-400"
                              : "fill-slate-500 dark:fill-slate-400"
                          }`}
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <svg
                  viewBox="0 0 720 230"
                  className="h-56 w-full min-w-[480px]"
                  role="img"
                  aria-label="Gráfico de evolução mensal do saldo líquido"
                >
                  <defs>
                    <linearGradient
                      id="mycontrol-balance-area"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.03" />
                    </linearGradient>
                  </defs>

                  {balanceChart.ticks.map((tick) => (
                    <g key={tick.ratio}>
                      <line
                        x1="62"
                        y1={tick.y}
                        x2="708"
                        y2={tick.y}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      <text
                        x="54"
                        y={tick.y}
                        textAnchor="end"
                        dominantBaseline="middle"
                        className="fill-slate-400 text-[10px] font-medium dark:fill-slate-500"
                      >
                        {formatCompactCurrency(tick.value)}
                      </text>
                    </g>
                  ))}

                  <line
                    x1="62"
                    y1={balanceChart.zeroY}
                    x2="708"
                    y2={balanceChart.zeroY}
                    className="stroke-slate-400 dark:stroke-slate-600"
                    strokeWidth="1.2"
                  />

                  {balanceChart.areaPath && (
                    <path
                      d={balanceChart.areaPath}
                      fill="url(#mycontrol-balance-area)"
                    />
                  )}

                  {balanceChart.linePath && (
                    <path
                      d={balanceChart.linePath}
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {balanceChart.points.map((p) => {
                    const isSelected = selectedMonth === p.monthKey;
                    const isFocused = activeHoverItem?.monthKey === p.monthKey;
                    const labelY =
                      p.saldo >= 0
                        ? Math.max(14, p.y - 11)
                        : Math.min(180, p.y + 16);

                    return (
                      <g
                        key={p.monthKey}
                        onMouseEnter={() => setHoveredMonthKey(p.monthKey)}
                        onMouseLeave={() => setHoveredMonthKey(null)}
                        onClick={() => onSelectMonth(p.monthKey)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={p.slotX + 2}
                          y="16"
                          width={Math.max(8, p.slotWidth - 4)}
                          height="196"
                          rx="8"
                          className={
                            isSelected
                              ? "fill-blue-500/10 stroke-blue-500/40"
                              : "fill-transparent hover:fill-slate-500/5"
                          }
                        />
                        {isFocused && (
                          <line
                            x1={p.x}
                            y1="24"
                            x2={p.x}
                            y2="185"
                            stroke="#3b82f6"
                            strokeOpacity="0.35"
                            strokeDasharray="3 3"
                            strokeWidth="1"
                          />
                        )}
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isFocused ? 5.5 : 4}
                          strokeWidth="2"
                          className={
                            p.saldo >= 0
                              ? "fill-emerald-500 stroke-white dark:stroke-slate-900"
                              : "fill-rose-500 stroke-white dark:stroke-slate-900"
                          }
                        />
                        {isFocused && (
                          <text
                            x={p.x}
                            y={labelY}
                            textAnchor="middle"
                            className={`text-[10px] font-bold ${
                              p.saldo >= 0
                                ? "fill-emerald-600 dark:fill-emerald-400"
                                : "fill-rose-600 dark:fill-rose-400"
                            }`}
                          >
                            {formatCompactCurrency(p.saldo)}
                          </text>
                        )}
                        <text
                          x={p.x}
                          y="204"
                          textAnchor="middle"
                          className={`text-[10px] font-medium ${
                            isSelected
                              ? "fill-blue-600 dark:fill-blue-400"
                              : "fill-slate-500 dark:fill-slate-400"
                          }`}
                        >
                          {p.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400 dark:border-slate-800">
              Importe seus extratos OFX para ver a evolução mensal.
            </div>
          )}
        </div>

        {/* Resumo Lateral: Aluguéis (opcional) ou Finanças Pessoais */}
        {rentalsEnabled ? (
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                  Status · {rentalModuleName}
                </h2>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {formatMonthLabel(selectedMonth)}
                </span>
              </div>

              {tenants.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-950/40">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Nenhum registro de {trackingItemLabel.toLowerCase()} ainda
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Selecione vários pagadores direto das entradas do seu extrato OFX em segundos.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenTenantPicker}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Selecionar do Extrato
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-950/40">
                      <span className="block text-lg font-bold text-emerald-700 dark:text-emerald-300">
                        {vilaCounts.paid}
                      </span>
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        Pagos
                      </span>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-950/40">
                      <span className="block text-lg font-bold text-amber-700 dark:text-amber-300">
                        {vilaCounts.partial}
                      </span>
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        Parciais
                      </span>
                    </div>
                    <div className="rounded-xl bg-rose-50 p-2.5 dark:bg-rose-950/40">
                      <span className="block text-lg font-bold text-rose-700 dark:text-rose-300">
                        {vilaCounts.pending}
                      </span>
                      <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        Pendentes
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {vilaSummary.slice(0, 5).map((item) => {
                      const meta = getTenantStatusMeta(item.status);
                      return (
                        <div
                          key={item.tenant.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {item.tenant.unit
                                ? `${item.tenant.unit} · ${item.tenant.name}`
                                : item.tenant.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatCurrency(item.received)} /{" "}
                              {formatCurrency(item.expected)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.pillClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onGoToVila}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Abrir {rentalModuleName}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Resumo do Período
                </h2>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {formatMonthLabel(selectedMonth)}
                </span>
              </div>

              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Taxa de Economia</span>
                  <PiggyBank className="h-4 w-4 text-emerald-500" />
                </div>
                <p
                  className={`mt-1.5 text-2xl font-bold tracking-tight ${
                    summary.entradas === 0
                      ? "text-slate-400 dark:text-slate-500"
                      : summary.savingsRate >= 20
                      ? "text-emerald-600 dark:text-emerald-400"
                      : summary.savingsRate >= 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {summary.entradas > 0 ? `${summary.savingsRate}%` : "—"}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {summary.entradas > 0
                    ? summary.saldo >= 0
                      ? `Sobrou ${formatCurrency(summary.saldo)} das suas entradas.`
                      : `Déficit de ${formatCurrency(Math.abs(summary.saldo))} no período.`
                    : "Sem entradas registradas no período."}
                </p>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Maiores Gastos
                </p>
                {summary.categories.length > 0 ? (
                  <div className="space-y-2">
                    {summary.categories.slice(0, 4).map((cat) => {
                      const style = getCategoryStyle(
                        cat.nome,
                        rules,
                        trackingCategoryName
                      );
                      return (
                        <button
                          key={cat.nome}
                          type="button"
                          onClick={() => onOpenExtratoWithCategory(cat.nome)}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-left text-xs transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
                        >
                          <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                            />
                            <span className="truncate">{cat.nome}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100">
                            {formatCurrency(cat.valor)}{" "}
                            <span className="font-normal text-slate-400">
                              ({cat.percentagem}%)
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
                    Nenhuma despesa registrada neste período.
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenExtratoWithCategory("ALL")}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Ver Extrato Completo
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Resumo de Planejamento: Orçamentos + Contas a Pagar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Orçamento Mensal
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {formatMonthLabel(billsStatus.effectiveMonthKey)}
              </span>
            </div>

            {budgetProgress.budgetedItems.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Defina tetos mensais por categoria para receber alertas ao atingir 80% ou 100%.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {budgetProgress.alertCount > 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {budgetProgress.exceededCount > 0
                      ? `${budgetProgress.exceededCount} categoria(s) excederam o limite mensal.`
                      : `${budgetProgress.alertCount} categoria(s) perto do limite mensal.`}
                  </div>
                )}

                {budgetProgress.budgetedItems.slice(0, 4).map((item) => {
                  const barColor =
                    item.status === "exceeded"
                      ? "bg-rose-500"
                      : item.status === "warning"
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                  return (
                    <div key={item.category}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {item.category}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          <strong className="text-slate-800 dark:text-slate-100">
                            {formatCurrency(item.spent)}
                          </strong>{" "}
                          / {formatCurrency(item.limit)} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-1.5 rounded-full transition-all ${barColor}`}
                          style={{
                            width: `${Math.min(100, Math.max(2, item.pct))}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {onGoToPlanning && (
            <button
              type="button"
              onClick={onGoToPlanning}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {budgetProgress.budgetedItems.length > 0
                ? "Gerenciar Orçamentos"
                : "Configurar Orçamento"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Contas a Pagar
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {formatMonthLabel(billsStatus.effectiveMonthKey)}
              </span>
            </div>

            {billsStatus.items.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Cadastre despesas fixas (luz, água, internet) para acompanhar vencimentos e baixas automáticas.
              </p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-950/40">
                    <span className="block text-[11px] text-emerald-700 dark:text-emerald-300">
                      Pago ({billsStatus.paidCount}/{billsStatus.items.length})
                    </span>
                    <strong className="text-sm text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(billsStatus.totalPaid)}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-950/40">
                    <span className="block text-[11px] text-amber-700 dark:text-amber-300">
                      Falta Pagar (
                      {billsStatus.pendingCount + billsStatus.overdueCount})
                    </span>
                    <strong className="text-sm text-amber-700 dark:text-amber-300">
                      {formatCurrency(billsStatus.totalRemaining)}
                    </strong>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {previewBills.map((item) => {
                    const isPaid =
                      item.status === "paid_auto" ||
                      item.status === "paid_manual";
                    return (
                      <div
                        key={item.bill.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Dia {String(item.dueDay).padStart(2, "0")}
                          </span>
                          <span className="truncate font-medium">
                            {item.bill.name}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {formatCurrency(item.expectedAmount)}
                          </span>
                          {isPaid ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          ) : item.status === "overdue" ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                          ) : (
                            <span className="h-2 w-2 rounded-full bg-amber-400" />
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {onGoToPlanning && (
            <button
              type="button"
              onClick={onGoToPlanning}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {billsStatus.items.length > 0
                ? "Abrir Contas a Pagar"
                : "Cadastrar Contas"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Distribuição de Gastos (Donut + lista clicável -> abre Extrato filtrado) */}
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <PieChart className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Distribuição de Gastos por Categoria
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passe o mouse para destacar ou clique em uma categoria para abrir o extrato filtrado.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total: {formatCurrency(summary.saidas)}
          </span>
        </div>

        {summary.categories.length > 0 ? (
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Gráfico Donut SVG Interativo */}
            <div className="flex min-w-0 flex-col items-center justify-center lg:col-span-4">
              {(() => {
                const centerCat = hoveredCategory
                  ? summary.categories.find((c) => c.nome === hoveredCategory) ||
                    donutSegments.find((s) => s.nome === hoveredCategory) ||
                    null
                  : null;

                return (
                  <div className="relative flex h-48 w-48 items-center justify-center">
                    <svg
                      viewBox="0 0 180 180"
                      className="h-48 w-48"
                      role="img"
                      aria-label="Gráfico de rosca da distribuição de gastos por categoria"
                    >
                      <circle
                        cx="90"
                        cy="90"
                        r="66"
                        fill="none"
                        strokeWidth="22"
                        className="stroke-slate-100 dark:stroke-slate-800"
                      />
                      {donutSegments.map((seg) => {
                        const isSegmentHovered =
                          hoveredCategory === seg.nome ||
                          (seg.isGroupedOther &&
                            Array.isArray(seg.groupedNames) &&
                            seg.groupedNames.includes(hoveredCategory));

                        return (
                          <circle
                            key={seg.nome}
                            cx="90"
                            cy="90"
                            r="66"
                            fill="none"
                            stroke={seg.hex}
                            strokeWidth={isSegmentHovered ? 25 : 21}
                            strokeDasharray={seg.strokeDasharray}
                            strokeDashoffset={seg.strokeDashoffset}
                            transform="rotate(-90 90 90)"
                            onMouseEnter={() => setHoveredCategory(seg.nome)}
                            onMouseLeave={() => setHoveredCategory(null)}
                            onClick={() => {
                              if (!seg.isGroupedOther) {
                                onOpenExtratoWithCategory(seg.nome);
                              }
                            }}
                            className={`${
                              seg.isGroupedOther ? "cursor-default" : "cursor-pointer"
                            } transition-all duration-150 ${
                              hoveredCategory && !isSegmentHovered
                                ? "opacity-35"
                                : "opacity-100"
                            }`}
                          />
                        );
                      })}
                    </svg>

                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                      <span className="line-clamp-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {centerCat ? centerCat.nome : "Total Saídas"}
                      </span>
                      <span className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(
                          centerCat ? centerCat.valor : summary.saidas
                        )}
                      </span>
                      <span className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {centerCat
                          ? `${centerCat.percentagem}% das saídas`
                          : `${summary.categories.length} categoria${
                              summary.categories.length === 1 ? "" : "s"
                            }`}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Cards de Categorias clicáveis */}
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
              {summary.categories.map((cat) => {
                const style = getCategoryStyle(
                  cat.nome,
                  rules,
                  trackingCategoryName
                );
                const isCardHovered =
                  hoveredCategory === cat.nome ||
                  (hoveredCategory === "Outras categorias" &&
                    donutSegments.some(
                      (s) =>
                        s.isGroupedOther &&
                        Array.isArray(s.groupedNames) &&
                        s.groupedNames.includes(cat.nome)
                    ));

                return (
                  <button
                    key={cat.nome}
                    type="button"
                    onMouseEnter={() => setHoveredCategory(cat.nome)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onClick={() => onOpenExtratoWithCategory(cat.nome)}
                    className={`group min-w-0 rounded-xl border p-3.5 text-left transition ${
                      isCardHovered
                        ? "border-blue-400 bg-blue-50/60 dark:border-blue-700 dark:bg-blue-950/30"
                        : "border-slate-100 bg-slate-50/50 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/30 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-300">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                        />
                        <span className="truncate">{cat.nome}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {formatCurrency(cat.valor)}{" "}
                        <span className="font-normal text-slate-400">
                          ({cat.percentagem}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-2 rounded-full transition-all ${style.bar}`}
                        style={{ width: `${Math.max(2, cat.percentagem)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-slate-400 dark:text-slate-500">
            Nenhuma saída registrada para o período selecionado.
          </p>
        )}
      </div>

      {/* Top 5 Maiores Despesas do Período */}
      {topExpenses.length > 0 && (
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <Receipt className="h-4 w-4 text-rose-500" />
                Top 5 Maiores Despesas do Período
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Maiores saídas individuais registradas em {formatMonthLabel(selectedMonth).toLowerCase()}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenExtratoWithCategory("ALL")}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Ver extrato
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {topExpenses.map((tx, idx) => {
              const style = getCategoryStyle(
                tx.categoria,
                rules,
                trackingCategoryName
              );
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onOpenExtratoWithCategory(tx.categoria)}
                  className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/30 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-200/80 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100"
                        title={tx.descricao}
                      >
                        {tx.descricao}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{tx.dateBR}</span>
                        <span>·</span>
                        <span
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}
                        >
                          {tx.categoria}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                    {formatCurrency(tx.valor)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
