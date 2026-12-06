import {
  CURRENT_RULES_VERSION,
  DEFAULT_PIX_RULE,
  DEFAULT_RULES,
  DEFAULT_TRACKING_CONFIG,
  LEGACY_VILA_TRACKING_CONFIG,
} from "./defaults.js";
import {
  idbReadState,
  idbWriteState,
  isIndexedDBSupported,
} from "./indexedDb.js";

const STORAGE_KEY = "meu_dashboard_v2_state";

export const DEFAULT_SETTINGS = {
  onboardingCompleted: false,
  rulesVersion: CURRENT_RULES_VERSION,
  modules: {
    rentals: false,
  },
  ...DEFAULT_TRACKING_CONFIG,
};

function pickLabel(value, fallback) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 40)
    : fallback;
}

function migrateRulesIfNeeded(rules, savedVersion) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return DEFAULT_RULES;
  }

  if (Number(savedVersion) >= CURRENT_RULES_VERSION) {
    return rules;
  }

  const migrated = rules.map((rule) => {
    if (rule.id === "rule-cards") {
      const cleaned = (rule.keywords || []).filter((kw) => {
        const upper = String(kw || "").trim().toUpperCase();
        return upper !== "ELO" && upper !== "VISA";
      });
      return {
        ...rule,
        keywords: Array.from(
          new Set([
            ...cleaned,
            "PAGAMENTO DE FATURA",
            "CARTAO CREDITO",
            "FATURA VISA",
            "CARTAO VISA",
            "FATURA ELO",
            "CARTAO ELO",
          ])
        ),
      };
    }

    if (rule.id === "rule-fixed") {
      const normalized = (rule.keywords || []).map((kw) =>
        String(kw || "").trim().toUpperCase() === "GAS" ? "GAS" : kw
      );
      return {
        ...rule,
        keywords: Array.from(new Set([...normalized, "AGUAS"])),
      };
    }

    if (rule.id === "rule-shopping") {
      return {
        ...rule,
        keywords: Array.from(new Set(["LOJAS", ...(rule.keywords || [])])),
      };
    }

    return rule;
  });

  if (!migrated.some((r) => r.id === "rule-pix")) {
    migrated.push(DEFAULT_PIX_RULE);
  }

  return migrated;
}

function normalizeSettings(rawSettings, { hasLegacyTenants = false, hasLegacyTxs = false } = {}) {
  if (!rawSettings || typeof rawSettings !== "object") {
    const baseTracking = hasLegacyTenants
      ? LEGACY_VILA_TRACKING_CONFIG
      : DEFAULT_TRACKING_CONFIG;

    return {
      onboardingCompleted: hasLegacyTenants || hasLegacyTxs,
      rulesVersion: CURRENT_RULES_VERSION,
      modules: {
        rentals: hasLegacyTenants,
      },
      ...baseTracking,
    };
  }

  const isLegacySettings = !rawSettings.trackingItemLabel;
  const useVilaDefaults =
    isLegacySettings &&
    (hasLegacyTenants ||
      (typeof rawSettings.rentalModuleName === "string" &&
        rawSettings.rentalModuleName.toLowerCase().includes("vila")));
  const fallback = useVilaDefaults
    ? LEGACY_VILA_TRACKING_CONFIG
    : DEFAULT_TRACKING_CONFIG;

  return {
    onboardingCompleted: Boolean(rawSettings.onboardingCompleted),
    rulesVersion: CURRENT_RULES_VERSION,
    modules: {
      rentals: Boolean(rawSettings.modules?.rentals),
    },
    rentalModuleName: pickLabel(
      rawSettings.rentalModuleName,
      fallback.rentalModuleName
    ),
    trackingItemLabel: pickLabel(
      rawSettings.trackingItemLabel,
      fallback.trackingItemLabel
    ),
    trackingItemPlural: pickLabel(
      rawSettings.trackingItemPlural,
      fallback.trackingItemPlural
    ),
    trackingUnitLabel: pickLabel(
      rawSettings.trackingUnitLabel,
      fallback.trackingUnitLabel
    ),
    trackingCategoryName: pickLabel(
      rawSettings.trackingCategoryName,
      fallback.trackingCategoryName
    ),
  };
}

