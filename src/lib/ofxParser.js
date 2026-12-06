const BANK_NAMES = {
  "001": "Banco do Brasil",
  "1": "Banco do Brasil",
  "033": "Santander",
  "33": "Santander",
  "077": "Inter",
  "77": "Inter",
  "104": "Caixa Econômica",
  "212": "Banco Original",
  "237": "Bradesco",
  "260": "Nubank",
  "290": "PagBank",
  "336": "C6 Bank",
  "341": "Itaú",
  "380": "PicPay",
  "403": "Cora",
  "655": "Neon",
  "748": "Sicredi",
  "756": "Sicoob",
};

function decodeXmlEntities(text) {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'");
}

function decodeOFXBuffer(buffer) {
  const bytes = new Uint8Array(buffer);

  // Tenta UTF-8 estrito primeiro (arquivos Latin-1/Windows-1252 com acentos falham no modo fatal).
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes).replace(/^\uFEFF/, "");
  }
}

function extractTag(block, tagName) {
  const closedRegex = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const closedMatch = block.match(closedRegex);
  if (closedMatch) {
    return decodeXmlEntities(closedMatch[1].trim());
  }

  const sgmlRegex = new RegExp(`<${tagName}>([^<\\r\\n]+)`, "i");
  const sgmlMatch = block.match(sgmlRegex);
  return sgmlMatch ? decodeXmlEntities(sgmlMatch[1].trim()) : "";
}

