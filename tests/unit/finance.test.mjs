import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseOFXFile, extractCounterpartyName } from "../../src/lib/ofxParser.js";
import { inspectCSVText, buildTransactionsFromCSV } from "../../src/lib/csvParser.js";
import { classifyTransactions } from "../../src/lib/categorizer.js";
import { DEFAULT_RULES } from "../../src/lib/defaults.js";
import {
  computeBudgetProgress,
  computeMonthOverMonthComparison,
  computeRecurringBillsStatus,
} from "../../src/lib/planning.js";
import {
  createAndSwitchProfile,
  deleteProfile,
  flushIndexedDbWritesForTests,
  getActiveProfile,
  getInitialState,
  getStorageBackendStatus,
  hydrateStorageFromIndexedDB,
  loadAppState,
  mergeImportedTransactions,
  parseBackupPayload,
  renameProfile,
  resetStorageRuntimeForTests,
  saveAppState,
  switchProfile,
  updateActiveProfile,
  updateAppState,
} from "../../src/lib/storage.js";

function createMockMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe("OFX Parser & Counterparty Extraction", () => {
  it("parses OFX metadata, normalized dates, signed amounts and source tag", async () => {
    const sampleOFX = `
<OFX>
  <BANKMSGSRSV1>
    <STMTTRNRS>
      <STMTRS>
        <BANKACCTFROM>
          <BANKID>260</BANKID>
          <ACCTID>123456-7</ACCTID>
        </BANKACCTFROM>
        <BANKTRANLIST>
          <STMTTRN>
            <TRNTYPE>CREDIT</TRNTYPE>
            <DTPOSTED>20261015120000</DTPOSTED>
            <TRNAMT>1250.50</TRNAMT>
            <FITID>FIT-001</FITID>
            <NAME>Transferência recebida pelo Pix</NAME>
            <MEMO>JOAO SILVA - •••.123.456-•• - NU PAGAMENTOS</MEMO>
          </STMTTRN>
          <STMTTRN>
            <TRNTYPE>DEBIT</TRNTYPE>
            <DTPOSTED>20261018</DTPOSTED>
            <TRNAMT>-89.90</TRNAMT>
            <FITID>FIT-002</FITID>
            <NAME>PADARIA PAO DOURADO</NAME>
          </STMTTRN>
        </BANKTRANLIST>
      </STMTRS>
    </STMTTRNRS>
  </BANKMSGSRSV1>
</OFX>`;

    const fakeFile = {
      name: "extrato-nubank.ofx",
      async arrayBuffer() {
        return new TextEncoder().encode(sampleOFX).buffer;
      },
    };

    const result = await parseOFXFile(fakeFile);
    assert.equal(result.bankName, "Nubank");
    assert.equal(result.transactions.length, 2);
    assert.deepEqual(result.months, ["2026-10"]);

    const [creditTx, debitTx] = result.transactions;
    assert.equal(creditTx.date, "2026-10-15");
    assert.equal(creditTx.monthKey, "2026-10");
    assert.equal(creditTx.dateBR, "15/10/2026");
    assert.equal(creditTx.valor, 1250.5);
    assert.equal(creditTx.source, "ofx");

    assert.equal(debitTx.date, "2026-10-18");
    assert.equal(debitTx.valor, -89.9);
    assert.equal(debitTx.source, "ofx");
  });

  it("extracts clean counterparty name stripping Pix prefixes, CPF masks and bank suffixes", () => {
    const raw =
      "Transferência recebida pelo Pix - MARIA CLARA SOUZA - •••.456.789-•• - NU PAGAMENTOS S.A.";
    const clean = extractCounterpartyName(raw);
    assert.equal(clean, "MARIA CLARA SOUZA");
  });
});

