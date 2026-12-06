import { RENTALS_CATEGORY } from "./defaults.js";
import { extractCounterpartyName, getCanonicalPersonKey } from "./ofxParser.js";

const MONTH_NAMES_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export function normalizeText(text) {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compara palavras-chave respeitando fronteiras de palavra para evitar falsos positivos
 * como "ELO" dentro de "PELO PIX" ou "GAS" dentro de "VARGAS".
 */
export function matchesKeyword(normDesc, rawKeyword) {
  const kw = normalizeText(rawKeyword);
  if (!normDesc || kw.length < 2) return false;

  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern =
    kw.length <= 4
      ? `(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`
      : `(?:^|[^A-Z0-9])${escaped}`;

  return new RegExp(pattern).test(normDesc);
}

export function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === "ALL") return "Todos os meses";
  const [year, month] = monthKey.split("-");
  const idx = Number.parseInt(month, 10) - 1;
  const shortName = MONTH_NAMES_SHORT[idx] || month;
  return `${shortName}/${year}`;
}

export function getShortMonthNames() {
  return MONTH_NAMES_SHORT;
}

export function matchTenant(tx, tenants) {
  if (!tenants || tenants.length === 0) return null;

  if (tx.manualTenantId === "NONE") {
    return null;
  }

  if (tx.manualTenantId) {
    const manual = tenants.find((t) => t.id === tx.manualTenantId);
    if (manual) return manual;
  }

  // Regra crítica: só associa automaticamente entradas positivas (evita confundir Pix enviado como aluguel)
  if (!(tx.valor > 0)) return null;

  const normDesc = normalizeText(tx.descricao);
  const canonicalDesc = getCanonicalPersonKey(tx.descricao);

  for (const tenant of tenants) {
    const rawTerms = [tenant.name, ...(tenant.keywords || [])];
    const matched = rawTerms.some((term) => {
      const norm = normalizeText(term);
      const canon = getCanonicalPersonKey(term);
      return (
        (norm.length >= 2 && normDesc.includes(norm)) ||
        (canon.length >= 2 && canonicalDesc.includes(canon))
      );
    });

    if (matched) {
      return tenant;
    }
  }

  return null;
}

function findBestRuleMatch(normDesc, valor, rules) {
  const eligible = (rules || []).filter((rule) => {
    if (rule.type === "income" && valor <= 0) return false;
    if (rule.type === "expense" && valor >= 0) return false;
    return true;
  });

  const specificRules = eligible.filter(
    (rule) => !rule.isFallback && rule.id !== "rule-pix"
  );
  const fallbackRules = eligible.filter(
    (rule) => rule.isFallback || rule.id === "rule-pix"
  );

  const pickLongestMatch = (ruleList) => {
    let bestRule = null;
    let bestLength = 0;

    for (const rule of ruleList) {
      for (const rawKw of rule.keywords || []) {
        const kw = normalizeText(rawKw);
        if (kw.length < 2) continue;
        if (matchesKeyword(normDesc, kw) && kw.length > bestLength) {
          bestRule = rule;
          bestLength = kw.length;
        }
      }
    }

    return bestRule ? bestRule.name : null;
  };

  return pickLongestMatch(specificRules) || pickLongestMatch(fallbackRules);
}

export function classifyTransactions(transactions, tenants, rules, options = {}) {
  const { rentalsEnabled = true, trackingCategoryName = RENTALS_CATEGORY } =
    options;
  const debtCategories = new Set(
    (rules || []).filter((r) => r.isDebt).map((r) => r.name)
  );

  return (transactions || []).map((tx) => {
    const matchedTenant = rentalsEnabled ? matchTenant(tx, tenants) : null;
    const normDesc = normalizeText(tx.descricao);

    let categoria = tx.manualCategory || null;

    if (rentalsEnabled && !categoria && matchedTenant && tx.valor > 0) {
      categoria = trackingCategoryName || RENTALS_CATEGORY;
    }

    if (!categoria) {
      categoria = findBestRuleMatch(normDesc, tx.valor, rules);
    }

    if (!categoria) {
      categoria = tx.valor > 0 ? "Outras Entradas" : "Outros";
    }

    return {
      ...tx,
      categoria,
      tenantId: matchedTenant ? matchedTenant.id : null,
      tenantName: matchedTenant ? matchedTenant.name : null,
      isDebt: debtCategories.has(categoria),
    };
  });
}

