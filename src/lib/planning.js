import {
  formatMonthLabel,
  matchesKeyword,
  normalizeText,
} from "./categorizer.js";

export function getPreviousCalendarMonth(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return null;
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  if (month <= 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, "0")}`;
}

function calcPctDelta(current, previous) {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

/**
 * Compara o mês selecionado com o mês anterior disponível (retorna null quando "ALL" ou sem histórico anterior).
 */
export function computeMonthOverMonthComparison(
  allClassifiedTxs = [],
  selectedMonth
) {
  if (!selectedMonth || selectedMonth === "ALL") return null;

  const byMonth = new Map();
  for (const tx of allClassifiedTxs || []) {
    if (!tx.monthKey) continue;
    const acc = byMonth.get(tx.monthKey) || {
      entradas: 0,
      saidas: 0,
      saldo: 0,
    };
    if (tx.valor > 0) acc.entradas += tx.valor;
    else acc.saidas += Math.abs(tx.valor);
    acc.saldo = acc.entradas - acc.saidas;
    byMonth.set(tx.monthKey, acc);
  }

  const current = byMonth.get(selectedMonth);
  if (!current) return null;

  const sortedMonths = Array.from(byMonth.keys()).sort();
  const prevCalendar = getPreviousCalendarMonth(selectedMonth);
  let prevMonthKey = null;

  if (prevCalendar && byMonth.has(prevCalendar)) {
    prevMonthKey = prevCalendar;
  } else {
    const idx = sortedMonths.indexOf(selectedMonth);
    if (idx > 0) {
      prevMonthKey = sortedMonths[idx - 1];
    }
  }

  if (!prevMonthKey) return null;
  const previous = byMonth.get(prevMonthKey);

  return {
    prevMonthKey,
    prevLabel: formatMonthLabel(prevMonthKey),
    current,
    previous,
    entradasDeltaPct: calcPctDelta(current.entradas, previous.entradas),
    saidasDeltaPct: calcPctDelta(current.saidas, previous.saidas),
    saldoDeltaPct: calcPctDelta(current.saldo, previous.saldo),
  };
}

/**
 * Calcula progresso dos orçamentos mensais por categoria de despesa.
 */
export function computeBudgetProgress(
  classifiedMonthTxs = [],
  budgets = {},
  rules = []
) {
  const spentByCategory = {};
  for (const tx of classifiedMonthTxs || []) {
    if (tx.valor < 0) {
      spentByCategory[tx.categoria] =
        (spentByCategory[tx.categoria] || 0) + Math.abs(tx.valor);
    }
  }

  const categoryOrder = [];
  const seen = new Set();
  const addCat = (name) => {
    const clean = String(name || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    categoryOrder.push(clean);
  };

  for (const rule of rules || []) {
    if (rule.type !== "income") {
      addCat(rule.name);
    }
  }
  addCat("Outros");
  for (const key of Object.keys(budgets || {})) addCat(key);
  for (const key of Object.keys(spentByCategory)) addCat(key);

  const items = categoryOrder.map((category) => {
    const limit = Number(budgets?.[category]) || 0;
    const spent = Math.round((spentByCategory[category] || 0) * 100) / 100;
    const remaining = Math.round((limit - spent) * 100) / 100;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

    let status = "none";
    if (limit > 0) {
      if (pct >= 100) status = "exceeded";
      else if (pct >= 80) status = "warning";
      else status = "ok";
    }

    return {
      category,
      limit,
      spent,
      remaining,
      pct,
      status,
    };
  });

  const budgetedItems = items
    .filter((item) => item.limit > 0)
    .sort((a, b) => b.pct - a.pct);

  const totalBudget = budgetedItems.reduce((sum, item) => sum + item.limit, 0);
  const totalSpentInBudgeted = budgetedItems.reduce(
    (sum, item) => sum + item.spent,
    0
  );
  const alertCount = budgetedItems.filter(
    (item) => item.status === "warning" || item.status === "exceeded"
  ).length;
  const exceededCount = budgetedItems.filter(
    (item) => item.status === "exceeded"
  ).length;

  return {
    items,
    budgetedItems,
    totalBudget: Math.round(totalBudget * 100) / 100,
    totalSpentInBudgeted: Math.round(totalSpentInBudgeted * 100) / 100,
    alertCount,
    exceededCount,
  };
}

/**
 * Avalia o status das contas a pagar / recorrentes para um mês específico (baixa automática ou manual).
 */
export function computeRecurringBillsStatus(
  recurringBills = [],
  classifiedMonthTxs = [],
  monthKey,
  referenceDate = new Date()
) {
  const refYear = referenceDate.getFullYear();
  const refMonth = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const todayMonthKey = `${refYear}-${refMonth}`;
  const todayDay = referenceDate.getDate();

  const effectiveMonthKey =
    monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : todayMonthKey;

  const expenseTxs = (classifiedMonthTxs || []).filter(
    (tx) => tx.valor < 0 && (!tx.monthKey || tx.monthKey === effectiveMonthKey)
  );

  const items = (recurringBills || [])
    .map((bill) => {
      const expectedAmount = Number(bill.amount) || 0;
      const dueDay = Number(bill.dueDay) || 5;
      const manualEntry = bill.paidMonths?.[effectiveMonthKey] || null;

      let status = "pending";
      let paidAmount = 0;
      let matchedTx = null;
      let paidMeta = null;

      if (manualEntry) {
        status = "paid_manual";
        paidAmount = Number(manualEntry.amount) || expectedAmount;
        paidMeta = manualEntry;
      } else {
        const searchTerms = [bill.name, ...(bill.keywords || [])]
          .map((k) => normalizeText(k))
          .filter((k) => k.length >= 2);

        const candidates = expenseTxs.filter((tx) => {
          const normDesc = normalizeText(tx.descricao);
          return searchTerms.some((term) => matchesKeyword(normDesc, term));
        });

        if (candidates.length > 0) {
          candidates.sort(
            (a, b) =>
              Math.abs(Math.abs(a.valor) - expectedAmount) -
              Math.abs(Math.abs(b.valor) - expectedAmount)
          );
          matchedTx = candidates[0];
          status = "paid_auto";
          paidAmount = Math.abs(matchedTx.valor);
        } else if (
          effectiveMonthKey < todayMonthKey ||
          (effectiveMonthKey === todayMonthKey && todayDay > dueDay)
        ) {
          status = "overdue";
        }
      }

      return {
        bill,
        expectedAmount,
        dueDay,
        status,
        paidAmount: Math.round(paidAmount * 100) / 100,
        matchedTx,
        paidMeta,
      };
    })
    .sort((a, b) => a.dueDay - b.dueDay);

  const totalExpected = items.reduce((sum, i) => sum + i.expectedAmount, 0);
  const totalPaid = items.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalRemaining = items
    .filter((i) => i.status === "pending" || i.status === "overdue")
    .reduce((sum, i) => sum + i.expectedAmount, 0);

  const paidCount = items.filter(
    (i) => i.status === "paid_manual" || i.status === "paid_auto"
  ).length;
  const overdueCount = items.filter((i) => i.status === "overdue").length;
  const pendingCount = items.filter((i) => i.status === "pending").length;

  return {
    effectiveMonthKey,
    items,
    totalExpected: Math.round(totalExpected * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    totalRemaining: Math.round(totalRemaining * 100) / 100,
    paidCount,
    pendingCount,
    overdueCount,
  };
}