function sanitizeBudgets(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result = {};
  for (const [key, val] of Object.entries(raw)) {
    const cleanKey = String(key || "").trim();
    const num = Number(val);
    if (cleanKey && Number.isFinite(num) && num > 0) {
      result[cleanKey] = Math.round(num * 100) / 100;
    }
  }
  return result;
}

function sanitizeRecurringBills(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object" && String(item.name || "").trim())
    .map((item, idx) => {
      const parsedAmount = Number(item.amount);
      const parsedDue = Number.parseInt(item.dueDay, 10);
      const keywords = Array.isArray(item.keywords)
        ? Array.from(
            new Set(
              item.keywords
                .map((k) => String(k || "").trim().toUpperCase())
                .filter((k) => k.length >= 2)
            )
          )
        : [];

      const paidMonths = {};
      if (
        item.paidMonths &&
        typeof item.paidMonths === "object" &&
        !Array.isArray(item.paidMonths)
      ) {
        for (const [mk, meta] of Object.entries(item.paidMonths)) {
          if (/^\d{4}-\d{2}$/.test(mk) && meta && typeof meta === "object") {
            paidMonths[mk] = {
              paidAt: meta.paidAt || "",
              amount: Number.isFinite(Number(meta.amount))
                ? Math.round(Number(meta.amount) * 100) / 100
                : 0,
              txId: meta.txId || null,
            };
          }
        }
      }

      return {
        id: String(item.id || `bill-${idx}`),
        name: String(item.name).trim().slice(0, 60),
        category:
          String(item.category || "Contas Fixas").trim().slice(0, 40) ||
          "Contas Fixas",
        amount:
          Number.isFinite(parsedAmount) && parsedAmount > 0
            ? Math.round(parsedAmount * 100) / 100
            : 0,
        dueDay:
          Number.isFinite(parsedDue) && parsedDue >= 1 && parsedDue <= 31
            ? parsedDue
            : 5,
        keywords,
        paidMonths,
      };
    });
}