describe("CSV Parser (Brazilian Banks & Cards)", () => {
  it("parses semicolon CSV with DD/MM/YYYY dates and pt-BR decimal amounts", () => {
    const csvText = [
      "Data;Descrição;Valor",
      "10/11/2026;SUPERMERCADO ASSAI;-125,90",
      "12/11/2026;PAGAMENTO FREELANCE;1.200,50",
      "13/11/2026;SALDO ANTERIOR;500,00",
    ].join("\n");

    const inspected = inspectCSVText(csvText, "conta-corrente.csv");
    const built = buildTransactionsFromCSV(inspected, { invertSign: false });

    assert.equal(inspected.delimiter, ";");
    assert.equal(built.transactions.length, 2);
    assert.equal(built.skippedCount, 1);

    const [expenseTx, incomeTx] = built.transactions;
    assert.equal(expenseTx.date, "2026-11-10");
    assert.equal(expenseTx.dateBR, "10/11/2026");
    assert.equal(expenseTx.valor, -125.9);
    assert.equal(expenseTx.source, "csv");
    assert.ok(expenseTx.dedupKey.startsWith("csv::"));

    assert.equal(incomeTx.valor, 1200.5);
    assert.equal(incomeTx.source, "csv");
  });

  it("flips positive charges to expenses when invertSign is true for credit card CSV", () => {
    const csvText = [
      "date,title,amount",
      "2026-11-05,Uber Trip,24.50",
      "2026-11-06,Pagamento efetuado,-500.00",
    ].join("\n");

    const inspected = inspectCSVText(csvText, "fatura-nubank.csv");
    assert.equal(inspected.suggestInvertSign, true);

    const built = buildTransactionsFromCSV(inspected, { invertSign: true });
    assert.equal(built.transactions[0].valor, -24.5);
    assert.equal(built.transactions[1].valor, 500);
  });
});

describe("Categorizer & Word-Boundary Matching", () => {
  it("classifies Pix descriptions without false-matching ELO inside 'pelo'", () => {
    const txs = [
      {
        id: "tx-1",
        date: "2026-11-01",
        monthKey: "2026-11",
        descricao: "Transferência enviada pelo Pix - Maria Clara",
        valor: -150,
      },
      {
        id: "tx-2",
        date: "2026-11-02",
        monthKey: "2026-11",
        descricao: "Pix enviado - Supermercado Assai",
        valor: -230,
      },
      {
        id: "tx-3",
        date: "2026-11-03",
        monthKey: "2026-11",
        descricao: "Fatura Cartao Elo",
        valor: -980,
      },
    ];

    const classified = classifyTransactions(txs, [], DEFAULT_RULES, {
      rentalsEnabled: false,
    });

    assert.equal(classified[0].categoria, "Transferências / Pix");
    assert.equal(classified[0].isDebt, false);

    // Specific rule must win over fallback Pix rule
    assert.equal(classified[1].categoria, "Alimentação");
    assert.equal(classified[1].isDebt, false);

    // Explicit card keyword still matches Cartões de Crédito + debt flag
    assert.equal(classified[2].categoria, "Cartões de Crédito");
    assert.equal(classified[2].isDebt, true);
  });
});

