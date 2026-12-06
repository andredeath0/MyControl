export const CURRENT_RULES_VERSION = 2;

export const RENTALS_CATEGORY = "Aluguéis";
export const LEGACY_VILA_CATEGORY = "Aluguéis da Vila";
export const VILA_CATEGORY = RENTALS_CATEGORY;

export const DEFAULT_RENTAL_MODULE_NAME = "Gestão de Aluguéis";
export const RENTAL_MODULE_PRESETS = [
  "Gestão de Aluguéis",
  "Gestão da Vila",
  "Meus Imóveis",
];

export const DEFAULT_TRACKING_CONFIG = {
  rentalModuleName: "Gestão de Recebimentos",
  trackingItemLabel: "Cliente",
  trackingItemPlural: "Clientes",
  trackingUnitLabel: "Referência / Unidade",
  trackingCategoryName: "Recebimentos",
};

export const LEGACY_VILA_TRACKING_CONFIG = {
  rentalModuleName: "Gestão da Vila",
  trackingItemLabel: "Inquilino",
  trackingItemPlural: "Inquilinos",
  trackingUnitLabel: "Casa / Unidade",
  trackingCategoryName: "Aluguéis",
};

export const MANAGEMENT_PRESETS = [
  {
    id: "vila",
    label: "Imóveis / Vila",
    ...LEGACY_VILA_TRACKING_CONFIG,
  },
  {
    id: "services",
    label: "Serviços / Mensalidades",
    rentalModuleName: "Meus Clientes",
    trackingItemLabel: "Cliente",
    trackingItemPlural: "Clientes",
    trackingUnitLabel: "Plano / Serviço",
    trackingCategoryName: "Mensalidades",
  },
  {
    id: "courses",
    label: "Cursos / Academia",
    rentalModuleName: "Gestão de Alunos",
    trackingItemLabel: "Aluno",
    trackingItemPlural: "Alunos",
    trackingUnitLabel: "Turma / Plano",
    trackingCategoryName: "Mensalidades",
  },
];

export function isRentalsCategory(categoryName) {
  return (
    categoryName === RENTALS_CATEGORY || categoryName === LEGACY_VILA_CATEGORY
  );
}

export const DEFAULT_PIX_RULE = {
  id: "rule-pix",
  name: "Transferências / Pix",
  color: "sky",
  type: "both",
  isDebt: false,
  isFallback: true,
  keywords: ["PIX", "TRANSFERENCIA", "TRANSF", "TED", "DOC"],
};