function parseAmount(raw) {
  if (!raw) return 0;
  let cleaned = raw.replace(/\s+/g, "");
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (lastComma > -1) {
    cleaned = cleaned.replace(",", ".");
  }

  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function parseDate(raw) {
  const match = (raw || "").match(/(\d{4})(\d{2})(\d{2})/);
  if (!match) {
    return { date: "", monthKey: "", dateBR: raw || "Sem data" };
  }
  const [, year, month, day] = match;
  return {
    date: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    dateBR: `${day}/${month}/${year}`,
  };
}

function mergeDescription(name, memo) {
  const cleanName = (name || "").replace(/\s+/g, " ").trim();
  const cleanMemo = (memo || "").replace(/\s+/g, " ").trim();

  if (cleanName && cleanMemo) {
    const upperName = cleanName.toUpperCase();
    const upperMemo = cleanMemo.toUpperCase();
    if (upperMemo.includes(upperName)) return cleanMemo;
    if (upperName.includes(upperMemo)) return cleanName;
    return `${cleanName} — ${cleanMemo}`;
  }

  return cleanMemo || cleanName || "Sem descrição";
}

function resolveBankName(bankId, orgName) {
  const cleanId = (bankId || "").trim();
  const paddedId = cleanId.padStart(3, "0");
  if (BANK_NAMES[cleanId]) return BANK_NAMES[cleanId];
  if (BANK_NAMES[paddedId]) return BANK_NAMES[paddedId];
  if (orgName) return orgName.trim();
  return cleanId ? `Banco ${cleanId}` : "Conta OFX";
}

function maskAccountId(acctId) {
  const clean = (acctId || "").trim();
  if (!clean) return "";
  if (clean.length <= 6) return clean;
  return `••••${clean.slice(-4)}`;
}

/**
 * Gera chave canônica de pessoa (sem acentos, maiúscula, apenas letras/números e espaços simples).
 */
export function getCanonicalPersonKey(name) {
  return (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Limpa prefixos bancários, datas, horários, CPFs e sufixos de banco para isolar o nome da pessoa.
 */
export function extractCounterpartyName(descricao) {
  if (!descricao) return "Sem descrição";

  let text = descricao.replace(/\s+/g, " ").trim();

  // Remove sufixos bancários comuns (ex: Nubank "- •••.456.789-•• - BCO DO BRASIL S.A. (0001) Agência: ...")
  text = text
    .replace(
      /\s*[-–—|]\s*[•*xX]{2,4}\.?\d{3}\.?\d{3}[-.]?[•*xX\d]{2,3}\b.*$/i,
      ""
    )
    .replace(
      /\s*[-–—|]\s*(?:BCO|BANCO|NU\s*PAGAMENTOS|CAIXA\s+ECON[OÔ]MICA|CEF|ITA[UÚ]|BRADESCO|SANTANDER|INTER|C6\s*BANK|C6|PAGBANK|PAGSEGURO|PICPAY|MERCADO\s*PAGO|SICREDI|SICOOB|CORA|NEON|STONE|AG[EÊ]NCIA|AG\.?\s*:|CONTA|ISPB)\b.*$/i,
      ""
    )
    .replace(
      /\s*[—–-]\s*(?:PIX\s*[-–—:]?\s*(?:RECEBIDO|ENVIADO|TRANSF(?:ER[EÊ]NCIA)?|QRS)|TRANSFER[EÊ]NCIA\s+(?:RECEBIDA|ENVIADA)|RECEBIMENTO\s+(?:VIA\s+)?PIX|TED\s+RECEBID[AO]|DOC\s+RECEBID[AO])\b.*$/i,
      ""
    );

  // Remove CPFs/CNPJs (formatados ou mascarados), datas, horários e códigos numéricos longos (3+ dígitos)
  text = text
    .replace(/\b\d{2,3}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, " ")
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, " ")
    .replace(/[•*xX]{2,4}\.?\d{3}\.?\d{3}[-.]?[•*xX\d]{2,3}/g, " ")
    .replace(/\*+\d{2,6}\*+/g, " ")
    .replace(/\b(?:CPF|CNPJ)\s*[:.]?\s*[\d•*xX./-]+/gi, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{2}\/\d{2}(?:\/\d{2,4})?\b/g, " ")
    .replace(/\b\d{2}:\d{2}(?::\d{2})?\b/g, " ")
    .replace(/\b\d[\d./-]{2,}\b/g, " ");

  const leadingPrefixes = [
    /^PIX\s*[-–—:|/]?\s*(?:RECEBIDO|ENVIADO|TRANSF(?:ER[EÊ]NCIA)?|QRS|QR\s*CODE|CR[EÉ]DITO|CRED|D[EÉ]BITO|DEB|DE|PARA)\b/i,
    /^RECEBIMENTO\s+(?:VIA\s+)?PIX\b/i,
    /^TRANSFER[EÊ]NCIA\s+(?:RECEBIDA|ENVIADA)(?:\s+(?:PELO|VIA|POR)\s+(?:PIX|TED|DOC))?\b/i,
    /^TRANSFER[EÊ]NCIA\s*(?:PIX|TED|DOC)?\b/i,
    /^TRANSF\.?\s*(?:PIX|TED|DOC)?\b/i,
    /^CR[EÉ]DITO\s+(?:PIX|TED|DOC|EM\s+CONTA)?\b/i,
    /^CRED\.?\s+(?:PIX|TED|DOC)\b/i,
    /^(?:TED|DOC)\s+(?:RECEBID[AO]|ENVIAD[AO])?\b/i,
    /^DEP[OÓ]SITO\s*(?:IDENTIFICADO|PIX|EM\s+CONTA)?\b/i,
    /^(?:REM|REMETENTE|FAVORECIDO|PAGADOR|DE)\s*[:\-–—]/i,
    /^(?:QRS|PIX)\b/i,
  ];

  // Repete até estabilizar (lida com cabeçalhos duplos como "PIX - RECEBIDO — PIX ...")
  for (let i = 0; i < 8; i += 1) {
    const before = text;
    text = text
      .replace(/^[-–—:|/.,()•*\s]+/, "")
      .replace(/^\d+\b\s*/, "")
      .trim();

    for (const regex of leadingPrefixes) {
      text = text.replace(regex, "").trim();
    }

    text = text
      .replace(/^[-–—:|/.,()•*\s]+/, "")
      .replace(/\s+\b\d+\b$/, "")
      .replace(/[-–—:|/.,()•*\s]+$/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (text === before) break;
  }

  text = text
    .replace(/\b(?:CPF|CNPJ|AG[EÊ]NCIA|CONTA|ISPB)\b\s*[:.]?/gi, " ")
    .replace(/^[-–—:|/.,()•*\s]+|[-–—:|/.,()•*\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < 3) {
    return descricao.trim();
  }

  return text;
}

/**
 * Lê um arquivo .ofx local (File API) e retorna metadados da conta e transações normalizadas.
 */
export async function parseOFXFile(file) {
  const buffer = await file.arrayBuffer();
  const content = decodeOFXBuffer(buffer);

  const bankId = extractTag(content, "BANKID");
  const orgName = extractTag(content, "ORG");
  const acctId = extractTag(content, "ACCTID");

  const bankName = resolveBankName(bankId, orgName);
  const maskedAcct = maskAccountId(acctId);
  const accountKey = `${bankId || orgName || "OFX"}::${acctId || file.name}`;
  const accountLabel = maskedAcct ? `${bankName} (${maskedAcct})` : bankName;

  const blocks = content.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) || [];

  const transactions = blocks.map((block, index) => {
    const rawAmount = extractTag(block, "TRNAMT");
    const valor = parseAmount(rawAmount);
    const memo = extractTag(block, "MEMO");
    const name = extractTag(block, "NAME");
    const fitid = extractTag(block, "FITID");
    const trnType = extractTag(block, "TRNTYPE");
    const rawDate = extractTag(block, "DTPOSTED");

    const { date, monthKey, dateBR } = parseDate(rawDate);
    const descricao = mergeDescription(name, memo);

    const normalizedDesc = descricao
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/\s+/g, " ")
      .trim();

    const dedupKey = fitid
      ? `${accountKey}::${fitid}`
      : `${accountKey}::${date}::${valor.toFixed(2)}::${normalizedDesc}::${index}`;

    return {
      id: `${dedupKey}__${index}`,
      dedupKey,
      fitid,
      date,
      monthKey,
      dateBR,
      descricao,
      valor,
      trnType,
      source: "ofx",
      accountKey,
      accountLabel,
      bankName,
      manualCategory: null,
      manualTenantId: null,
    };
  });

  const months = [...new Set(transactions.map((t) => t.monthKey).filter(Boolean))].sort();

  return {
    fileName: file.name,
    accountKey,
    accountLabel,
    bankName,
    months,
    transactions,
  };
}