describe("Planning Helpers (MoM, Budgets & Recurring Bills)", () => {
  it("computes Month-over-Month percentage deltas", () => {
    const txs = [
      { monthKey: "2026-09", valor: 1000 },
      { monthKey: "2026-09", valor: -500 },
      { monthKey: "2026-10", valor: 1200 },
      { monthKey: "2026-10", valor: -400 },
    ];

    const mom = computeMonthOverMonthComparison(txs, "2026-10");
    assert.ok(mom);
    assert.equal(mom.prevMonthKey, "2026-09");
    assert.equal(mom.entradasDeltaPct, 20);
    assert.equal(mom.saidasDeltaPct, -20);
    assert.equal(mom.saldoDeltaPct, 60);
  });

  it("flags warning at >=80% and exceeded at >=100% for monthly budgets", () => {
    const monthTxs = [
      { categoria: "Alimentação", valor: -850 },
      { categoria: "Transporte", valor: -520 },
      { categoria: "Lazer", valor: -100 },
    ];
    const budgets = {
      Alimentação: 1000,
      Transporte: 500,
      Lazer: 400,
    };

    const progress = computeBudgetProgress(monthTxs, budgets, DEFAULT_RULES);
    const byCat = new Map(
      progress.budgetedItems.map((item) => [item.category, item])
    );

    assert.equal(byCat.get("Alimentação").status, "warning");
    assert.equal(byCat.get("Transporte").status, "exceeded");
    assert.equal(byCat.get("Lazer").status, "ok");
    assert.equal(progress.alertCount, 2);
    assert.equal(progress.exceededCount, 1);
  });

  it("auto-matches recurring bills by keyword in the target month", () => {
    const bills = [
      {
        id: "bill-net",
        name: "Internet Fibra",
        category: "Contas Fixas",
        amount: 120,
        dueDay: 10,
        keywords: ["VIVO FIBRA", "INTERNET"],
        paidMonths: {},
      },
      {
        id: "bill-luz",
        name: "Energia Elétrica",
        category: "Contas Fixas",
        amount: 200,
        dueDay: 25,
        keywords: ["ENERGISA"],
        paidMonths: {},
      },
    ];

    const monthTxs = [
      {
        id: "tx-net",
        monthKey: "2026-10",
        descricao: "PAGAMENTO VIVO FIBRA MENSAL",
        valor: -119.9,
      },
    ];

    const result = computeRecurringBillsStatus(
      bills,
      monthTxs,
      "2026-10",
      new Date(2026, 9, 15)
    );

    assert.equal(result.paidCount, 1);
    assert.equal(result.pendingCount, 1);
    assert.equal(result.items[0].status, "paid_auto");
    assert.equal(result.items[0].paidAmount, 119.9);
    assert.equal(result.items[1].status, "pending");
  });
});

describe("Multi-Profile v5 Isolation & Backups", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    globalThis.window = {
      localStorage: createMockMemoryStorage(),
      matchMedia: () => ({ matches: false }),
    };
    updateAppState(getInitialState());
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it("isolates transactions when creating, switching, renaming and deleting profiles", () => {
    updateActiveProfile((p) => ({
      ...p,
      transactions: [
        {
          id: "tx-p1",
          dedupKey: "k1",
          date: "2026-10-01",
          monthKey: "2026-10",
          descricao: "Aluguel Casa 01",
          valor: 1000,
        },
      ],
    }));

    const profile2 = createAndSwitchProfile("Dé", { rentalsEnabled: false });
    let state = JSON.parse(
      globalThis.window.localStorage.getItem("meu_dashboard_v2_state")
    );
    assert.equal(state.profiles.length, 2);
    assert.equal(getActiveProfile(state).id, profile2.id);
    assert.equal(getActiveProfile(state).transactions.length, 0);

    renameProfile(profile2.id, "Finanças Dé");
    state = JSON.parse(
      globalThis.window.localStorage.getItem("meu_dashboard_v2_state")
    );
    assert.equal(getActiveProfile(state).name, "Finanças Dé");

    switchProfile("profile-default");
    state = JSON.parse(
      globalThis.window.localStorage.getItem("meu_dashboard_v2_state")
    );
    assert.equal(getActiveProfile(state).transactions.length, 1);

    deleteProfile(profile2.id);
    state = JSON.parse(
      globalThis.window.localStorage.getItem("meu_dashboard_v2_state")
    );
    assert.equal(state.profiles.length, 1);
  });

  it("deduplicates merged transactions and parses single + multi backups", () => {
    const existing = [{ id: "1", dedupKey: "k1", date: "2026-10-01" }];
    const incoming = [
      { id: "1b", dedupKey: "k1", date: "2026-10-01" },
      { id: "2", dedupKey: "k2", date: "2026-10-05" },
    ];
    const merged = mergeImportedTransactions(existing, incoming);
    assert.equal(merged.addedCount, 1);
    assert.equal(merged.duplicateCount, 1);
    assert.equal(merged.merged[0].dedupKey, "k2");

    const singleBackup = parseBackupPayload(
      JSON.stringify({ transactions: existing, tenants: [] })
    );
    assert.equal(singleBackup.kind, "single");

    const multiBackup = parseBackupPayload(
      JSON.stringify(getInitialState())
    );
    assert.equal(multiBackup.kind, "multi");
    assert.equal(multiBackup.state.version, 5);
  });
});

