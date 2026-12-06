import { normalizeText } from "./categorizer.js";

function normalizeHeaderCell(cell) {
  return (cell || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .trim();
}

export function decodeCSVBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  try {
    return new TextDecoder("utf-8", { fatal: true })
      .decode(bytes)
      .replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252")
      .decode(bytes)
      .replace(/^\uFEFF/, "");
  }
}

export function detectDelimiter(text) {
  const lines = (text || "")
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 25);

  let semiCount = 0;
  let commaCount = 0;

  for (const line of lines) {
    let inQuotes = false;
    let lineSemi = 0;
    let lineComma = 0;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes) {
        if (ch === ";") lineSemi += 1;
        else if (ch === ",") lineComma += 1;
      }
    }

    if (lineSemi >= 1 || lineComma >= 1) {
      semiCount += lineSemi;
      commaCount += lineComma;
    }
  }

  return semiCount >= commaCount && semiCount > 0 ? ";" : ",";
}

export function parseCSVRows(text, delimiter = ",") {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  const input = (text || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") {
        i += 1;
      }
      row.push(cell.trim());
      if (row.some((c) => c !== "")) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== "")) {
    rows.push(row);
  }

  return rows;
}

function findHeaderRowIndex(rows) {
  const knownTokens = [
    "data",
    "date",
    "lancamento",
    "descricao",
    "description",
    "historico",
    "title",
    "titulo",
    "estabelecimento",
    "valor",
    "value",
    "amount",
    "credito",
    "debito",
    "tipo",
    "identificador",
    "categoria",
    "category",
  ];

  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(rows.length, 15);

  for (let i = 0; i < maxScan; i += 1) {
    const r = rows[i];
    const nonEmpty = r.filter((c) => c !== "").length;
    if (nonEmpty < 2) continue;

    let score = 0;
    for (const c of r) {
      const norm = normalizeHeaderCell(c);
      if (!norm) continue;
      if (knownTokens.some((tok) => norm === tok || norm.includes(tok))) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function findColumnIndex(normalizedHeaders, matchers, exclude = []) {
  for (const matcher of matchers) {
    const idx = normalizedHeaders.findIndex((h) => {
      if (!h) return false;
      if (exclude.some((ex) => h.includes(ex))) return false;
      return matcher(h);
    });
    if (idx !== -1) return idx;
  }
  return -1;
}

function detectColumnMapping(headers) {
  const norm = headers.map(normalizeHeaderCell);

  const dateIdx = findColumnIndex(
    norm,
    [
      (h) => h === "data" || h === "date" || h === "dt",
      (h) =>
        h.includes("data lancamento") ||
        h.includes("data operacao") ||
        h.includes("data movimento") ||
        h.includes("data compra"),
      (h) => h.includes("data") || h.includes("date"),
    ],
    ["atualizacao", "saldo"]
  );

  const descIdx = findColumnIndex(
    norm,
    [
      (h) =>
        h === "descricao" ||
        h === "description" ||
        h === "historico" ||
        h === "title" ||
        h === "titulo",
      (h) =>
        h.includes("descricao") ||
        h.includes("description") ||
        h.includes("historico") ||
        h.includes("estabelecimento"),
      (h) =>
        h.includes("lancamento") ||
        h.includes("detalhes") ||
        h.includes("memo") ||
        h === "nome" ||
        h === "name",
    ],
    ["data "]
  );

  const creditIdx = findColumnIndex(
    norm,
    [
      (h) => h === "credito" || h === "credit" || h === "entrada" || h === "entradas",
      (h) => h.includes("credito") || h.includes("entrada"),
    ],
    ["cartao", "saldo", "limite"]
  );

  const debitIdx = findColumnIndex(
    norm,
    [
      (h) => h === "debito" || h === "debit" || h === "saida" || h === "saidas",
      (h) => h.includes("debito") || h.includes("saida"),
    ],
    ["saldo"]
  );

  const amountIdx = findColumnIndex(
    norm,
    [
      (h) => h === "valor" || h === "value" || h === "amount",
      (h) => h.includes("valor") || h.includes("amount") || h.includes("value"),
    ],
    ["saldo", "credito", "debito"]
  );

  const typeIdx = findColumnIndex(norm, [
    (h) =>
      h === "tipo" ||
      h === "type" ||
      h === "d/c" ||
      h === "dc" ||
      h === "natureza" ||
      h === "operacao",
  ]);

  const idIdx = findColumnIndex(norm, [
    (h) =>
      h === "identificador" ||
      h === "id" ||
      h === "fitid" ||
      h === "nsu" ||
      h === "documento",
    (h) => h.includes("identificador"),
  ]);

  const categoryIdx = findColumnIndex(norm, [
    (h) => h === "categoria" || h === "category",
  ]);

  return {
    dateIdx,
    descIdx,
    amountIdx,
    creditIdx,
    debitIdx,
    typeIdx,
    idIdx,
    categoryIdx,
  };
}

function inferDefaultAccountLabel(fileName) {
  const lower = (fileName || "").toLowerCase();
  if (lower.includes("nubank") || lower.includes("nu_")) {
    return lower.includes("fatura") ? "Nubank Fatura (CSV)" : "Nubank (CSV)";
  }
  if (lower.includes("inter")) return "Inter (CSV)";
  if (lower.includes("itau")) return "Itaú (CSV)";
  if (lower.includes("bradesco")) return "Bradesco (CSV)";
  if (lower.includes("santander")) return "Santander (CSV)";
  if (lower.includes("caixa")) return "Caixa (CSV)";
  if (lower.includes("c6")) return "C6 Bank (CSV)";
  if (lower.includes("bb") || lower.includes("brasil")) return "Banco do Brasil (CSV)";
  if (lower.includes("picpay")) return "PicPay (CSV)";
  if (lower.includes("mercadopago") || lower.includes("mercado_pago")) {
    return "Mercado Pago (CSV)";
  }
  return "Extrato CSV";
}

export function parseFlexibleDate(raw) {
  const clean = String(raw || "")
    .trim()
    .replace(/\s+\d{1,2}:\d{2}(?::\d{2})?.*$/, "");
  if (!clean) return null;

  let year;
  let month;
  let day;

  const isoMatch = clean.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (isoMatch) {
    [, year, month, day] = isoMatch;
  } else {
    const brMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (!brMatch) return null;
    [, day, month, year] = brMatch;
    if (year.length === 2) {
      year = `20${year}`;
    }
  }

  const mNum = Number.parseInt(month, 10);
  const dNum = Number.parseInt(day, 10);
  const yNum = Number.parseInt(year, 10);

  if (
    !Number.isFinite(yNum) ||
    mNum < 1 ||
    mNum > 12 ||
    dNum < 1 ||
    dNum > 31
  ) {
    return null;
  }

  const mStr = String(mNum).padStart(2, "0");
  const dStr = String(dNum).padStart(2, "0");
  const yStr = String(yNum).padStart(4, "0");

  return {
    date: `${yStr}-${mStr}-${dStr}`,
    monthKey: `${yStr}-${mStr}`,
    dateBR: `${dStr}/${mStr}/${yStr}`,
  };
}

export function parseFlexibleAmount(raw) {
  if (raw === null || raw === undefined) return null;
  let str = String(raw).trim();
  if (!str || str === "-" || str === "—") return null;

  let isNegative = false;
  if (str.startsWith("(") && str.endsWith(")")) {
    isNegative = true;
    str = str.slice(1, -1);
  }
  if (str.endsWith("-")) {
    isNegative = true;
    str = str.slice(0, -1);
  }

  str = str
    .replace(/R\$|BRL|\$/gi, "")
    .replace(/\s+/g, "")
    .trim();

  if (str.startsWith("-")) {
    isNegative = !isNegative;
    str = str.slice(1);
  } else if (str.startsWith("+")) {
    str = str.slice(1);
  }

  if (!str) return null;

  const lastComma = str.lastIndexOf(",");
  const lastDot = str.lastIndexOf(".");

  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      str = str.replace(/\./g, "").replace(",", ".");
    } else {
      str = str.replace(/,/g, "");
    }
  } else if (lastComma > -1) {
    if (/,\d{1,2}$/.test(str)) {
      str = str.replace(",", ".");
    } else {
      str = str.replace(/,/g, "");
    }
  } else if (lastDot > -1) {
    if (/^\d{1,3}(\.\d{3})+$/.test(str)) {
      str = str.replace(/\./g, "");
    }
  }

  const num = Number.parseFloat(str);
  if (!Number.isFinite(num)) return null;
  const signed = isNegative ? -Math.abs(num) : num;
  return Object.is(signed, -0) ? 0 : signed;
}

export function inspectCSVText(text, fileName = "extrato.csv") {
  const delimiter = detectDelimiter(text);
  const rows = parseCSVRows(text, delimiter);
  if (rows.length < 2) {
    throw new Error("CSV vazio ou sem linhas de transações.");
  }

  const headerRowIndex = findHeaderRowIndex(rows);
  const rawHeaders = rows[headerRowIndex] || [];
  const headers = rawHeaders.map((h, idx) => h || `Coluna ${idx + 1}`);
  const dataRows = rows.slice(headerRowIndex + 1);
  const mapping = detectColumnMapping(headers);

  const normHeaders = headers.map(normalizeHeaderCell);
  const hasTitleAmount =
    normHeaders.includes("title") &&
    normHeaders.includes("amount") &&
    mapping.idIdx === -1;
  const lowerName = (fileName || "").toLowerCase();
  const suggestInvertSign =
    hasTitleAmount ||
    lowerName.includes("fatura") ||
    normHeaders.some((h) => h.includes("fatura") || h.includes("parcela"));

  return {
    fileName,
    delimiter,
    headerRowIndex,
    headers,
    dataRows,
    mapping,
    suggestInvertSign,
    defaultAccountLabel: inferDefaultAccountLabel(fileName),
  };
}

export async function inspectCSVFile(file) {
  const buffer = await file.arrayBuffer();
  const text = decodeCSVBuffer(buffer);
  return inspectCSVText(text, file.name);
}

export function buildTransactionsFromCSV(inspected, options = {}) {
  const {
    mapping = inspected.mapping,
    invertSign = inspected.suggestInvertSign,
    accountLabel = inspected.defaultAccountLabel || "Extrato CSV",
    fileName = inspected.fileName || "extrato.csv",
  } = options;

  const cleanLabel = (accountLabel || "").trim() || "Extrato CSV";
  const slug =
    normalizeText(cleanLabel)
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "conta";
  const accountKey = `csv::${slug}`;

  const transactions = [];
  let skippedCount = 0;
  const occurrenceMap = new Map();

  const useSplitCols =
    mapping.amountIdx < 0 &&
    (mapping.creditIdx >= 0 || mapping.debitIdx >= 0);

  for (let idx = 0; idx < (inspected.dataRows || []).length; idx += 1) {
    const row = inspected.dataRows[idx];
    const parsedDate =
      mapping.dateIdx >= 0 ? parseFlexibleDate(row[mapping.dateIdx]) : null;
    if (!parsedDate) {
      skippedCount += 1;
      continue;
    }

    const rawDesc =
      mapping.descIdx >= 0 ? String(row[mapping.descIdx] || "").trim() : "";
    const descricao = rawDesc.replace(/\s+/g, " ").trim();
    if (!descricao) {
      skippedCount += 1;
      continue;
    }

    if (
      /^SALDO\s+(ANTERIOR|DO\s+DIA|ATUAL|FINAL|BLOQUEADO|DISPONIVEL)/i.test(
        normalizeText(descricao)
      )
    ) {
      skippedCount += 1;
      continue;
    }

    let valor = null;

    if (useSplitCols) {
      const creditVal =
        mapping.creditIdx >= 0
          ? parseFlexibleAmount(row[mapping.creditIdx])
          : null;
      const debitVal =
        mapping.debitIdx >= 0
          ? parseFlexibleAmount(row[mapping.debitIdx])
          : null;

      if (creditVal !== null && creditVal !== 0) {
        valor = Math.abs(creditVal);
      } else if (debitVal !== null && debitVal !== 0) {
        valor = -Math.abs(debitVal);
      }
    } else if (mapping.amountIdx >= 0) {
      valor = parseFlexibleAmount(row[mapping.amountIdx]);
      if (valor !== null && mapping.typeIdx >= 0) {
        const typeText = normalizeText(row[mapping.typeIdx] || "");
        if (
          typeText === "D" ||
          typeText.startsWith("DEB") ||
          typeText.startsWith("SAIDA")
        ) {
          valor = -Math.abs(valor);
        } else if (
          typeText === "C" ||
          typeText.startsWith("CRED") ||
          typeText.startsWith("ENTRADA")
        ) {
          valor = Math.abs(valor);
        }
      }
    }

    if (valor === null || valor === 0) {
      skippedCount += 1;
      continue;
    }

    if (invertSign) {
      valor = -valor;
    }

    const rawId =
      mapping.idIdx >= 0 ? String(row[mapping.idIdx] || "").trim() : "";
    const normDesc = normalizeText(descricao);
    let dedupKey;

    if (rawId) {
      dedupKey = `${accountKey}::${rawId}`;
    } else {
      const baseSig = `${accountKey}::${parsedDate.date}::${valor.toFixed(
        2
      )}::${normDesc}`;
      const occ = (occurrenceMap.get(baseSig) || 0) + 1;
      occurrenceMap.set(baseSig, occ);
      dedupKey = `${baseSig}::${occ}`;
    }

    transactions.push({
      id: `${dedupKey}__${idx}`,
      dedupKey,
      fitid: rawId || "",
      date: parsedDate.date,
      monthKey: parsedDate.monthKey,
      dateBR: parsedDate.dateBR,
      descricao,
      valor,
      trnType: valor > 0 ? "CREDIT" : "DEBIT",
      source: "csv",
      accountKey,
      accountLabel: cleanLabel,
      bankName: cleanLabel,
      manualCategory: null,
      manualTenantId: null,
    });
  }

  const months = [
    ...new Set(transactions.map((t) => t.monthKey).filter(Boolean)),
  ].sort();

  return {
    fileName,
    accountKey,
    accountLabel: cleanLabel,
    bankName: cleanLabel,
    months,
    transactions,
    skippedCount,
  };
}
