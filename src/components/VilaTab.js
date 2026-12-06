"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  computeTenantAnnualMatrix,
  computeTenantPeriodSummary,
  findDuplicateTenantGroups,
  formatCurrency,
  formatMonthLabel,
  getShortMonthNames,
  normalizeText,
} from "@/lib/categorizer";
import { DEFAULT_TRACKING_CONFIG } from "@/lib/defaults";
import ManagementCustomizer from "./ManagementCustomizer";
import { getTenantStatusMeta } from "./uiHelpers";

function TenantFormModal({
  initialTenant,
  itemLabel = DEFAULT_TRACKING_CONFIG.trackingItemLabel,
  unitLabel = DEFAULT_TRACKING_CONFIG.trackingUnitLabel,
  onClose,
  onSave,
}) {
  const [name, setName] = useState(initialTenant?.name || "");
  const [unit, setUnit] = useState(initialTenant?.unit || "");
  const [expectedAmount, setExpectedAmount] = useState(
    initialTenant?.expectedAmount ? String(initialTenant.expectedAmount) : ""
  );
  const [dueDay, setDueDay] = useState(
    initialTenant?.dueDay ? String(initialTenant.dueDay) : "5"
  );
  const [keywordsText, setKeywordsText] = useState(
    (initialTenant?.keywords || []).join(", ")
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const parsedAmount = Number.parseFloat(
      String(expectedAmount || "0").replace(",", ".")
    );
    const parsedDue = Number.parseInt(dueDay || "5", 10);
    const extraKeywords = keywordsText
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k.length >= 2);

    const uniqueKeywords = Array.from(new Set([trimmedName, ...extraKeywords]));

    onSave({
      id:
        initialTenant?.id ||
        `tenant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      unit: unit.trim(),
      expectedAmount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0,
      dueDay:
        Number.isFinite(parsedDue) && parsedDue >= 1 && parsedDue <= 31
          ? parsedDue
          : 5,
      keywords: uniqueKeywords,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialTenant ? `Editar ${itemLabel}` : `Adicionar ${itemLabel}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nome ({itemLabel}) *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Ana Clara Ferreira"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                {unitLabel}
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Valor Esperado (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={expectedAmount}
                onChange={(e) => setExpectedAmount(e.target.value)}
                placeholder="950.00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Dia de Vencimento
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Palavras-chave / Pagadores alternativos (separados por vírgula)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="Ex: JOAO SOUZA, PIX CASA 01"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Útil quando o Pix vem no nome de um familiar ou cônjuge.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Salvar {itemLabel}
            </button>
          </div>
        </form>
      </div>
    );
  }

export default function VilaTab({
  moduleName = DEFAULT_TRACKING_CONFIG.rentalModuleName,
  itemLabel = DEFAULT_TRACKING_CONFIG.trackingItemLabel,
  itemPlural = DEFAULT_TRACKING_CONFIG.trackingItemPlural,
  unitLabel = DEFAULT_TRACKING_CONFIG.trackingUnitLabel,
  categoryName = DEFAULT_TRACKING_CONFIG.trackingCategoryName,
  settings,
  onUpdateSettings,
  tenants,
  classifiedPeriodTxs,
  allClassifiedTxs,
  selectedMonth,
  selectedTenantIds,
  onChangeSelectedTenantIds,
  onSaveTenant,
  onDeleteTenant,
  onOpenTenantPicker,
  onMergeDuplicateTenants,
  onFilterSelectedInExtrato,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editingTenant, setEditingTenant] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [onlySelectedInMatrix, setOnlySelectedInMatrix] = useState(true);
  const [selectedYearOverride, setSelectedYearOverride] = useState(null);

  const periodSummary = useMemo(
    () => computeTenantPeriodSummary(tenants, classifiedPeriodTxs),
    [tenants, classifiedPeriodTxs]
  );

  const duplicateGroups = useMemo(
    () => findDuplicateTenantGroups(tenants),
    [tenants]
  );

  const filteredSummary = useMemo(() => {
    const q = normalizeText(searchQuery);
    return periodSummary.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        item.tenant.name,
        item.tenant.unit,
        ...(item.tenant.keywords || []),
      ]
        .map(normalizeText)
        .join(" ");
      return haystack.includes(q);
    });
  }, [periodSummary, searchQuery, statusFilter]);

  const selectedSet = useMemo(
    () => new Set(selectedTenantIds),
    [selectedTenantIds]
  );

  const selectionTotals = useMemo(() => {
    const selectedItems = periodSummary.filter((s) =>
      selectedSet.has(s.tenant.id)
    );
    const received = selectedItems.reduce((acc, s) => acc + s.received, 0);
    const expected = selectedItems.reduce((acc, s) => acc + s.expected, 0);
    return {
      count: selectedItems.length,
      received,
      expected,
      diff: received - expected,
    };
  }, [periodSummary, selectedSet]);

  const availableYears = useMemo(() => {
    const years = new Set(
      allClassifiedTxs
        .map((t) => (t.monthKey ? t.monthKey.slice(0, 4) : ""))
        .filter(Boolean)
    );
    if (years.size === 0) {
      years.add(String(new Date().getFullYear()));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [allClassifiedTxs]);

  const activeYear = selectedYearOverride || availableYears[0];

  const matrixTenants = useMemo(() => {
    const visibleTenants = filteredSummary.map((s) => s.tenant);
    if (selectedTenantIds.length > 0 && onlySelectedInMatrix) {
      return visibleTenants.filter((t) => selectedSet.has(t.id));
    }
    return visibleTenants;
  }, [filteredSummary, selectedTenantIds, onlySelectedInMatrix, selectedSet]);

  const annualMatrix = useMemo(
    () => computeTenantAnnualMatrix(matrixTenants, allClassifiedTxs, activeYear),
    [matrixTenants, allClassifiedTxs, activeYear]
  );

  const monthNames = getShortMonthNames();

  const toggleTenant = (tenantId) => {
    if (selectedSet.has(tenantId)) {
      onChangeSelectedTenantIds(
        selectedTenantIds.filter((id) => id !== tenantId)
      );
    } else {
      onChangeSelectedTenantIds([...selectedTenantIds, tenantId]);
    }
  };

  const selectAllVisible = () => {
    const next = new Set(selectedTenantIds);
    for (const item of filteredSummary) {
      next.add(item.tenant.id);
    }
    onChangeSelectedTenantIds(Array.from(next));
  };

  const selectPendingVisible = () => {
    const next = new Set(selectedTenantIds);
    for (const item of filteredSummary) {
      if (item.status !== "paid") {
        next.add(item.tenant.id);
      }
    }
    onChangeSelectedTenantIds(Array.from(next));
  };

  const clearSelection = () => {
    onChangeSelectedTenantIds([]);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              {moduleName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Busque e marque vários {itemPlural.toLowerCase()} de uma só vez para acompanhar recebimentos em &ldquo;{categoryName}&rdquo; e filtrar o extrato ({formatMonthLabel(selectedMonth)}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onUpdateSettings && (
              <button
                type="button"
                onClick={() => setIsCustomizing((v) => !v)}
                aria-expanded={isCustomizing}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  isCustomizing
                    ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Personalizar
              </button>
            )}

            <button
              type="button"
              onClick={onOpenTenantPicker}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
            >
              <UserPlus className="h-4 w-4" />
              Selecionar do Extrato
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTenant(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Adicionar {itemLabel}
            </button>
          </div>
        </div>

        {isCustomizing && onUpdateSettings && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Personalizar nome e campos desta gestão
              </p>
              <button
                type="button"
                onClick={() => setIsCustomizing(false)}
                className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Fechar
              </button>
            </div>
            <ManagementCustomizer
              settings={settings}
              onUpdateSettings={onUpdateSettings}
            />
          </div>
        )}
      </div>

      {/* Aviso se já houver registros duplicados salvos anteriormente */}
      {duplicateGroups.length > 0 && onMergeDuplicateTenants && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs dark:border-amber-800/70 dark:bg-amber-950/40">
          <div className="text-amber-900 dark:text-amber-200">
            <strong>{duplicateGroups.length}</strong> pessoa
            {duplicateGroups.length > 1 ? "s aparecem repetidas" : " aparece repetida"} na sua lista de {itemPlural.toLowerCase()} ({duplicateGroups.map((g) => g.canonicalLabel).join(", ")}).
          </div>
          <button
            type="button"
            onClick={onMergeDuplicateTenants}
            className="rounded-xl bg-amber-600 px-3.5 py-1.5 font-semibold text-white transition hover:bg-amber-700"
          >
            Unificar duplicados
          </button>
        </div>
      )}

      {/* Barra dinâmica de Busca + Seleção Múltipla */}
      {tenants.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Buscar ${itemLabel.toLowerCase()} por nome, ${unitLabel.toLowerCase()} ou apelido...`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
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

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "ALL", label: "Todos" },
                { key: "paid", label: "Pagos" },
                { key: "partial", label: "Parciais" },
                { key: "pending", label: "Pendentes" },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === pill.key
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Seleção rápida:
              </span>
              <button
                type="button"
                onClick={selectAllVisible}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Marcar visíveis ({filteredSummary.length})
              </button>
              <button
                type="button"
                onClick={selectPendingVisible}
                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                Marcar pendentes
              </button>
              {selectedTenantIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Limpar seleção ({selectedTenantIds.length})
                </button>
              )}
            </div>

            <span className="text-slate-400 dark:text-slate-500">
              {filteredSummary.length} de {tenants.length} exibidos
            </span>
          </div>

          {/* Banner dinâmico quando múltiplos inquilinos estão selecionados */}
          {selectionTotals.count > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/90 p-3.5 dark:border-blue-800/70 dark:bg-blue-950/40 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                <span className="font-semibold text-blue-800 dark:text-blue-200">
                  {selectionTotals.count} selecionado
                  {selectionTotals.count > 1 ? "s" : ""}
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Recebido:{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(selectionTotals.received)}
                  </strong>
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Esperado:{" "}
                  <strong>{formatCurrency(selectionTotals.expected)}</strong>
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Diferença:{" "}
                  <strong
                    className={
                      selectionTotals.diff >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }
                  >
                    {formatCurrency(selectionTotals.diff)}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                onClick={onFilterSelectedInExtrato}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                Filtrar selecionados no Extrato
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Grade de Cadastros */}
      {tenants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <Building2 className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">
            Nenhum registro de {itemLabel.toLowerCase()} cadastrado ainda
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Os nomes não ficam fixos no código. Use &ldquo;Selecionar do Extrato&rdquo; para buscar e marcar vários pagadores de uma vez diretamente dos seus arquivos OFX, ou adicione manualmente.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onOpenTenantPicker}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <UserPlus className="h-4 w-4" />
              Selecionar do Extrato
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTenant(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Plus className="h-4 w-4" />
              Cadastrar Manualmente
            </button>
          </div>
        </div>
      ) : filteredSummary.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Nenhum registro de {itemLabel.toLowerCase()} encontrado para a busca ou filtro selecionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredSummary.map((item) => {
            const isChecked = selectedSet.has(item.tenant.id);
            const meta = getTenantStatusMeta(item.status);
            const pct =
              item.expected > 0
                ? Math.min(100, Math.round((item.received / item.expected) * 100))
                : item.received > 0
                ? 100
                : 0;

            return (
              <div
                key={item.tenant.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition ${
                  isChecked
                    ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/30 dark:border-blue-500/80 dark:bg-blue-950/20"
                    : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        aria-label={`Marcar ${itemLabel.toLowerCase()} ${item.tenant.name}`}
                        onClick={() => toggleTenant(item.tenant.id)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          isChecked
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-300 bg-white hover:border-blue-400 dark:border-slate-600 dark:bg-slate-800"
                        }`}
                      >
                        {isChecked && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.tenant.unit && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {item.tenant.unit}
                            </span>
                          )}
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.tenant.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                          Vencimento dia {item.tenant.dueDay || 5}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.pillClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-baseline justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatCurrency(item.received)}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500">
                        Esperado: {formatCurrency(item.expected)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-2 rounded-full transition-all ${meta.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span>
                    {item.payments.length > 0
                      ? `${item.payments.length} pagto(s) · último ${item.payments[0].dateBR}`
                      : "Sem pagamento no período"}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTenant(item.tenant);
                        setIsFormOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      title={`Editar ${itemLabel.toLowerCase()}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTenant(item.tenant.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      title={`Remover ${itemLabel.toLowerCase()}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Histórico Mensal por Pagador (Matriz Anual) */}
      {tenants.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <CalendarDays className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Histórico Anual por {itemLabel} ({activeYear})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Acompanhe pagamentos mês a mês ao longo do ano.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedTenantIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlySelectedInMatrix((v) => !v)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    onlySelectedInMatrix
                      ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-600 dark:bg-blue-950/50 dark:text-blue-300"
                      : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {onlySelectedInMatrix
                    ? `Só selecionados (${selectedTenantIds.length})`
                    : "Mostrando todos"}
                </button>
              )}

              <select
                value={activeYear}
                onChange={(e) => setSelectedYearOverride(e.target.value)}
                aria-label="Selecionar ano da matriz"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">{itemLabel}</th>
                  {monthNames.map((m) => (
                    <th key={m} className="px-1.5 py-2.5 text-center font-semibold">
                      {m}
                    </th>
                  ))}
                  <th className="py-2.5 pl-3 text-right font-semibold">Total Ano</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {annualMatrix.map((row) => (
                  <tr
                    key={row.tenant.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-100">
                      <span className="block truncate max-w-[170px]">
                        {row.tenant.unit
                          ? `${row.tenant.unit} · ${row.tenant.name}`
                          : row.tenant.name}
                      </span>
                    </td>
                    {row.months.map((cell) => {
                      let badgeStyle =
                        "text-slate-300 dark:text-slate-700";
                      let label = "—";

                      if (cell.status === "paid") {
                        badgeStyle =
                          "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60";
                        label = `R$${Math.round(cell.received)}`;
                      } else if (cell.status === "partial") {
                        badgeStyle =
                          "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60";
                        label = `R$${Math.round(cell.received)}`;
                      } else if (cell.status === "pending") {
                        badgeStyle =
                          "bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60";
                        label = "Pend.";
                      }

                      return (
                        <td key={cell.monthKey} className="px-1 py-2 text-center">
                          <span
                            title={`${cell.monthKey}: ${formatCurrency(cell.received)}`}
                            className={`inline-block min-w-[46px] rounded-md px-1.5 py-1 text-[11px] font-medium ${badgeStyle}`}
                          >
                            {label}
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right font-semibold text-slate-800 dark:text-slate-100">
                      {formatCurrency(row.annualTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isFormOpen && (
        <TenantFormModal
          initialTenant={editingTenant}
          itemLabel={itemLabel}
          unitLabel={unitLabel}
          onClose={() => {
            setIsFormOpen(false);
            setEditingTenant(null);
          }}
          onSave={onSaveTenant}
        />
      )}
    </div>
  );
}