export const DEFAULT_RULES = [
  {
    id: "rule-salary",
    name: "Salário e Renda",
    color: "emerald",
    type: "income",
    isDebt: false,
    keywords: [
      "SALARIO",
      "FOLHA",
      "PROVENTO",
      "REMUNERACAO",
      "PAGAMENTO SALARIAL",
      "FERIAS",
      "13 SALARIO",
    ],
  },
  {
    id: "rule-loans",
    name: "Empréstimos",
    color: "rose",
    type: "expense",
    isDebt: true,
    keywords: [
      "EMPRESTIMO",
      "CREDITO PESSOAL",
      "FINANCIAMENTO",
      "PARCELA CREDITO",
      "PARCELA CRED",
      "CONSIGNADO",
    ],
  },
  {
    id: "rule-cards",
    name: "Cartões de Crédito",
    color: "orange",
    type: "expense",
    isDebt: true,
    keywords: [
      "FATURA CARTAO",
      "PAGAMENTO FATURA",
      "PAGAMENTO DE FATURA",
      "CARTAO DE CREDITO",
      "CARTAO CREDITO",
      "FATURA NUBANK",
      "FATURA VISA",
      "CARTAO VISA",
      "FATURA ELO",
      "CARTAO ELO",
      "MASTERCARD",
      "HIPERCARD",
      "AMEX",
    ],
  },
  {
    id: "rule-fixed",
    name: "Contas Fixas",
    color: "indigo",
    type: "expense",
    isDebt: false,
    keywords: [
      "ENERGIA",
      "LUZ",
      "AGUA",
      "AGUAS",
      "SANEAMENTO",
      "INTERNET",
      "TELEFONE",
      "VIVO",
      "CLARO",
      "TIM",
      "CONDOMINIO",
      "GAS",
    ],
  },
  {
    id: "rule-food",
    name: "Alimentação",
    color: "amber",
    type: "expense",
    isDebt: false,
    keywords: [
      "IFOOD",
      "SUPERMERCADO",
      "MERCADO",
      "PADARIA",
      "PANIFICADORA",
      "ACOUGUE",
      "RESTAURANTE",
      "LANCHONETE",
      "HORTIFRUTI",
      "ATACADAO",
    ],
  },
  {
    id: "rule-transport",
    name: "Transporte",
    color: "sky",
    type: "expense",
    isDebt: false,
    keywords: [
      "UBER",
      "99APP",
      "99 TECNOLOGIA",
      "POSTO",
      "COMBUSTIVEL",
      "GASOLINA",
      "ESTACIONAMENTO",
      "PEDAGIO",
      "OFICINA",
    ],
  },
  {
    id: "rule-health",
    name: "Saúde",
    color: "teal",
    type: "expense",
    isDebt: false,
    keywords: [
      "FARMACIA",
      "DROGARIA",
      "CLINICA",
      "HOSPITAL",
      "LABORATORIO",
      "CONSULTA",
      "PLANO DE SAUDE",
      "DENTISTA",
    ],
  },
  {
    id: "rule-shopping",
    name: "Compras e Casa",
    color: "violet",
    type: "expense",
    isDebt: false,
    keywords: [
      "LOJAS",
      "LOJA",
      "MAGAZINE",
      "AMAZON",
      "MERCADO LIVRE",
      "SHOPEE",
      "CONSTRUCAO",
      "MATERIAL DE CONSTRUCAO",
      "MOVEIS",
    ],
  },
  {
    id: "rule-taxes",
    name: "Taxas e Impostos",
    color: "slate",
    type: "expense",
    isDebt: false,
    keywords: [
      "TARIFA",
      "ANUIDADE",
      "IOF",
      "JUROS",
      "MULTA",
      "DARF",
      "IPTU",
      "IPVA",
      "IMPOSTO",
      "RECEITA FEDERAL",
      "SEGURO",
    ],
  },
  {
    id: "rule-digital",
    name: "Serviços Digitais",
    color: "cyan",
    type: "expense",
    isDebt: false,
    keywords: [
      "NETFLIX",
      "SPOTIFY",
      "GOOGLE",
      "APPLE",
      "MICROSOFT",
      "HOTMART",
      "YOUTUBE",
      "PRIME VIDEO",
    ],
  },
  DEFAULT_PIX_RULE,
];

function getRecentMonths(count = 4) {
  const now = new Date();
  const months = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    months.push({
      year,
      month,
      monthKey: `${year}-${month}`,
    });
  }
  return months;
}

/**
 * Gera um conjunto fictício de dados para demonstração imediata sem expor dados pessoais.
 */