/**
 * Extrai pagadores únicos (1 linha por pessoa) das entradas do OFX para busca e seleção múltipla.
 */
export function extractCandidatePayers(transactions, tenants = []) {
  const existingTerms = new Set();
  for (const t of tenants) {
    const canonName = getCanonicalPersonKey(extractCounterpartyName(t.name));
    if (canonName) existingTerms.add(canonName);
    const rawName = getCanonicalPersonKey(t.name);
    if (rawName) existingTerms.add(rawName);
    for (const kw of t.keywords || []) {
      const norm = getCanonicalPersonKey(kw);
      if (norm) existingTerms.add(norm);
    }
  }

  const map = new Map();

  for (const tx of transactions || []) {
    if (!(tx.valor > 0)) continue;

    const cleanLabel = extractCounterpartyName(tx.descricao);
    const key = getCanonicalPersonKey(cleanLabel);
    if (!key || key.length < 2) continue;

    let current = map.get(key);
    if (!current) {
      current = {
        key,
        label: cleanLabel,
        sampleDescription: tx.descricao,
        count: 0,
        totalAmount: 0,
        lastDate: tx.date || "",
        months: new Set(),
        aliases: new Set([cleanLabel]),
        alreadyTenant: false,
      };
      map.set(key, current);
    }

    current.count += 1;
    current.totalAmount += tx.valor;
    current.aliases.add(cleanLabel);
    if (cleanLabel.length > current.label.length) {
      current.label = cleanLabel;
    }
    if (tx.monthKey) {
      current.months.add(tx.monthKey);
    }
    if ((tx.date || "") > current.lastDate) {
      current.lastDate = tx.date || "";
    }
  }

  // Mescla segura de abreviações/truncamentos de banco (ex: "MARIA EDUARDA SIL" -> "MARIA EDUARDA SILVA")
  const byLengthDesc = Array.from(map.values()).sort(
    (a, b) => b.key.length - a.key.length
  );
  const removedKeys = new Set();

  for (let i = byLengthDesc.length - 1; i >= 0; i -= 1) {
    const shortItem = byLengthDesc[i];
    if (removedKeys.has(shortItem.key)) continue;

    const shortWords = shortItem.key.split(" ");
    if (shortWords.length < 2) continue;

    const matches = byLengthDesc.filter((longItem) => {
      if (
        longItem.key === shortItem.key ||
        removedKeys.has(longItem.key) ||
        longItem.key.length <= shortItem.key.length
      ) {
        return false;
      }
      if (longItem.key.startsWith(`${shortItem.key} `)) return true;
      return shortItem.key.length >= 10 && longItem.key.startsWith(shortItem.key);
    });

    if (matches.length === 1) {
      const target = matches[0];
      target.count += shortItem.count;
      target.totalAmount += shortItem.totalAmount;
      for (const m of shortItem.months) target.months.add(m);
      for (const a of shortItem.aliases) target.aliases.add(a);
      if (shortItem.lastDate > target.lastDate) {
        target.lastDate = shortItem.lastDate;
      }
      removedKeys.add(shortItem.key);
    }
  }

  return byLengthDesc
    .filter((item) => !removedKeys.has(item.key))
    .map((item) => {
      const aliasList = Array.from(item.aliases);
      const allKeys = [item.key, ...aliasList.map(getCanonicalPersonKey)].filter(
        (k) => k.length >= 2
      );

      let alreadyTenant = false;
      for (const term of existingTerms) {
        if (term.length < 2) continue;
        if (allKeys.some((k) => k.includes(term) || term.includes(k))) {
          alreadyTenant = true;
          break;
        }
      }

      const monthsCount = Math.max(1, item.months.size);
      return {
        key: item.key,
        label: item.label,
        sampleDescription: item.sampleDescription,
        count: item.count,
        monthsCount: item.months.size,
        totalAmount: item.totalAmount,
        avgAmount: Math.round((item.totalAmount / monthsCount) * 100) / 100,
        lastDate: item.lastDate,
        aliases: aliasList,
        alreadyTenant,
      };
    })
    .sort((a, b) => {
      if (a.alreadyTenant !== b.alreadyTenant) return a.alreadyTenant ? 1 : -1;
      if (b.count !== a.count) return b.count - a.count;
      return b.lastDate.localeCompare(a.lastDate);
    });
}