function createMockIndexedDB() {
  const stores = new Map();
  const objectStoreNames = {
    contains(name) {
      return stores.has(name);
    },
  };

  return {
    open() {
      const req = {
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        result: null,
      };
      queueMicrotask(() => {
        const db = {
          objectStoreNames,
          onversionchange: null,
          createObjectStore(name) {
            if (!stores.has(name)) stores.set(name, new Map());
          },
          transaction(storeName) {
            if (!stores.has(storeName)) stores.set(storeName, new Map());
            const map = stores.get(storeName);
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore() {
                return {
                  get(key) {
                    const getReq = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      getReq.result = map.has(key) ? map.get(key) : undefined;
                      getReq.onsuccess?.();
                    });
                    return getReq;
                  },
                  put(val, key) {
                    map.set(key, structuredClone(val));
                    queueMicrotask(() => tx.oncomplete?.());
                  },
                  delete(key) {
                    map.delete(key);
                    queueMicrotask(() => tx.oncomplete?.());
                  },
                };
              },
            };
            return tx;
          },
          close() {},
        };
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
    _dumpStore(storeName = "app_state") {
      return stores.get(storeName);
    },
  };
}

describe("IndexedDB Persistence & Graceful localStorage Quota Fallback", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    resetStorageRuntimeForTests();
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it("migrates localStorage data into IndexedDB and recovers full state on reload even when localStorage only has quota marker", async () => {
    const rawMap = new Map();
    let throwQuotaOnLargeWrite = false;
    const mockIdb = createMockIndexedDB();

    globalThis.window = {
      localStorage: {
        getItem: (k) => (rawMap.has(k) ? rawMap.get(k) : null),
        setItem: (k, v) => {
          if (throwQuotaOnLargeWrite && String(v).length > 200) {
            const err = new Error("QuotaExceededError");
            err.name = "QuotaExceededError";
            throw err;
          }
          rawMap.set(k, String(v));
        },
        removeItem: (k) => rawMap.delete(k),
        clear: () => rawMap.clear(),
      },
      indexedDB: mockIdb,
      matchMedia: () => ({ matches: false }),
    };

    resetStorageRuntimeForTests();
    const initial = getInitialState();
    initial.theme = "dark";
    initial.profiles[0].transactions = [
      {
        id: "tx-big-1",
        dedupKey: "k-big-1",
        date: "2026-11-15",
        monthKey: "2026-11",
        descricao: "Lançamento grande para testar IndexedDB",
        valor: -450,
      },
    ];

    throwQuotaOnLargeWrite = true;
    const mirrorOk = saveAppState(initial);
    assert.equal(mirrorOk, false);

    const marker = JSON.parse(rawMap.get("meu_dashboard_v2_state"));
    assert.equal(marker._storedInIndexedDB, true);
    assert.equal(marker.theme, "dark");

    // Simulate reload where synchronous loadAppState only sees the small theme marker
    const preHydrate = loadAppState();
    assert.equal(preHydrate.theme, "dark");
    assert.equal(preHydrate.profiles[0].transactions.length, 0);

    // Ensure queued IDB write finishes before simulating a fresh page reload
    await flushIndexedDbWritesForTests();

    // Wait for queued IDB write and hydrate from IndexedDB
    resetStorageRuntimeForTests();
    const hydration = await hydrateStorageFromIndexedDB();
    assert.equal(hydration.backend, "indexeddb");
    assert.equal(hydration.hydrated, true);
    assert.equal(getStorageBackendStatus(), "indexeddb");
    assert.equal(
      mockIdb._dumpStore("app_state").get("root").profiles[0].transactions[0].id,
      "tx-big-1"
    );
  });
});
