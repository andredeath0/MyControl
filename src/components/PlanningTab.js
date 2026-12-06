"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  ReceiptText,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { formatCurrency, formatMonthLabel } from "@/lib/categorizer";
import {
  computeBudgetProgress,
  computeRecurringBillsStatus,
} from "@/lib/planning";
import { getCategoryStyle } from "./uiHelpers";

function createBillId() {
  return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function BillFormModal({ initialBill, expenseCategories, onClose, onSave }) {
  const [name, setName] = useState(initialBill?.name || "");
  const [amount, setAmount] = useState(
    initialBill?.amount ? String(initialBill.amount) : ""
  );
  const [dueDay, setDueDay] = useState(
    initialBill?.dueDay ? String(initialBill.dueDay) : "10"
  );
  const [category, setCategory] = useState(
    initialBill?.category || expenseCategories[0] || "Contas Fixas"
  );
  const [keywordsText, setKeywordsText] = useState(
    (initialBill?.keywords || []).join(", ")
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const parsedAmount = Number.parseFloat(
      String(amount || "0").replace(",", ".")
    );
    const parsedDue = Number.parseInt(dueDay || "10", 10);

    const parsedKeywords = keywordsText
      .split(",")
      .map((k) => k.trim().toUpperCase())
      .filter((k) => k.length >= 2);

    const fallbackKeyword = cleanName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .trim();

    onSave({
      id: initialBill?.id || createBillId(),
      name: cleanName,
      category,
      amount:
        Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0,
      dueDay:
        Number.isFinite(parsedDue) && parsedDue >= 1 && parsedDue <= 31
          ? parsedDue
          : 10,
      keywords:
        parsedKeywords.length > 0
          ? Array.from(new Set(parsedKeywords))
          : fallbackKeyword.length >= 2
          ? [fallbackKeyword]
          : [],
      paidMonths: initialBill?.paidMonths || {},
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
            {initialBill ? "Editar Conta Fixa" : "Nova Conta a Pagar / Recorrente"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Nome da Conta *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Internet Fibra, Aluguel, Energia..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Valor Previsto (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="120,00"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Categoria
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {expenseCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Palavras-chave para baixa automática no extrato (separadas por vírgula)
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="Ex: VIVO FIBRA, INTERNET"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Se alguma saída do OFX/CSV ou lançamento manual contiver uma dessas palavras no mês, a conta é marcada como paga automaticamente.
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
            Salvar Conta
          </button>
        </div>
      </form>
    </div>
  );
}

export default function PlanningTab({
  classifiedMonthTxs,
  effectiveMonthKey,
  isAllMonthsSelected,
  rules,
  budgets,
  recurringBills,
  onSetBudget,
  onSaveBill,
  onDeleteBill,
  onToggleBillPaid,
  onPayBillAndRecordTx,
  onOpenExtratoWithCategory,
}) {
  const [newBudgetCat, setNewBudgetCat] = useState("");
  const [newBudgetLimit, setNewBudgetLimit] = useState("");
  const [draftLimits, setDraftLimits] = useState({});
  const [editingBill, setEditingBill] = useState(null);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);

  const budgetProgress = useMemo(
    () => computeBudgetProgress(classifiedMonthTxs, budgets, rules),
    [classifiedMonthTxs, budgets, rules]
  );

  const billsStatus = useMemo(
    () =>
      computeRecurringBillsStatus(
        recurringBills,
        classifiedMonthTxs,
        effectiveMonthKey
      ),
    [recurringBills, classifiedMonthTxs, effectiveMonthKey]
  );

  const unbudgetedCategories = useMemo(
    () =>
      budgetProgress.items
        .filter((i) => i.limit <= 0)
        .map((i) => i.category),
    [budgetProgress.items]
  );

  const expenseCategories = useMemo(
    () => budgetProgress.items.map((i) => i.category),
    [budgetProgress.items]
  );

  const activeNewBudgetCat =
    newBudgetCat && unbudgetedCategories.includes(newBudgetCat)
      ? newBudgetCat
      : unbudgetedCategories[0] || "";

  const handleAddBudget = (e) => {
    e.preventDefault();
    if (!activeNewBudgetCat) return;
    const val = Number.parseFloat(String(newBudgetLimit || "0").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) return;
    onSetBudget(activeNewBudgetCat, val);
    setNewBudgetLimit("");
    setNewBudgetCat("");
  };

  const commitDraftLimit = (category, fallbackLimit) => {
    if (draftLimits[category] === undefined) return;
    const raw = String(draftLimits[category]).trim();
    setDraftLimits((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });

    if (!raw) {
      onSetBudget(category, 0);
      return;
    }
    const parsed = Number.parseFloat(raw.replace(",", "."));
    if (Number.isFinite(parsed) && parsed !== fallbackLimit) {
      onSetBudget(category, parsed > 0 ? parsed : 0);
    }
  };

  return (
    <div className="space-y-6">
      {isAllMonthsSelected && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
          O filtro global está em <strong>Todos os meses</strong>; metas de orçamento e contas a pagar estão exibindo o mês de referência{" "}
          <strong>{formatMonthLabel(effectiveMonthKey)}</strong>.
        </div>
      )}

      {/* Bloco 1: Orçamento Mensal por Categoria */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Target className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Orçamento Mensal por Categoria ({formatMonthLabel(effectiveMonthKey)})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Defina um teto mensal para seus gastos e receba alertas visuais ao chegar em 80% ou ultrapassar 100%.
            </p>
          </div>

          {budgetProgress.budgetedItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Orçado: <strong>{formatCurrency(budgetProgress.totalBudget)}</strong>
              </span>
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Gasto:{" "}
                <strong>
                  {formatCurrency(budgetProgress.totalSpentInBudgeted)}
                </strong>
              </span>
              {budgetProgress.alertCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {budgetProgress.alertCount} em alerta
                </span>
              )}
            </div>
          )}
        </div>

        {/* Lista de categorias com meta */}
        {budgetProgress.budgetedItems.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {budgetProgress.budgetedItems.map((item) => {
              const style = getCategoryStyle(item.category, rules);
              const barColor =
                item.status === "exceeded"
                  ? "bg-rose-500"
                  : item.status === "warning"
                  ? "bg-amber-500"
                  : "bg-emerald-500";
              const badgeMeta =
                item.status === "exceeded"
                  ? {
                      text: `${item.pct}% · Excedido`,
                      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
                    }
                  : item.status === "warning"
                  ? {
                      text: `${item.pct}% · Atenção`,
                      cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
                    }
                  : {
                      text: `${item.pct}%`,
                      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
                    };

              const inputVal =
                draftLimits[item.category] !== undefined
                  ? draftLimits[item.category]
                  : String(item.limit);

              return (
                <div
                  key={item.category}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenExtratoWithCategory(item.category)}
                      className="flex min-w-0 items-center gap-2 text-left text-sm font-semibold text-slate-800 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                      <span className="truncate">{item.category}</span>
                    </button>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeMeta.cls}`}
                    >
                      {badgeMeta.text}
                    </span>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-2 rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(2, item.pct))}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      Gasto: <strong>{formatCurrency(item.spent)}</strong>{" "}
                      <span
                        className={
                          item.remaining >= 0
                            ? "text-slate-400"
                            : "font-medium text-rose-600 dark:text-rose-400"
                        }
                      >
                        (
                        {item.remaining >= 0
                          ? `restam ${formatCurrency(item.remaining)}`
                          : `passou ${formatCurrency(Math.abs(item.remaining))}`}
                        )
                      </span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">Meta R$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={inputVal}
                        onChange={(e) =>
                          setDraftLimits((prev) => ({
                            ...prev,
                            [item.category]: e.target.value,
                          }))
                        }
                        onBlur={() => commitDraftLimit(item.category, item.limit)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label={`Limite mensal de ${item.category}`}
                        className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => onSetBudget(item.category, 0)}
                        title="Remover meta"
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Nenhuma meta de orçamento definida ainda. Escolha uma categoria abaixo para começar.
          </div>
        )}

        {/* Adicionar nova meta */}
        {unbudgetedCategories.length > 0 && (
          <form
            onSubmit={handleAddBudget}
            className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Nova meta:
            </span>
            <select
              value={activeNewBudgetCat}
              onChange={(e) => setNewBudgetCat(e.target.value)}
              aria-label="Categoria para nova meta"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {unbudgetedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={newBudgetLimit}
              onChange={(e) => setNewBudgetLimit(e.target.value)}
              placeholder="Limite mensal (R$)"
              className="w-40 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Definir Meta
            </button>
          </form>
        )}
      </div>

      {/* Bloco 2: Contas a Pagar / Despesas Recorrentes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <CalendarClock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Contas a Pagar & Recorrentes ({formatMonthLabel(effectiveMonthKey)})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Cadastre despesas fixas do mês. O sistema identifica pagamentos no extrato automaticamente ou permite dar baixa em 1 clique.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBill(null);
              setIsBillModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Nova Conta Fixa
          </button>
        </div>

        {billsStatus.items.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Previsto
              </span>
              <p className="mt-0.5 text-lg font-bold text-slate-800 dark:text-slate-100">
                {formatCurrency(billsStatus.totalExpected)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Já Pago ({billsStatus.paidCount}/{billsStatus.items.length})
              </span>
              <p className="mt-0.5 text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {formatCurrency(billsStatus.totalPaid)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/70 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Falta Pagar ({billsStatus.pendingCount + billsStatus.overdueCount})
              </span>
              <p className="mt-0.5 text-lg font-bold text-amber-700 dark:text-amber-300">
                {formatCurrency(billsStatus.totalRemaining)}
              </p>
            </div>
          </div>
        )}

        {billsStatus.items.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
            <ReceiptText className="mx-auto h-9 w-9 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Nenhuma conta fixa cadastrada ainda
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Adicione luz, água, internet, aluguel ou assinaturas para acompanhar o que já foi pago no mês.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {billsStatus.items.map((item) => {
              const { bill, status, dueDay, expectedAmount, paidAmount, matchedTx } =
                item;
              const style = getCategoryStyle(bill.category, rules);

              let statusBadge;
              if (status === "paid_auto") {
                statusBadge = (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Pago · Automático
                  </span>
                );
              } else if (status === "paid_manual") {
                statusBadge = (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Pago · Manual
                  </span>
                );
              } else if (status === "overdue") {
                statusBadge = (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300">
                    <AlertTriangle className="h-3 w-3" />
                    Atrasada
                  </span>
                );
              } else {
                statusBadge = (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
                    Pendente
                  </span>
                );
              }

              return (
                <div
                  key={bill.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Dia {String(dueDay).padStart(2, "0")}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {bill.name}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.badge}`}
                      >
                        {bill.category}
                      </span>
                      {statusBadge}
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Previsto: <strong>{formatCurrency(expectedAmount)}</strong>
                      {(status === "paid_auto" || status === "paid_manual") && (
                        <>
                          {" "}
                          · Pago: <strong>{formatCurrency(paidAmount)}</strong>
                        </>
                      )}
                      {matchedTx && (
                        <span className="ml-1 font-mono text-[11px] text-slate-400">
                          ({matchedTx.dateBR} · {matchedTx.descricao})
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(status === "pending" || status === "overdue") && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onPayBillAndRecordTx(bill, effectiveMonthKey)
                          }
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Pagar e lançar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleBillPaid(bill.id, effectiveMonthKey, true)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Marcar paga
                        </button>
                      </>
                    )}

                    {status === "paid_manual" && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBillPaid(bill.id, effectiveMonthKey, false)
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Desmarcar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingBill(bill);
                        setIsBillModalOpen(true);
                      }}
                      title="Editar conta"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBill(bill.id)}
                      title="Excluir conta"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isBillModalOpen && (
        <BillFormModal
          key={editingBill?.id || "new-bill"}
          initialBill={editingBill}
          expenseCategories={expenseCategories}
          onClose={() => {
            setIsBillModalOpen(false);
            setEditingBill(null);
          }}
          onSave={onSaveBill}
        />
      )}
    </div>
  );
}
