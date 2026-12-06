"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, X } from "lucide-react";
import { normalizeText } from "@/lib/categorizer";

function createManualTxId() {
  return `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const SUGGESTED_ACCOUNTS = [
  "Carteira / Dinheiro",
  "Conta Corrente",
  "Cartão de Crédito",
  "Poupança",
];

export default function ManualTransactionModal({
  initialTx = null,
  defaultDate,
  rules = [],
  tenants = [],
  rentalsEnabled = false,
  trackingCategoryName = "Recebimentos",
  trackingItemLabel = "Cliente",
  existingAccounts = [],
  onClose,
  onSave,
}) {
  const isEditing = Boolean(initialTx);
  const [type, setType] = useState(
    initialTx && initialTx.valor > 0 ? "income" : "expense"
  );
  const [amount, setAmount] = useState(
    initialTx ? String(Math.abs(initialTx.valor)) : ""
  );
  const [date, setDate] = useState(initialTx?.date || defaultDate || "");
  const [descricao, setDescricao] = useState(initialTx?.descricao || "");
  const [accountLabel, setAccountLabel] = useState(
    initialTx?.accountLabel || "Carteira / Dinheiro"
  );
  const [category, setCategory] = useState(
    initialTx?.manualCategory || "__AUTO__"
  );
  const [tenantId, setTenantId] = useState(initialTx?.manualTenantId || "");

  const categoryOptions = useMemo(() => {
    const names = [];
    const seen = new Set();
    const pushName = (name) => {
      if (!name || seen.has(name)) return;
      seen.add(name);
      names.push(name);
    };

    if (rentalsEnabled && type === "income") {
      pushName(trackingCategoryName);
    }

    for (const rule of rules || []) {
      if (type === "income" && rule.type === "expense") continue;
      if (type === "expense" && rule.type === "income") continue;
      pushName(rule.name);
    }

    pushName(type === "income" ? "Outras Entradas" : "Outros");

    if (category && category !== "__AUTO__" && !seen.has(category)) {
      pushName(category);
    }

    return names;
  }, [rules, rentalsEnabled, trackingCategoryName, type, category]);

  const accountSuggestions = useMemo(() => {
    const set = new Set([
      ...SUGGESTED_ACCOUNTS,
      ...(existingAccounts || []).map((a) => a.label).filter(Boolean),
    ]);
    return Array.from(set);
  }, [existingAccounts]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedAmount = Number.parseFloat(String(amount || "0").replace(",", "."));
    const cleanDesc = descricao.trim();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || !cleanDesc || !date) {
      return;
    }

    const signedValue =
      type === "income" ? Math.abs(parsedAmount) : -Math.abs(parsedAmount);
    const rounded = Math.round(signedValue * 100) / 100;

    const cleanAccount = accountLabel.trim() || "Carteira / Dinheiro";
    const slug =
      normalizeText(cleanAccount)
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "carteira";
    const accountKey = initialTx?.accountKey || `manual::${slug}`;

    const [y, m, d] = date.split("-");
    const monthKey = `${y}-${m}`;
    const dateBR = `${d}/${m}/${y}`;
    const txId = initialTx?.id || createManualTxId();

    onSave({
      id: txId,
      dedupKey: initialTx?.dedupKey || txId,
      fitid: initialTx?.fitid || "",
      date,
      monthKey,
      dateBR,
      descricao: cleanDesc,
      valor: rounded,
      trnType: rounded > 0 ? "CREDIT" : "DEBIT",
      source: "manual",
      accountKey,
      accountLabel: cleanAccount,
      bankName: cleanAccount,
      importBatchId: null,
      manualCategory: category === "__AUTO__" ? null : category,
      manualTenantId:
        rentalsEnabled && type === "income" ? tenantId || null : null,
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
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isEditing ? "Editar Lançamento Manual" : "Novo Lançamento Manual"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ideal para gastos em dinheiro, Pix avulso ou receitas fora do extrato.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toggle Despesa / Receita */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setType("expense")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              type === "expense"
                ? "bg-white text-rose-600 shadow-2xs dark:bg-slate-900 dark:text-rose-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <ArrowDownRight className="h-4 w-4" />
            Despesa (Saída)
          </button>
          <button
            type="button"
            onClick={() => setType("income")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              type === "income"
                ? "bg-white text-emerald-600 shadow-2xs dark:bg-slate-900 dark:text-emerald-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <ArrowUpRight className="h-4 w-4" />
            Receita (Entrada)
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Data *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Descrição *
            </label>
            <input
              type="text"
              required
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder={
                type === "income"
                  ? "Ex: Salário, Projeto Freelance, Recebimento..."
                  : "Ex: Supermercado, Padaria, Almoço..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Conta / Origem
              </label>
              <input
                type="text"
                list="manual-accounts-list"
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder="Carteira / Dinheiro"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <datalist id="manual-accounts-list">
                {accountSuggestions.map((acc) => (
                  <option key={acc} value={acc} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Categoria do lançamento"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="__AUTO__">Automática (pelas regras)</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {rentalsEnabled && type === "income" && tenants.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Vincular {trackingItemLabel.toLowerCase()} (opcional)
              </label>
              <select
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">Automático</option>
                <option value="NONE">
                  Não vincular ({trackingItemLabel.toLowerCase()})
                </option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.unit ? `${t.unit} · ${t.name}` : t.name}
                  </option>
                ))}
              </select>
            </div>
          )}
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
            {isEditing ? "Salvar Alterações" : "Adicionar Lançamento"}
          </button>
        </div>
      </form>
    </div>
  );
}
