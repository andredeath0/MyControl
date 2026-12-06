"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { formatCurrency, normalizeText } from "@/lib/categorizer";
import { DEFAULT_TRACKING_CONFIG } from "@/lib/defaults";
import { extractCounterpartyName } from "@/lib/ofxParser";
import { exportTransactionsCSV } from "@/lib/storage";
import { getCategoryStyle } from "./uiHelpers";

const SOURCE_BADGES = {
  manual: {
    label: "Manual",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  csv: {
    label: "CSV",
    cls: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300",
  },
  ofx: {
    label: "OFX",
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
};

export default function TransactionsTab({
  transactions,
  tenants,
  rules,
  rentalsEnabled = false,
  rentalModuleName = DEFAULT_TRACKING_CONFIG.rentalModuleName,
  trackingCategoryName = DEFAULT_TRACKING_CONFIG.trackingCategoryName,
  trackingItemLabel = DEFAULT_TRACKING_CONFIG.trackingItemLabel,
  trackingItemPlural = DEFAULT_TRACKING_CONFIG.trackingItemPlural,
  selectedTenantIds,
  onChangeSelectedTenantIds,
  selectedCategory,
  onChangeSelectedCategory,
  onUpdateTransaction,
  onSaveRuleKeyword,
  onOpenNewManual,
  onEditManualTransaction,
  onDeleteManualTransaction,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | INCOME | EXPENSE
  const [sourceFilter, setSourceFilter] = useState("ALL"); // ALL | ofx | csv | manual
  const [sortBy, setSortBy] = useState("DATE_DESC");
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const [tenantSearch, setTenantSearch] = useState("");
  const [justEditedMap, setJustEditedMap] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const popoverRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setTenantMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const allCategoryNames = useMemo(() => {
    const base = rentalsEnabled ? [trackingCategoryName] : [];
    const set = new Set([
      ...base,
      ...(rules || []).map((r) => r.name),
      "Outras Entradas",
      "Outros",
    ]);
    return Array.from(set);
  }, [rules, rentalsEnabled, trackingCategoryName]);

  const selectedTenantSet = useMemo(
    () => new Set(selectedTenantIds),
    [selectedTenantIds]
  );

  const visibleTenantsInPopover = useMemo(() => {
    const q = normalizeText(tenantSearch);
    return (tenants || []).filter((t) => {
      if (!q) return true;
      return normalizeText(`${t.unit || ""} ${t.name}`).includes(q);
    });
  }, [tenants, tenantSearch]);

  const filteredTransactions = useMemo(() => {
    const q = normalizeText(searchQuery);

    const list = (transactions || []).filter((tx) => {
      if (typeFilter === "INCOME" && !(tx.valor > 0)) return false;
      if (typeFilter === "EXPENSE" && !(tx.valor < 0)) return false;

      const txSource = tx.source || "ofx";
      if (sourceFilter !== "ALL" && txSource !== sourceFilter) return false;

      if (selectedCategory !== "ALL" && tx.categoria !== selectedCategory) {
        return false;
      }

      if (rentalsEnabled && selectedTenantIds.length > 0) {
        if (!tx.tenantId || !selectedTenantSet.has(tx.tenantId)) {
          return false;
        }
      }

      if (q) {
        const haystack = normalizeText(
          `${tx.descricao} ${tx.categoria} ${tx.accountLabel || ""} ${tx.tenantName || ""} ${tx.dateBR}`
        );
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "DATE_ASC") return (a.date || "").localeCompare(b.date || "");
      if (sortBy === "VAL_DESC") return Math.abs(b.valor) - Math.abs(a.valor);
      if (sortBy === "VAL_ASC") return Math.abs(a.valor) - Math.abs(b.valor);
      return (b.date || "").localeCompare(a.date || "");
    });

    return sorted;
  }, [
    transactions,
    typeFilter,
    sourceFilter,
    selectedCategory,
    rentalsEnabled,
    selectedTenantIds,
    selectedTenantSet,
    searchQuery,
    sortBy,
  ]);

  const hasManualInView = useMemo(
    () => filteredTransactions.some((tx) => tx.source === "manual"),
    [filteredTransactions]
  );

  const totals = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    for (const tx of filteredTransactions) {
      if (tx.valor > 0) entradas += tx.valor;
      else saidas += Math.abs(tx.valor);
    }
    return {
      count: filteredTransactions.length,
      entradas,
      saidas,
      saldo: entradas - saidas,
    };
  }, [filteredTransactions]);

  const toggleTenantInFilter = (tenantId) => {
    if (selectedTenantSet.has(tenantId)) {
      onChangeSelectedTenantIds(
        selectedTenantIds.filter((id) => id !== tenantId)
      );
    } else {
      onChangeSelectedTenantIds([...selectedTenantIds, tenantId]);
    }
  };

  const markAllVisibleTenants = () => {
    const next = new Set(selectedTenantIds);
    for (const t of visibleTenantsInPopover) {
      next.add(t.id);
    }
    onChangeSelectedTenantIds(Array.from(next));
  };

  const handleCategoryChange = (tx, newCat) => {
    if (newCat === "__AUTO__") {
      onUpdateTransaction(tx.id, { manualCategory: null });
      setJustEditedMap((prev) => {
        const copy = { ...prev };
        delete copy[tx.id];
        return copy;
      });
      return;
    }

    onUpdateTransaction(tx.id, { manualCategory: newCat });
    const ruleExists = (rules || []).some((r) => r.name === newCat);
    if (ruleExists) {
      setJustEditedMap((prev) => ({ ...prev, [tx.id]: newCat }));
    }
  };

  const handleSaveAsRule = (tx, categoryName) => {
    const keyword = extractCounterpartyName(tx.descricao).toUpperCase();
    onSaveRuleKeyword(categoryName, keyword);
    setJustEditedMap((prev) => {
      const copy = { ...prev };
      delete copy[tx.id];
      return copy;
    });
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Busca livre */}
          <div
            className={`relative ${
              rentalsEnabled ? "md:col-span-4" : "md:col-span-6"
            }`}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar descrição, banco, categoria..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Popover multi-seleção de pagadores com busca (apenas quando módulo ativo) */}
          {rentalsEnabled && (
            <div className="relative md:col-span-3" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setTenantMenuOpen((o) => !o)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  selectedTenantIds.length > 0
                    ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-600 dark:bg-blue-950/50 dark:text-blue-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Users className="h-4 w-4 shrink-0" />
                  {selectedTenantIds.length === 0
                    ? `Filtrar ${trackingItemPlural.toLowerCase()}`
                    : `${selectedTenantIds.length} ${
                        selectedTenantIds.length > 1
                          ? trackingItemPlural.toLowerCase()
                          : trackingItemLabel.toLowerCase()
                      }`}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
              </button>

              {tenantMenuOpen && (
                <div className="absolute left-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={tenantSearch}
                      onChange={(e) => setTenantSearch(e.target.value)}
                      placeholder={`Buscar ${trackingItemLabel.toLowerCase()}...`}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>

                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={markAllVisibleTenants}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Marcar visíveis
                    </button>
                    {selectedTenantIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeSelectedTenantIds([])}
                        className="font-medium text-slate-500 hover:underline dark:text-slate-400"
                      >
                        Limpar ({selectedTenantIds.length})
                      </button>
                    )}
                  </div>

                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {visibleTenantsInPopover.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        {tenants.length === 0
                          ? `Cadastre ou selecione ${trackingItemPlural.toLowerCase()} em ${rentalModuleName}.`
                          : `Nenhum registro de ${trackingItemLabel.toLowerCase()} encontrado.`}
                      </p>
                    ) : (
                      visibleTenantsInPopover.map((t) => {
                        const checked = selectedTenantSet.has(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTenantInFilter(t.id)}
                            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                              checked
                                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                                : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                            }`}
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? "border-blue-600 bg-blue-600 text-white"
                                  : "border-slate-300 dark:border-slate-600"
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <span className="truncate font-medium">
                              {t.unit ? `${t.unit} · ${t.name}` : t.name}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Categoria */}
          <div className={rentalsEnabled ? "md:col-span-3" : "md:col-span-4"}>
            <select
              value={selectedCategory}
              onChange={(e) => onChangeSelectedCategory(e.target.value)}
              aria-label="Filtrar por categoria"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="ALL">Todas as categorias</option>
              {allCategoryNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Ordenação */}
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Ordenar transações"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="DATE_DESC">Mais recentes</option>
              <option value="DATE_ASC">Mais antigas</option>
              <option value="VAL_DESC">Maior valor</option>
              <option value="VAL_ASC">Menor valor</option>
            </select>
          </div>
        </div>

        {/* Linha secundária: Tipo, chips de inquilinos selecionados e CSV */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "ALL", label: "Todos" },
              { key: "INCOME", label: "Entradas" },
              { key: "EXPENSE", label: "Saídas" },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setTypeFilter(pill.key)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  typeFilter === pill.key
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {pill.label}
              </button>
            ))}

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filtrar por origem"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="ALL">Todas origens</option>
              <option value="ofx">OFX</option>
              <option value="csv">CSV</option>
              <option value="manual">Manual</option>
            </select>

            {rentalsEnabled &&
              selectedTenantIds.map((id) => {
                const t = tenants.find((item) => item.id === id);
                if (!t) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    {t.unit ? `${t.unit} · ${t.name}` : t.name}
                    <button
                      type="button"
                      onClick={() => toggleTenantInFilter(id)}
                      className="rounded-full p-0.5 hover:bg-blue-200/60 dark:hover:bg-blue-800"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenNewManual && (
              <button
                type="button"
                onClick={onOpenNewManual}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Lançamento Manual
              </button>
            )}

            <button
              type="button"
              disabled={filteredTransactions.length === 0}
              onClick={() =>
                exportTransactionsCSV(filteredTransactions, {
                  includeTenantColumn: rentalsEnabled,
                  tenantColumnLabel: trackingItemLabel,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>
      </div>

      {/* Faixa de Totais Filtrados */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="font-medium text-slate-600 dark:text-slate-300">
          {totals.count} lançamento{totals.count === 1 ? "" : "s"} encontrado
          {totals.count === 1 ? "" : "s"}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-emerald-600 dark:text-emerald-400">
            Entradas: <strong>{formatCurrency(totals.entradas)}</strong>
          </span>
          <span className="text-rose-600 dark:text-rose-400">
            Saídas: <strong>{formatCurrency(totals.saidas)}</strong>
          </span>
          <span className="text-slate-700 dark:text-slate-200">
            Saldo filtrado: <strong>{formatCurrency(totals.saldo)}</strong>
          </span>
        </div>
      </div>

      {/* Tabela de Extrato */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {filteredTransactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum lançamento corresponde aos filtros aplicados.
          </div>
        ) : (
          <div className="max-h-[620px] overflow-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Data</th>
                  <th className="px-4 py-3 font-semibold">Conta</th>
                  <th className="px-4 py-3 font-semibold">Descrição</th>
                  <th className="px-4 py-3 font-semibold">Categoria</th>
                  {rentalsEnabled && (
                    <th className="px-4 py-3 font-semibold">{trackingItemLabel}</th>
                  )}
                  <th className="px-4 py-3 text-right font-semibold">Valor</th>
                  {hasManualInView && (
                    <th className="px-3 py-3 text-right font-semibold">Ações</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredTransactions.map((tx) => {
                  const style = getCategoryStyle(
                    tx.categoria,
                    rules,
                    trackingCategoryName
                  );
                  const savedCat = justEditedMap[tx.id];
                  const selectedCatValue = tx.manualCategory || tx.categoria;
                  const hasMissingCatOption =
                    selectedCatValue &&
                    !allCategoryNames.includes(selectedCatValue);
                  const sourceBadge =
                    SOURCE_BADGES[tx.source || "ofx"] || SOURCE_BADGES.ofx;

                  return (
                    <tr
                      key={tx.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {tx.dateBR}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {tx.bankName || "OFX"}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${sourceBadge.cls}`}
                          >
                            {sourceBadge.label}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs text-slate-800 dark:text-slate-200">
                        <span className="line-clamp-2" title={tx.descricao}>
                          {tx.descricao}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedCatValue}
                            onChange={(e) =>
                              handleCategoryChange(tx, e.target.value)
                            }
                            aria-label={`Categoria de ${tx.descricao}`}
                            className={`rounded-lg border px-2 py-1 text-xs font-medium outline-none transition ${style.badge}`}
                          >
                            {tx.manualCategory && (
                              <option value="__AUTO__">
                                ↺ Automático
                              </option>
                            )}
                            {hasMissingCatOption && (
                              <option value={selectedCatValue}>
                                {selectedCatValue}
                              </option>
                            )}
                            {allCategoryNames.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>

                          {savedCat && (
                            <button
                              type="button"
                              onClick={() => handleSaveAsRule(tx, savedCat)}
                              title="Salvar palavra-chave como regra automática"
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                            >
                              <Sparkles className="h-3 w-3" />
                              Regra
                            </button>
                          )}
                        </div>
                      </td>
                      {rentalsEnabled && (
                        <td className="px-4 py-3">
                          {tx.valor > 0 ? (
                            <select
                              value={
                                tx.manualTenantId === "NONE"
                                  ? "NONE"
                                  : tx.manualTenantId || tx.tenantId || ""
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                onUpdateTransaction(tx.id, {
                                  manualTenantId: val === "" ? null : val,
                                });
                              }}
                              aria-label={`Vincular ${trackingItemLabel.toLowerCase()} a ${tx.descricao}`}
                              className="max-w-[160px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <option value="">Automático</option>
                              <option value="NONE">
                                Não é {trackingItemLabel.toLowerCase()}
                              </option>
                              {tenants.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.unit ? `${t.unit} · ${t.name}` : t.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-300 dark:text-slate-600">
                              —
                            </span>
                          )}
                        </td>
                      )}
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-semibold ${
                          tx.valor > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatCurrency(tx.valor)}
                      </td>
                      {hasManualInView && (
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          {tx.source === "manual" ? (
                            <div className="inline-flex items-center gap-1">
                              {onEditManualTransaction && (
                                <button
                                  type="button"
                                  onClick={() => onEditManualTransaction(tx)}
                                  title="Editar lançamento manual"
                                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {onDeleteManualTransaction &&
                                (confirmDeleteId === tx.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteManualTransaction(tx.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700"
                                  >
                                    Excluir
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(tx.id)}
                                    title="Excluir lançamento manual"
                                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-300 dark:text-slate-700">
                              —
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