/**
 * Detecta inquilinos já cadastrados que representam a mesma pessoa (para unificação em 1 clique).
 */
export function findDuplicateTenantGroups(tenants = []) {
  const groups = new Map();

  for (const tenant of tenants) {
    const cleaned = extractCounterpartyName(tenant.name);
    const key =
      getCanonicalPersonKey(cleaned) || getCanonicalPersonKey(tenant.name);
    if (!key) continue;

    const list = groups.get(key) || [];
    list.push({ tenant, cleanedName: cleaned });
    groups.set(key, list);
  }

  return Array.from(groups.entries())
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({
      key,
      canonicalLabel: list[0].cleanedName,
      items: list.map((entry) => entry.tenant),
    }));
}

/**
 * Calcula o status de pagamento por inquilino em um mês específico (ou no conjunto filtrado).
 */
export function computeTenantPeriodSummary(tenants, classifiedTxs) {
  return (tenants || []).map((tenant) => {
    const payments = (classifiedTxs || []).filter(
      (tx) => tx.tenantId === tenant.id && tx.valor > 0
    );
    const received = payments.reduce((sum, tx) => sum + tx.valor, 0);
    const expected = Number(tenant.expectedAmount) || 0;
    const diff = received - expected;

    let status = "pending";
    if (expected > 0) {
      if (received >= expected) status = "paid";
      else if (received > 0) status = "partial";
    } else if (received > 0) {
      status = "paid";
    }

    return {
      tenant,
      received,
      expected,
      diff,
      status,
      payments,
    };
  });
}

/**
 * Retorna a matriz anual Jan..Dez de status por inquilino.
 */
export function computeTenantAnnualMatrix(tenants, classifiedTxs, year) {
  const monthsWithData = new Set(
    (classifiedTxs || [])
      .filter((tx) => tx.monthKey && tx.monthKey.startsWith(`${year}-`))
      .map((tx) => tx.monthKey)
  );

  return (tenants || []).map((tenant) => {
    let annualTotal = 0;
    let paidMonths = 0;

    const months = Array.from({ length: 12 }, (_, idx) => {
      const mStr = String(idx + 1).padStart(2, "0");
      const monthKey = `${year}-${mStr}`;
      const hasData = monthsWithData.has(monthKey);

      const payments = (classifiedTxs || []).filter(
        (tx) =>
          tx.monthKey === monthKey &&
          tx.tenantId === tenant.id &&
          tx.valor > 0
      );
      const received = payments.reduce((sum, tx) => sum + tx.valor, 0);
      annualTotal += received;

      const expected = Number(tenant.expectedAmount) || 0;
      let status = "none";

      if (hasData || received > 0) {
        if (expected > 0) {
          if (received >= expected) {
            status = "paid";
            paidMonths += 1;
          } else if (received > 0) {
            status = "partial";
          } else {
            status = "pending";
          }
        } else {
          status = received > 0 ? "paid" : "pending";
          if (received > 0) paidMonths += 1;
        }
      }

      return {
        monthKey,
        monthIndex: idx,
        received,
        expected,
        status,
        count: payments.length,
      };
    });

    return {
      tenant,
      months,
      annualTotal,
      paidMonths,
      trackedMonthsCount: monthsWithData.size,
    };
  });
}
