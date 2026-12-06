"use client";

import { useMemo, useState } from "react";
import { Check, Search, UserPlus, Users, X } from "lucide-react";
import { formatCurrency, normalizeText } from "@/lib/categorizer";

export default function TenantPickerModal({
  isOpen,
  onClose,
  candidates,
  onConfirmAdd,
  moduleName = "Gestão de Recebimentos",
  itemLabel = "Cliente",
  itemPlural = "Clientes",
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [showAlreadyAdded, setShowAlreadyAdded] = useState(false);
  const [customAmounts, setCustomAmounts] = useState({});

  const filteredCandidates = useMemo(() => {
    const q = normalizeText(searchQuery);
    return (candidates || []).filter((item) => {
      if (!showAlreadyAdded && item.alreadyTenant) return false;
      if (!q) return true;
      return (
        normalizeText(item.label).includes(q) ||
        normalizeText(item.sampleDescription).includes(q)
      );
    });
  }, [candidates, searchQuery, showAlreadyAdded]);

  if (!isOpen) return null;

  const toggleKey = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const item of filteredCandidates) {
        if (!item.alreadyTenant) {
          next.add(item.key);
        }
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
  };

  const handleConfirm = () => {
    const chosen = (candidates || []).filter((c) => selectedKeys.has(c.key));
    if (chosen.length === 0) return;

    const newTenants = chosen.map((c, idx) => {
      const rawAmount = customAmounts[c.key];
      const parsedAmount =
        rawAmount !== undefined && rawAmount !== ""
          ? Number.parseFloat(String(rawAmount).replace(",", "."))
          : c.avgAmount;

      return {
        id: `tenant-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: c.label,
        unit: "",
        expectedAmount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0,
        dueDay: 5,
        keywords: Array.from(new Set([c.label, ...(c.aliases || [])])),
      };
    });

    onConfirmAdd(newTenants);
    setSelectedKeys(new Set());
    setSearchQuery("");
    onClose();
  };

  const selectedCount = selectedKeys.size;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Selecionar {itemPlural} do Extrato
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Busque e marque vários pagadores de uma só vez para cadastrar em {moduleName}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Barra de busca + ações rápidas */}
        <div className="space-y-3 border-b border-slate-200 bg-slate-50/70 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar nome do pagador ou descrição no extrato..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={selectAllVisible}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Marcar todos visíveis
              </button>
              {selectedCount > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-500 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                >
                  Limpar ({selectedCount})
                </button>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={showAlreadyAdded}
                onChange={(e) => setShowAlreadyAdded(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Mostrar já cadastrados
            </label>
          </div>
        </div>

        {/* Lista de pagadores encontrados */}
        <div className="flex-1 space-y-2 overflow-y-auto overflow-x-hidden p-4 sm:px-6">
          {filteredCandidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Nenhum pagador disponível para este filtro.
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Importe um arquivo OFX/CSV com entradas ou ative &ldquo;Mostrar já cadastrados&rdquo;.
              </p>
            </div>
          ) : (
            filteredCandidates.map((item) => {
              const checked = selectedKeys.has(item.key);
              const amountVal =
                customAmounts[item.key] !== undefined
                  ? customAmounts[item.key]
                  : String(item.avgAmount || "");

              return (
                <div
                  key={item.key}
                  className={`flex min-w-0 flex-col gap-3 rounded-xl border p-3.5 transition sm:flex-row sm:items-center sm:justify-between ${
                    checked
                      ? "border-blue-500 bg-blue-50/70 dark:border-blue-500/70 dark:bg-blue-950/30"
                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Selecionar ${item.label}`}
                      disabled={item.alreadyTenant}
                      onClick={() => !item.alreadyTenant && toggleKey(item.key)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        item.alreadyTenant
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800"
                          : checked
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800"
                      }`}
                    >
                      {(checked || item.alreadyTenant) && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <button
                      type="button"
                      disabled={item.alreadyTenant}
                      onClick={() => !item.alreadyTenant && toggleKey(item.key)}
                      className="min-w-0 flex-1 text-left disabled:cursor-default"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="break-words font-medium text-slate-900 dark:text-slate-100">
                          {item.label}
                        </span>
                        {item.alreadyTenant && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Já cadastrado
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {item.count} {item.count === 1 ? "entrada" : "entradas"}
                          {item.monthsCount > 0
                            ? ` em ${item.monthsCount} ${item.monthsCount === 1 ? "mês" : "meses"}`
                            : ""}
                        </span>
                      </div>
                      <p
                        title={item.sampleDescription}
                        className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400"
                      >
                        {item.sampleDescription}
                      </p>
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 pl-8 sm:justify-end sm:pl-0">
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                        Valor esperado (R$)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={item.alreadyTenant}
                        value={amountVal}
                        onChange={(e) =>
                          setCustomAmounts((prev) => ({
                            ...prev,
                            [item.key]: e.target.value,
                          }))
                        }
                        aria-label={`Valor esperado para ${item.label}`}
                        className="mt-0.5 w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div className="hidden min-w-[88px] whitespace-nowrap text-right sm:block">
                      <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                        Total detectado
                      </span>
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(item.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/60">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {selectedCount === 0
              ? "Marque um ou mais pagadores acima"
              : `${selectedCount} pagador${selectedCount > 1 ? "es" : ""} selecionado${selectedCount > 1 ? "s" : ""}`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              Adicionar {selectedCount > 0 ? selectedCount : ""}{" "}
              {selectedCount === 1
                ? itemLabel.toLowerCase()
                : itemPlural.toLowerCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