function createProfileId() {
  return `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyProfile(name = "Perfil Principal", options = {}) {
  const { id, rentalsEnabled = false, trackingConfig = null } = options;
  const cleanName = (name || "").trim().slice(0, 40) || "Perfil Principal";

  return {
    id: id || createProfileId(),
    name: cleanName,
    transactions: [],
    tenants: [],
    rules: DEFAULT_RULES,
    imports: [],
    budgets: {},
    recurringBills: [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(trackingConfig || {}),
      modules: {
        ...DEFAULT_SETTINGS.modules,
        rentals: Boolean(rentalsEnabled),
      },
    },
  };
}

export function sanitizeProfile(rawProfile, index = 0) {
  if (!rawProfile || typeof rawProfile !== "object") {
    return createEmptyProfile(
      index === 0 ? "Perfil Principal" : `Perfil ${index + 1}`,
      { id: index === 0 ? "profile-default" : `profile-${index}` }
    );
  }

  const transactions = Array.isArray(rawProfile.transactions)
    ? rawProfile.transactions
    : [];
  const tenants = Array.isArray(rawProfile.tenants) ? rawProfile.tenants : [];
  const savedRulesVersion = Number(rawProfile.settings?.rulesVersion) || 1;
  const settings = normalizeSettings(rawProfile.settings, {
    hasLegacyTenants: tenants.length > 0,
    hasLegacyTxs: transactions.length > 0,
  });

  const rawName =
    typeof rawProfile.name === "string" ? rawProfile.name.trim().slice(0, 40) : "";
  const isVilaOrigin =
    tenants.length > 0 ||
    settings.rentalModuleName.toLowerCase().includes("vila");
  const fallbackName = isVilaOrigin
    ? "Gestão da Vila"
    : index === 0
    ? "Perfil Principal"
    : `Perfil ${index + 1}`;

  return {
    id: String(
      rawProfile.id || (index === 0 ? "profile-default" : `profile-${index}`)
    ),
    name: rawName || fallbackName,
    transactions,
    tenants,
    rules: migrateRulesIfNeeded(rawProfile.rules, savedRulesVersion),
    imports: Array.isArray(rawProfile.imports) ? rawProfile.imports : [],
    budgets: sanitizeBudgets(rawProfile.budgets),
    recurringBills: sanitizeRecurringBills(rawProfile.recurringBills),
    settings,
  };
}

export function getInitialState() {
  const defaultProfile = createEmptyProfile("Perfil Principal", {
    id: "profile-default",
  });
  return {
    version: 5,
    theme: "light",
    activeProfileId: defaultProfile.id,
    profiles: [defaultProfile],
  };
}

const SERVER_SNAPSHOT = getInitialState();
let cachedClientState = null;
let stateMutationEpoch = 0;
let storageBackend = "localstorage";
let idbWriteQueue = Promise.resolve(false);
const listeners = new Set();

function writeLocalMirror(state) {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 5,
          theme: state?.theme === "dark" ? "dark" : "light",
          _storedInIndexedDB: true,
        })
      );
    } catch {
      // localStorage indisponível
    }
    return false;
  }
}

function enqueueIndexedDbWrite(state) {
  if (!isIndexedDBSupported()) {
    return Promise.resolve(false);
  }
  const snapshot = state;
  idbWriteQueue = idbWriteQueue
    .catch(() => false)
    .then(async () => {
      const ok = await idbWriteState(snapshot);
      if (ok) {
        storageBackend = "indexeddb";
      }
      return ok;
    });
  return idbWriteQueue;
}

export function sanitizeState(parsed) {
  const base = getInitialState();
  if (!parsed || typeof parsed !== "object") return base;

  const theme = parsed.theme === "dark" ? "dark" : "light";

  if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
    const profiles = parsed.profiles.map((p, idx) => sanitizeProfile(p, idx));
    const hasActive = profiles.some((p) => p.id === parsed.activeProfileId);
    return {
      version: 5,
      theme,
      activeProfileId: hasActive ? parsed.activeProfileId : profiles[0].id,
      profiles,
    };
  }

  const migratedProfile = sanitizeProfile(
    { ...parsed, id: "profile-default" },
    0
  );

  return {
    version: 5,
    theme,
    activeProfileId: migratedProfile.id,
    profiles: [migratedProfile],
  };
}

export function getActiveProfile(rootState) {
  const profiles = rootState?.profiles;
  if (!Array.isArray(profiles) || profiles.length === 0) {
    return getInitialState().profiles[0];
  }
  return (
    profiles.find((p) => p.id === rootState.activeProfileId) || profiles[0]
  );
}

export function loadAppState() {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersDark =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      return {
        ...getInitialState(),
        theme: prefersDark ? "dark" : "light",
      };
    }

    const parsed = JSON.parse(raw);
    if (parsed && parsed._storedInIndexedDB === true) {
      return {
        ...getInitialState(),
        theme: parsed.theme === "dark" ? "dark" : "light",
      };
    }
    return sanitizeState(parsed);
  } catch {
    return getInitialState();
  }
}

export function saveAppState(state) {
  if (typeof window === "undefined") return false;
  enqueueIndexedDbWrite(state);
  return writeLocalMirror(state);
}

export function getClientSnapshot() {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  if (!cachedClientState) {
    cachedClientState = loadAppState();
  }
  return cachedClientState;
}

export function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function subscribeAppState(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateAppState(updater) {
  const prev = getClientSnapshot();
  const next = typeof updater === "function" ? updater(prev) : updater;
  stateMutationEpoch += 1;
  cachedClientState = next;
  saveAppState(next);
  listeners.forEach((listener) => listener());
}

export function getStorageBackendStatus() {
  return storageBackend;
}

export function flushIndexedDbWritesForTests() {
  return idbWriteQueue;
}

export function resetStorageRuntimeForTests() {
  cachedClientState = null;
  stateMutationEpoch = 0;
  storageBackend = "localstorage";
  idbWriteQueue = Promise.resolve(false);
}

export async function hydrateStorageFromIndexedDB() {
  if (!isIndexedDBSupported()) {
    return { backend: "localstorage", hydrated: false, migrated: false };
  }

  const startEpoch = stateMutationEpoch;
  await idbWriteQueue.catch(() => false);
  const current = getClientSnapshot();
  const idbData = await idbReadState();

  if (stateMutationEpoch !== startEpoch) {
    await enqueueIndexedDbWrite(cachedClientState || current);
    return { backend: storageBackend, hydrated: false, migrated: false };
  }

  if (idbData && typeof idbData === "object") {
    const sanitized = sanitizeState(idbData);
    cachedClientState = sanitized;
    storageBackend = "indexeddb";
    writeLocalMirror(sanitized);
    listeners.forEach((listener) => listener());
    return { backend: "indexeddb", hydrated: true, migrated: false };
  }

  const ok = await enqueueIndexedDbWrite(current);
  return {
    backend: ok ? "indexeddb" : storageBackend,
    hydrated: false,
    migrated: ok,
  };
}

export function updateActiveProfile(updater) {
  updateAppState((prev) => {
    const active = getActiveProfile(prev);
    const nextProfile =
      typeof updater === "function" ? updater(active) : updater;
    return {
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === active.id ? nextProfile : p
      ),
    };
  });
}

export function switchProfile(profileId) {
  updateAppState((prev) => {
    if (!prev.profiles.some((p) => p.id === profileId)) return prev;
    return {
      ...prev,
      activeProfileId: profileId,
    };
  });
}

export function createAndSwitchProfile(name, options = {}) {
  const newProfile = createEmptyProfile(name, options);
  updateAppState((prev) => ({
    ...prev,
    activeProfileId: newProfile.id,
    profiles: [...prev.profiles, newProfile],
  }));
  return newProfile;
}

export function renameProfile(profileId, newName) {
  const clean = (newName || "").trim().slice(0, 40);
  if (!clean) return;
  updateAppState((prev) => ({
    ...prev,
    profiles: prev.profiles.map((p) =>
      p.id === profileId ? { ...p, name: clean } : p
    ),
  }));
}

export function deleteProfile(profileId) {
  updateAppState((prev) => {
    if (prev.profiles.length <= 1) return prev;
    const remaining = prev.profiles.filter((p) => p.id !== profileId);
    const nextActiveId =
      prev.activeProfileId === profileId ? remaining[0].id : prev.activeProfileId;
    return {
      ...prev,
      activeProfileId: nextActiveId,
      profiles: remaining,
    };
  });
}

export function mergeImportedTransactions(existing, incoming) {
  const existingKeys = new Set((existing || []).map((t) => t.dedupKey));
  const added = [];
  let duplicateCount = 0;

  for (const tx of incoming || []) {
    if (existingKeys.has(tx.dedupKey)) {
      duplicateCount += 1;
    } else {
      existingKeys.add(tx.dedupKey);
      added.push(tx);
    }
  }

  const merged = [...added, ...(existing || [])].sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );

  return {
    merged,
    addedCount: added.length,
    duplicateCount,
  };
}

export function exportBackupJSON(rootState) {
  const payload = {
    version: 5,
    exportedAt: new Date().toISOString(),
    ...rootState,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `mycontrol-backup-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function parseBackupPayload(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Backup inválido.");
  }

  if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
    return { kind: "multi", state: sanitizeState(parsed) };
  }

  return { kind: "single", profile: sanitizeProfile(parsed, 0) };
}

export function parseBackupJSON(text) {
  const parsed = JSON.parse(text);
  return sanitizeState(parsed);
}

export function exportTransactionsCSV(transactions, options = {}) {
  const { includeTenantColumn = false, tenantColumnLabel = "Inquilino" } =
    options;
  const colLabel = (tenantColumnLabel || "").trim() || "Inquilino";
  const headers = includeTenantColumn
    ? [
        "Data",
        "Banco/Conta",
        "Descrição",
        "Categoria",
        colLabel,
        "Tipo",
        "Valor",
      ]
    : ["Data", "Banco/Conta", "Descrição", "Categoria", "Tipo", "Valor"];

  const escapeCsv = (val) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = (transactions || []).map((tx) => {
    const baseCols = [
      tx.dateBR || tx.date || "",
      tx.accountLabel || "",
      tx.descricao || "",
      tx.categoria || "",
    ];
    if (includeTenantColumn) {
      baseCols.push(tx.tenantName || "");
    }
    baseCols.push(
      tx.valor > 0 ? "Entrada" : "Saída",
      Number(tx.valor || 0).toFixed(2).replace(".", ",")
    );
    return baseCols;
  });

  const csvContent =
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(";")).join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `extrato-mycontrol-${stamp}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