export function createDemoData(options = {}) {
  const { includeRentals = false } = options;
  const months = getRecentMonths(4);

  const demoTenants = includeRentals
    ? [
        {
          id: "demo-tenant-1",
          name: "Ana Clara Ferreira",
          unit: "Casa 01",
          expectedAmount: 950,
          dueDay: 5,
          keywords: ["ANA CLARA FERREIRA"],
        },
        {
          id: "demo-tenant-2",
          name: "Bruno Henrique Costa",
          unit: "Casa 02",
          expectedAmount: 1100,
          dueDay: 5,
          keywords: ["BRUNO HENRIQUE COSTA"],
        },
        {
          id: "demo-tenant-3",
          name: "Carla Mendes Silva",
          unit: "Casa 03",
          expectedAmount: 900,
          dueDay: 10,
          keywords: ["CARLA MENDES SILVA"],
        },
        {
          id: "demo-tenant-4",
          name: "Diego Souza Oliveira",
          unit: "Casa 04",
          expectedAmount: 1050,
          dueDay: 10,
          keywords: ["DIEGO SOUZA OLIVEIRA"],
        },
        {
          id: "demo-tenant-5",
          name: "Fernanda Lima Santos",
          unit: "Casa 05",
          expectedAmount: 1200,
          dueDay: 15,
          keywords: ["FERNANDA LIMA SANTOS"],
        },
      ]
    : [];

  const transactions = [];
  let seq = 1;

  const pushTx = (
    monthObj,
    day,
    descricao,
    valor,
    bankName,
    accountKey,
    accountLabel,
    source = "ofx"
  ) => {
    const dayStr = String(day).padStart(2, "0");
    const date = `${monthObj.monthKey}-${dayStr}`;
    const dateBR = `${dayStr}/${monthObj.month}/${monthObj.year}`;
    const fitid = `DEMO-${monthObj.monthKey}-${seq}`;
    const importBatchId =
      source === "manual"
        ? null
        : bankName === "Banco do Brasil"
        ? "demo-import-1"
        : "demo-import-2";
    seq += 1;

    transactions.push({
      id: `${accountKey}::${fitid}`,
      dedupKey: `${accountKey}::${fitid}`,
      fitid,
      date,
      monthKey: monthObj.monthKey,
      dateBR,
      descricao,
      valor,
      trnType: valor > 0 ? "CREDIT" : "DEBIT",
      source,
      accountKey,
      accountLabel,
      bankName,
      importBatchId,
      manualCategory: null,
      manualTenantId: null,
    });
  };

  months.forEach((m, mIdx) => {
    const isLatest = mIdx === months.length - 1;
    const isPrev = mIdx === months.length - 2;

    // Salário (Banco do Brasil)
    pushTx(
      m,
      2,
      "CREDITO FOLHA SALARIO EMPRESA EXEMPLO LTDA",
      4850,
      "Banco do Brasil",
      "001::12480-1",
      "Banco do Brasil (••••80-1)"
    );

    if (includeRentals) {
      // Aluguéis (Nubank)
      pushTx(
        m,
        5,
        "PIX RECEBIDO - ANA CLARA FERREIRA",
        950,
        "Nubank",
        "260::984210-3",
        "Nubank (••••10-3)"
      );

      if (isLatest) {
        // Pagamento parcial no mês atual
        pushTx(
          m,
          6,
          "PIX RECEBIDO - BRUNO HENRIQUE COSTA",
          600,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      } else {
        pushTx(
          m,
          5,
          "PIX RECEBIDO - BRUNO HENRIQUE COSTA",
          1100,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      }

      if (!isPrev) {
        pushTx(
          m,
          10,
          "PIX RECEBIDO - CARLA MENDES SILVA",
          900,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      }

      if (!isLatest) {
        pushTx(
          m,
          11,
          "PIX RECEBIDO - DIEGO SOUZA OLIVEIRA",
          1050,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      } else {
        // Mês atual dividido em 2 Pix para demonstrar soma de parciais
        pushTx(
          m,
          9,
          "PIX RECEBIDO - DIEGO SOUZA OLIVEIRA",
          550,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
        pushTx(
          m,
          12,
          "PIX RECEBIDO - DIEGO SOUZA OLIVEIRA",
          500,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      }

      if (!isLatest) {
        pushTx(
          m,
          15,
          "PIX RECEBIDO - FERNANDA LIMA SANTOS",
          1200,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      }

      // Teste importante: Pix de SAÍDA para um nome de inquilino (reembolso) não deve contar como aluguel
      if (isPrev) {
        pushTx(
          m,
          18,
          "PIX ENVIADO - ANA CLARA FERREIRA REEMBOLSO MANUTENCAO",
          -120,
          "Nubank",
          "260::984210-3",
          "Nubank (••••10-3)"
        );
      }
    } else {
      // Rendas extras pessoais (Nubank)
      pushTx(
        m,
        10,
        "PIX RECEBIDO - PROJETO FREELANCE DESIGN",
        isLatest ? 1450 : isPrev ? 950 : 1150,
        "Nubank",
        "260::984210-3",
        "Nubank (••••10-3)"
      );
      pushTx(
        m,
        15,
        "RENDIMENTO CDB RESERVA",
        185.4,
        "Nubank",
        "260::984210-3",
        "Nubank (••••10-3)"
      );
    }

    // Dívidas e despesas diversas
    pushTx(
      m,
      7,
      "PARCELA EMPRESTIMO CONSIGNADO BB",
      -1280.5,
      "Banco do Brasil",
      "001::12480-1",
      "Banco do Brasil (••••80-1)"
    );
    pushTx(
      m,
      12,
      "PAGAMENTO FATURA CARTAO MASTERCARD",
      isLatest ? -1490.2 : -1320.8,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      8,
      "ENERGIA ELETRICA RESIDENCIAL",
      -345.9,
      "Banco do Brasil",
      "001::12480-1",
      "Banco do Brasil (••••80-1)"
    );
    pushTx(
      m,
      9,
      "CONTA AGUA E SANEAMENTO",
      -128.4,
      "Banco do Brasil",
      "001::12480-1",
      "Banco do Brasil (••••80-1)"
    );
    pushTx(
      m,
      14,
      "SUPERMERCADO CENTRAL COMPRAS DO MES",
      -980.35,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      16,
      "IFOOD RESTAURANTE PEDIDO",
      -164.8,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      19,
      "UBER VIAGEM URBANA",
      -86.4,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      20,
      includeRentals
        ? "MATERIAL DE CONSTRUCAO REPARO VILA"
        : "LOJA CASA E MANUTENCAO RESIDENCIAL",
      -260,
      "Banco do Brasil",
      "001::12480-1",
      "Banco do Brasil (••••80-1)"
    );
    pushTx(
      m,
      22,
      "FARMACIA POPULAR MEDICAMENTOS",
      -142.1,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      23,
      "NETFLIX ASSINATURA MENSAL",
      -55.9,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );
    pushTx(
      m,
      24,
      "PIX ENVIADO - SERVICO JARDINAGEM",
      -150,
      "Nubank",
      "260::984210-3",
      "Nubank (••••10-3)"
    );

    if (isLatest) {
      pushTx(
        m,
        21,
        "PADARIA DO BAIRRO (DINHEIRO)",
        -28.5,
        "Carteira",
        "manual::carteira",
        "Carteira / Dinheiro",
        "manual"
      );
    }
  });

  return {
    tenants: demoTenants,
    transactions: transactions.sort((a, b) => b.date.localeCompare(a.date)),
    imports: [
      {
        id: "demo-import-1",
        fileName: "extrato-exemplo-bb.ofx",
        format: "OFX",
        accountLabel: "Banco do Brasil (••••80-1)",
        importedAt: new Date().toISOString(),
        addedCount: transactions.filter((t) => t.bankName === "Banco do Brasil").length,
        duplicateCount: 0,
      },
      {
        id: "demo-import-2",
        fileName: "extrato-exemplo-nubank.ofx",
        format: "OFX",
        accountLabel: "Nubank (••••10-3)",
        importedAt: new Date().toISOString(),
        addedCount: transactions.filter((t) => t.bankName === "Nubank").length,
        duplicateCount: 0,
      },
    ],
    budgets: {
      Alimentação: 1100,
      Transporte: 250,
      "Compras e Casa": 400,
      "Contas Fixas": 600,
      Saúde: 250,
    },
    recurringBills: [
      {
        id: "demo-bill-1",
        name: "Energia Elétrica",
        category: "Contas Fixas",
        amount: 350,
        dueDay: 8,
        keywords: ["ENERGIA"],
        paidMonths: {},
      },
      {
        id: "demo-bill-2",
        name: "Água e Saneamento",
        category: "Contas Fixas",
        amount: 130,
        dueDay: 9,
        keywords: ["AGUA", "SANEAMENTO"],
        paidMonths: {},
      },
      {
        id: "demo-bill-3",
        name: "Internet Fibra",
        category: "Contas Fixas",
        amount: 119.9,
        dueDay: 15,
        keywords: ["INTERNET"],
        paidMonths: {},
      },
      {
        id: "demo-bill-4",
        name: "Assinatura Netflix",
        category: "Serviços Digitais",
        amount: 55.9,
        dueDay: 23,
        keywords: ["NETFLIX"],
        paidMonths: {},
      },
    ],
  };
}
