"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Building2,
  Check,
  Database,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  Moon,
  PenLine,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Target,
  Upload,
  UserPlus,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import {
  classifyTransactions,
  extractCandidatePayers,
  formatMonthLabel,
} from "@/lib/categorizer";
import { inspectCSVFile } from "@/lib/csvParser";
import {
  createDemoData,
  DEFAULT_RULES,
  DEFAULT_TRACKING_CONFIG,
  isRentalsCategory,
} from "@/lib/defaults";
import { estimateStorageUsage } from "@/lib/indexedDb";
import {
  extractCounterpartyName,
  getCanonicalPersonKey,
  parseOFXFile,
} from "@/lib/ofxParser";
import {
  createAndSwitchProfile,
  createEmptyProfile,
  DEFAULT_SETTINGS,
  deleteProfile,
  exportBackupJSON,
  getClientSnapshot,
  getServerSnapshot,
  getStorageBackendStatus,
  hydrateStorageFromIndexedDB,
  mergeImportedTransactions,
  parseBackupPayload,
  renameProfile,
  subscribeAppState,
  switchProfile,
  updateActiveProfile,
  updateAppState,
} from "@/lib/storage";
import CsvImportModal from "./CsvImportModal";
import ImportHelpModal from "./ImportHelpModal";
import ManagementCustomizer from "./ManagementCustomizer";
import ManualTransactionModal from "./ManualTransactionModal";
import OverviewTab from "./OverviewTab";
import PlanningTab from "./PlanningTab";
import ProfileManagerModal from "./ProfileManagerModal";
import SettingsTab from "./SettingsTab";
import TenantPickerModal from "./TenantPickerModal";
import TransactionsTab from "./TransactionsTab";
import { usePwa } from "./usePwa";
import VilaTab from "./VilaTab";

const LABEL_SETTINGS_KEYS = [
  "rentalModuleName",
  "trackingItemLabel",
  "trackingItemPlural",
  "trackingUnitLabel",
  "trackingCategoryName",
];

function createImportBatchId() {
  return `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createManualTxId() {
  return `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function DashboardApp() {
  const rootState = useSyncExternalStore(
    subscribeAppState,
    getClientSnapshot,
    getServerSnapshot
  );
  const profiles = rootState.profiles;
  const state =
    profiles.find((p) => p.id === rootState.activeProfileId) || profiles[0];

  const settings = state.settings || DEFAULT_SETTINGS;
  const rentalsEnabled = Boolean(settings.modules?.rentals);
  const rentalModuleName =
    (settings.rentalModuleName || "").trim() ||
    DEFAULT_TRACKING_CONFIG.rentalModuleName;
  const trackingItemLabel =
    (settings.trackingItemLabel || "").trim() ||
    DEFAULT_TRACKING_CONFIG.trackingItemLabel;
  const trackingItemPlural =
    (settings.trackingItemPlural || "").trim() ||
    DEFAULT_TRACKING_CONFIG.trackingItemPlural;
  const trackingUnitLabel =
    (settings.trackingUnitLabel || "").trim() ||
    DEFAULT_TRACKING_CONFIG.trackingUnitLabel;
  const trackingCategoryName =
    (settings.trackingCategoryName || "").trim() ||
    DEFAULT_TRACKING_CONFIG.trackingCategoryName;

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedMonthOverride, setSelectedMonthOverride] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState("ALL");
  const [selectedTenantIds, setSelectedTenantIds] = useState([]);
  const [extratoCategory, setExtratoCategory] = useState("ALL");
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [manualModal, setManualModal] = useState({
    open: false,
    tx: null,
    defaultDate: "",
  });
  const [csvQueue, setCsvQueue] = useState([]);
  const [isImportHelpOpen, setIsImportHelpOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState(null);
  const [storageStatus, setStorageStatus] = useState({
    backend: "localstorage",
    usageBytes: null,
    quotaBytes: null,
  });

  const { canInstall, triggerInstall, isOffline } = usePwa();

  const effectiveActiveTab =
    !rentalsEnabled && activeTab === "vila" ? "overview" : activeTab;

  const navItems = useMemo(() => {
    const items = [
      { id: "overview", label: "Visão Geral", icon: LayoutDashboard },
      { id: "planning", label: "Planejamento", icon: Target },
    ];
    if (rentalsEnabled) {
      items.push({ id: "vila", label: rentalModuleName, icon: Building2 });
    }
    items.push(
      { id: "extrato", label: "Extrato", icon: FileSpreadsheet },
      { id: "settings", label: "Configurações", icon: Settings }
    );
    return items;
  }, [rentalsEnabled, rentalModuleName]);

  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      rootState.theme === "dark"
    );
  }, [rootState.theme]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await hydrateStorageFromIndexedDB();
      const est = await estimateStorageUsage();
      if (!cancelled) {
        setStorageStatus({
          backend: res?.backend || getStorageBackendStatus(),
          usageBytes: est?.usageBytes ?? null,
          quotaBytes: est?.quotaBytes ?? null,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = (message, type = "success") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };

  const allClassifiedTxs = useMemo(
    () =>
      classifyTransactions(state.transactions, state.tenants, state.rules, {
        rentalsEnabled,
        trackingCategoryName,
      }),
    [
      state.transactions,
      state.tenants,
      state.rules,
      rentalsEnabled,
      trackingCategoryName,
    ]
  );

  const accounts = useMemo(() => {
    const map = new Map();
    for (const tx of allClassifiedTxs) {
      if (tx.accountKey && !map.has(tx.accountKey)) {
        map.set(tx.accountKey, tx.accountLabel || tx.bankName || tx.accountKey);
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [allClassifiedTxs]);

  const accountScopedTxs = useMemo(() => {
    if (selectedAccount === "ALL") return allClassifiedTxs;
    return allClassifiedTxs.filter((tx) => tx.accountKey === selectedAccount);
  }, [allClassifiedTxs, selectedAccount]);

  const availableMonths = useMemo(() => {
    const set = new Set(
      accountScopedTxs.map((tx) => tx.monthKey).filter(Boolean)
    );
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [accountScopedTxs]);

  const effectiveMonth = useMemo(() => {
    if (selectedMonthOverride === "ALL") return "ALL";
    if (
      selectedMonthOverride &&
      availableMonths.includes(selectedMonthOverride)
    ) {
      return selectedMonthOverride;
    }
    return availableMonths[0] || "ALL";
  }, [selectedMonthOverride, availableMonths]);

  const periodScopedTxs = useMemo(() => {
    if (effectiveMonth === "ALL") return accountScopedTxs;
    return accountScopedTxs.filter((tx) => tx.monthKey === effectiveMonth);
  }, [accountScopedTxs, effectiveMonth]);

  const planningMonthKey = useMemo(() => {
    if (effectiveMonth !== "ALL") return effectiveMonth;
    return availableMonths[0] || "";
  }, [effectiveMonth, availableMonths]);

  const planningMonthTxs = useMemo(() => {
    if (effectiveMonth !== "ALL") return periodScopedTxs;
    if (!planningMonthKey) return [];
    return accountScopedTxs.filter((tx) => tx.monthKey === planningMonthKey);
  }, [effectiveMonth, periodScopedTxs, planningMonthKey, accountScopedTxs]);

  const candidatePayers = useMemo(
    () =>
      rentalsEnabled
        ? extractCandidatePayers(accountScopedTxs, state.tenants)
        : [],
    [rentalsEnabled, accountScopedTxs, state.tenants]
  );

  const resetTransientFilters = () => {
    setSelectedMonthOverride(null);
    setSelectedAccount("ALL");
    setSelectedTenantIds([]);
    setExtratoCategory("ALL");
    setIsPickerOpen(false);
    setCsvQueue([]);
  };

  const handleSwitchProfile = (profileId) => {
    const target = profiles.find((p) => p.id === profileId);
    switchProfile(profileId);
    resetTransientFilters();
    if (target) {
      showToast(`Perfil ativo: ${target.name}`, "info");
    }
  };

  const handleCreateProfile = (name, options) => {
    const created = createAndSwitchProfile(name, options);
    resetTransientFilters();
    setActiveTab("overview");
    showToast(`Perfil "${created.name}" criado e selecionado!`);
  };

  const handleRenameProfile = (profileId, newName) => {
    renameProfile(profileId, newName);
    showToast(`Perfil renomeado para "${newName}".`);
  };

  const handleDeleteProfile = (profileId) => {
    deleteProfile(profileId);
    resetTransientFilters();
    showToast("Perfil removido.", "info");
  };

  const handleUpdateSettings = (patch) => {
    updateActiveProfile((prev) => {
      const currentSettings = prev.settings || DEFAULT_SETTINGS;
      const nextModules = patch.modules
        ? { ...(currentSettings.modules || {}), ...patch.modules }
        : { ...(currentSettings.modules || {}) };

      const nextLabels = {};
      for (const key of LABEL_SETTINGS_KEYS) {
        if (patch[key] !== undefined) {
          nextLabels[key] = String(patch[key]).slice(0, 40);
        }
      }

      return {
        ...prev,
        settings: {
          ...currentSettings,
          ...patch,
          ...nextLabels,
          modules: nextModules,
        },
      };
    });
  };

  const handleToggleRentalsModule = (enabled, { silent = false } = {}) => {
    const nextEnabled = Boolean(enabled);
    updateActiveProfile((prev) => {
      const currentSettings = prev.settings || DEFAULT_SETTINGS;
      return {
        ...prev,
        settings: {
          ...currentSettings,
          onboardingCompleted: true,
          modules: {
            ...(currentSettings.modules || {}),
            rentals: nextEnabled,
          },
        },
      };
    });

    if (!nextEnabled) {
      setSelectedTenantIds([]);
      if (
        extratoCategory === trackingCategoryName ||
        isRentalsCategory(extratoCategory)
      ) {
        setExtratoCategory("ALL");
      }
      if (activeTab === "vila") {
        setActiveTab("overview");
      }
    }

    if (!silent) {
      showToast(
        nextEnabled
          ? `Módulo "${rentalModuleName}" ativado.`
          : "Modo Finanças Pessoais ativado (seus dados da gestão continuam preservados).",
        "info"
      );
    }
  };

  const handleImportFiles = async (fileList) => {
    const allFiles = Array.from(fileList || []);
    const ofxFiles = allFiles.filter((f) =>
      f.name.toLowerCase().endsWith(".ofx")
    );
    const csvFiles = allFiles.filter((f) =>
      f.name.toLowerCase().endsWith(".csv")
    );

    if (ofxFiles.length === 0 && csvFiles.length === 0) {
      showToast("Selecione pelo menos um arquivo .ofx ou .csv.", "error");
      return;
    }

    if (ofxFiles.length > 0) {
      let totalAdded = 0;
      let totalDuplicates = 0;
      let newestMonth = null;
      const newBatches = [];
      let incomingPool = [];

      for (const file of ofxFiles) {
        try {
          const parsed = await parseOFXFile(file);
          const batchId = createImportBatchId();
          const tagged = parsed.transactions.map((tx) => ({
            ...tx,
            importBatchId: batchId,
          }));

          incomingPool = [...incomingPool, ...tagged];
          if (parsed.months.length > 0) {
            const last = parsed.months[parsed.months.length - 1];
            if (!newestMonth || last > newestMonth) newestMonth = last;
          }

          newBatches.push({
            id: batchId,
            fileName: parsed.fileName,
            format: "OFX",
            accountLabel: parsed.accountLabel,
            importedAt: new Date().toISOString(),
            rawCount: tagged.length,
          });
        } catch {
          showToast(`Não foi possível ler o arquivo ${file.name}.`, "error");
        }
      }

      if (incomingPool.length > 0) {
        updateActiveProfile((prev) => {
          const { merged, addedCount, duplicateCount } =
            mergeImportedTransactions(prev.transactions, incomingPool);
          totalAdded = addedCount;
          totalDuplicates = duplicateCount;

          const updatedBatches = newBatches.map((b) => ({
            ...b,
            addedCount: b.rawCount,
            duplicateCount: 0,
          }));

          if (ofxFiles.length === 1 && updatedBatches[0]) {
            updatedBatches[0].addedCount = addedCount;
            updatedBatches[0].duplicateCount = duplicateCount;
          }

          return {
            ...prev,
            transactions: merged,
            imports: [...updatedBatches, ...prev.imports],
            settings: {
              ...(prev.settings || DEFAULT_SETTINGS),
              onboardingCompleted: true,
            },
          };
        });

        if (newestMonth) {
          setSelectedMonthOverride(newestMonth);
        }

        showToast(
          `${totalAdded} transaç${
            totalAdded === 1 ? "ão importada" : "ões importadas"
          }${
            totalDuplicates > 0
              ? ` (${totalDuplicates} duplicadas ignoradas)`
              : ""
          }.`
        );
      } else {
        showToast("Nenhuma transação encontrada nos arquivos OFX.", "error");
      }
    }

    if (csvFiles.length > 0) {
      const inspectedList = [];
      for (const file of csvFiles) {
        try {
          const inspected = await inspectCSVFile(file);
          inspectedList.push(inspected);
        } catch {
          showToast(`Não foi possível ler o CSV ${file.name}.`, "error");
        }
      }
      if (inspectedList.length > 0) {
        setCsvQueue((prev) => [...prev, ...inspectedList]);
      }
    }
  };

  const handleConfirmCsvImport = (parsed) => {
    const batchId = createImportBatchId();
    const tagged = (parsed.transactions || []).map((tx) => ({
      ...tx,
      importBatchId: batchId,
    }));

    let totalAdded = 0;
    let totalDuplicates = 0;

    updateActiveProfile((prev) => {
      const { merged, addedCount, duplicateCount } = mergeImportedTransactions(
        prev.transactions,
        tagged
      );
      totalAdded = addedCount;
      totalDuplicates = duplicateCount;

      const batch = {
        id: batchId,
        fileName: parsed.fileName,
        format: "CSV",
        accountLabel: parsed.accountLabel,
        importedAt: new Date().toISOString(),
        rawCount: tagged.length,
        addedCount,
        duplicateCount,
      };

      return {
        ...prev,
        transactions: merged,
        imports: [batch, ...prev.imports],
        settings: {
          ...(prev.settings || DEFAULT_SETTINGS),
          onboardingCompleted: true,
        },
      };
    });

    if (parsed.months?.length > 0) {
      setSelectedMonthOverride(parsed.months[parsed.months.length - 1]);
    }

    setCsvQueue((prev) => prev.slice(1));
    showToast(
      `${totalAdded} lançamento${totalAdded === 1 ? "" : "s"} do CSV importado${
        totalAdded === 1 ? "" : "s"
      }${
        totalDuplicates > 0 ? ` (${totalDuplicates} duplicados ignorados)` : ""
      }.`
    );
  };

  const openNewManualModal = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const defaultDate =
      effectiveMonth !== "ALL" && /^\d{4}-\d{2}$/.test(effectiveMonth)
        ? effectiveMonth === todayStr.slice(0, 7)
          ? todayStr
          : `${effectiveMonth}-01`
        : todayStr;
    setManualModal({ open: true, tx: null, defaultDate });
  };

  const openEditManualModal = (tx) => {
    setManualModal({
      open: true,
      tx,
      defaultDate: tx.date || new Date().toISOString().slice(0, 10),
    });
  };

  const handleSaveManualTransaction = (txObj) => {
    let isUpdate = false;
    updateActiveProfile((prev) => {
      isUpdate = prev.transactions.some((t) => t.id === txObj.id);
      const nextTxs = isUpdate
        ? prev.transactions.map((t) => (t.id === txObj.id ? txObj : t))
        : [txObj, ...prev.transactions];

      nextTxs.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      return {
        ...prev,
        transactions: nextTxs,
        settings: {
          ...(prev.settings || DEFAULT_SETTINGS),
          onboardingCompleted: true,
        },
      };
    });

    if (!isUpdate && txObj.monthKey) {
      setSelectedMonthOverride(txObj.monthKey);
    }
    showToast(
      isUpdate
        ? "Lançamento manual atualizado."
        : "Lançamento manual adicionado!"
    );
  };

  const handleDeleteManualTransaction = (txId) => {
    updateActiveProfile((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== txId),
    }));
    showToast("Lançamento manual excluído.", "info");
  };

  const handleSetBudget = (categoryName, amount) => {
    updateActiveProfile((prev) => {
      const nextBudgets = { ...(prev.budgets || {}) };
      if (Number(amount) > 0) {
        nextBudgets[categoryName] = Math.round(Number(amount) * 100) / 100;
      } else {
        delete nextBudgets[categoryName];
      }
      return {
        ...prev,
        budgets: nextBudgets,
      };
    });
    showToast(
      Number(amount) > 0
        ? `Meta mensal de "${categoryName}" salva.`
        : `Meta mensal de "${categoryName}" removida.`,
      Number(amount) > 0 ? "success" : "info"
    );
  };

  const handleSaveRecurringBill = (billObj) => {
    updateActiveProfile((prev) => {
      const list = prev.recurringBills || [];
      const exists = list.some((b) => b.id === billObj.id);
      return {
        ...prev,
        recurringBills: exists
          ? list.map((b) => (b.id === billObj.id ? billObj : b))
          : [...list, billObj],
      };
    });
    showToast(`Conta "${billObj.name}" salva.`);
  };

  const handleDeleteRecurringBill = (billId) => {
    updateActiveProfile((prev) => ({
      ...prev,
      recurringBills: (prev.recurringBills || []).filter((b) => b.id !== billId),
    }));
    showToast("Conta fixa removida.", "info");
  };

  const handleToggleBillPaid = (billId, monthKey, paid) => {
    updateActiveProfile((prev) => ({
      ...prev,
      recurringBills: (prev.recurringBills || []).map((b) => {
        if (b.id !== billId) return b;
        const nextPaid = { ...(b.paidMonths || {}) };
        if (paid) {
          nextPaid[monthKey] = {
            paidAt: new Date().toISOString(),
            amount: b.amount,
            txId: null,
          };
        } else {
          delete nextPaid[monthKey];
        }
        return { ...b, paidMonths: nextPaid };
      }),
    }));
    showToast(paid ? "Conta marcada como paga." : "Baixa manual removida.", "info");
  };

  const handlePayBillAndRecordTx = (bill, monthKey) => {
    const [yStr, mStr] = monthKey.split("-");
    const year = Number.parseInt(yStr, 10);
    const month = Number.parseInt(mStr, 10);
    const maxDay = new Date(year, month, 0).getDate();
    const safeDay = String(Math.min(maxDay, Number(bill.dueDay) || 10)).padStart(
      2,
      "0"
    );
    const date = `${monthKey}-${safeDay}`;
    const dateBR = `${safeDay}/${mStr}/${yStr}`;
    const txId = createManualTxId();
    const amountVal = Math.round(Math.abs(Number(bill.amount) || 0) * 100) / 100;

    const newTx = {
      id: txId,
      dedupKey: txId,
      fitid: "",
      date,
      monthKey,
      dateBR,
      descricao: `PAGAMENTO ${bill.name}`.toUpperCase(),
      valor: -amountVal,
      trnType: "DEBIT",
      source: "manual",
      accountKey: "manual::conta-corrente",
      accountLabel: "Conta Corrente",
      bankName: "Conta Corrente",
      importBatchId: null,
      manualCategory: bill.category || null,
      manualTenantId: null,
    };

    updateActiveProfile((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions].sort((a, b) =>
        (b.date || "").localeCompare(a.date || "")
      ),
      recurringBills: (prev.recurringBills || []).map((b) =>
        b.id === bill.id
          ? {
              ...b,
              paidMonths: {
                ...(b.paidMonths || {}),
                [monthKey]: {
                  paidAt: new Date().toISOString(),
                  amount: amountVal,
                  txId,
                },
              },
            }
          : b
      ),
      settings: {
        ...(prev.settings || DEFAULT_SETTINGS),
        onboardingCompleted: true,
      },
    }));

    showToast(`"${bill.name}" paga e lançada no extrato!`);
  };

  const handleToggleTheme = () => {
    updateAppState((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  };

  const handleAddTenantsFromPicker = (newTenants) => {
    let addedCount = 0;

    updateActiveProfile((prev) => {
      const updated = [...prev.tenants];
      const byCanonical = new Map();

      updated.forEach((t, idx) => {
        const key =
          getCanonicalPersonKey(extractCounterpartyName(t.name)) ||
          getCanonicalPersonKey(t.name);
        if (key && !byCanonical.has(key)) {
          byCanonical.set(key, idx);
        }
      });

      for (const incoming of newTenants) {
        const key =
          getCanonicalPersonKey(extractCounterpartyName(incoming.name)) ||
          getCanonicalPersonKey(incoming.name);
        const existingIdx = key ? byCanonical.get(key) : undefined;

        if (existingIdx !== undefined) {
          const existing = updated[existingIdx];
          updated[existingIdx] = {
            ...existing,
            keywords: Array.from(
              new Set([
                ...(existing.keywords || []),
                incoming.name,
                ...(incoming.keywords || []),
              ])
            ),
          };
        } else {
          if (key) byCanonical.set(key, updated.length);
          updated.push(incoming);
          addedCount += 1;
        }
      }

      return {
        ...prev,
        tenants: updated,
      };
    });

    showToast(
      addedCount > 0
        ? `${addedCount} ${
            addedCount > 1
              ? `${trackingItemPlural.toLowerCase()} adicionados`
              : `${trackingItemLabel.toLowerCase()} adicionado`
          } em ${rentalModuleName}.`
        : `${trackingItemPlural} já estavam cadastrados; palavras-chave atualizadas.`
    );
  };

  const handleMergeDuplicateTenants = () => {
    let mergedCount = 0;
    const idRedirect = new Map();

    updateActiveProfile((prev) => {
      const grouped = new Map();

      for (const t of prev.tenants) {
        const cleaned = extractCounterpartyName(t.name);
        const key =
          getCanonicalPersonKey(cleaned) || getCanonicalPersonKey(t.name) || t.id;
        const list = grouped.get(key) || [];
        list.push({ tenant: t, cleaned });
        grouped.set(key, list);
      }

      const nextTenants = [];
      for (const entries of grouped.values()) {
        if (entries.length === 1) {
          nextTenants.push(entries[0].tenant);
          continue;
        }

        mergedCount += entries.length - 1;
        const [primaryEntry, ...rest] = entries;
        const primary = primaryEntry.tenant;
        const combinedKeywords = new Set([
          primaryEntry.cleaned,
          ...(primary.keywords || []),
        ]);
        let unit = primary.unit || "";
        let expectedAmount = Number(primary.expectedAmount) || 0;

        for (const extra of rest) {
          idRedirect.set(extra.tenant.id, primary.id);
          combinedKeywords.add(extra.cleaned);
          for (const kw of extra.tenant.keywords || []) {
            combinedKeywords.add(kw);
          }
          if (!unit && extra.tenant.unit) unit = extra.tenant.unit;
          if (!expectedAmount && extra.tenant.expectedAmount) {
            expectedAmount = Number(extra.tenant.expectedAmount) || 0;
          }
        }

        nextTenants.push({
          ...primary,
          name: primaryEntry.cleaned || primary.name,
          unit,
          expectedAmount,
          keywords: Array.from(combinedKeywords).filter(Boolean),
        });
      }

      const nextTransactions = prev.transactions.map((tx) =>
        tx.manualTenantId && idRedirect.has(tx.manualTenantId)
          ? { ...tx, manualTenantId: idRedirect.get(tx.manualTenantId) }
          : tx
      );

      return {
        ...prev,
        tenants: nextTenants,
        transactions: nextTransactions,
      };
    });

    setSelectedTenantIds((prev) =>
      Array.from(new Set(prev.map((id) => idRedirect.get(id) || id)))
    );

    if (mergedCount > 0) {
      showToast(
        `${mergedCount} cadastro${mergedCount > 1 ? "s duplicados unificados" : " duplicado unificado"} com sucesso.`
      );
    }
  };

  const handleSaveTenant = (tenantObj) => {
    updateActiveProfile((prev) => {
      const exists = prev.tenants.some((t) => t.id === tenantObj.id);
      return {
        ...prev,
        tenants: exists
          ? prev.tenants.map((t) => (t.id === tenantObj.id ? tenantObj : t))
          : [...prev.tenants, tenantObj],
      };
    });
    showToast(`${trackingItemLabel} salvo com sucesso.`);
  };

  const handleDeleteTenant = (tenantId) => {
    updateActiveProfile((prev) => ({
      ...prev,
      tenants: prev.tenants.filter((t) => t.id !== tenantId),
    }));
    setSelectedTenantIds((prev) => prev.filter((id) => id !== tenantId));
    showToast(`${trackingItemLabel} removido.`, "info");
  };

  const handleUpdateTransaction = (txId, patch) => {
    updateActiveProfile((prev) => ({
      ...prev,
      transactions: prev.transactions.map((tx) =>
        tx.id === txId ? { ...tx, ...patch } : tx
      ),
    }));
  };

  const handleSaveRuleKeyword = (categoryName, keyword) => {
    if (!keyword || keyword.length < 2) return;
    updateActiveProfile((prev) => ({
      ...prev,
      rules: prev.rules.map((rule) =>
        rule.name === categoryName
          ? {
              ...rule,
              keywords: Array.from(new Set([...(rule.keywords || []), keyword])),
            }
          : rule
      ),
    }));
    showToast(`Palavra-chave salva na categoria "${categoryName}".`);
  };

  const handleLoadDemo = () => {
    const demo = createDemoData({ includeRentals: rentalsEnabled });
    updateActiveProfile((prev) => ({
      ...prev,
      tenants: demo.tenants,
      transactions: demo.transactions,
      imports: demo.imports,
      budgets: demo.budgets || {},
      recurringBills: demo.recurringBills || [],
      settings: {
        ...(prev.settings || DEFAULT_SETTINGS),
        onboardingCompleted: true,
      },
    }));
    setSelectedMonthOverride(null);
    setSelectedAccount("ALL");
    setSelectedTenantIds([]);
    setExtratoCategory("ALL");
    showToast(
      rentalsEnabled
        ? `Dados de exemplo com ${rentalModuleName} carregados!`
        : "Dados de exemplo de finanças pessoais carregados!"
    );
  };

  const handleRestoreBackupText = (text) => {
    try {
      const payload = parseBackupPayload(text);
      if (payload.kind === "multi") {
        updateAppState((prev) => ({
          ...payload.state,
          theme: payload.state.theme || prev.theme,
        }));
        showToast("Backup completo de perfis restaurado!");
      } else {
        updateActiveProfile((prev) => ({
          ...payload.profile,
          id: prev.id,
          name: prev.name,
        }));
        showToast(`Backup restaurado no perfil "${state.name}"!`);
      }
      resetTransientFilters();
    } catch {
      showToast("Arquivo JSON inválido para restauração.", "error");
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      handleImportFiles(e.dataTransfer.files);
    }
  };

  const hasTransactions = state.transactions.length > 0;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#090d16] dark:text-slate-100"
    >
      {/* Overlay de Drag & Drop */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-blue-600/20 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-blue-500 bg-white px-10 py-8 text-center shadow-2xl dark:bg-slate-900">
            <Upload className="mx-auto h-10 w-10 text-blue-600 dark:text-blue-400" />
            <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Solte seus arquivos .OFX ou .CSV aqui
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Importação múltipla 100% local e deduplicação automática
            </p>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              toast.type === "error"
                ? "bg-rose-500"
                : toast.type === "info"
                ? "bg-blue-500"
                : "bg-emerald-500"
            }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[1440px] flex-col lg:flex-row">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200 lg:bg-white lg:p-5 dark:lg:border-slate-800/80 dark:lg:bg-slate-900/90">
          <div>
            <div className="flex items-center gap-3 px-2 py-1">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
                <Wallet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  MyControl
                </h1>
                <p
                  className="max-w-[160px] truncate text-[11px] text-slate-400 dark:text-slate-500"
                  title={
                    rentalsEnabled
                      ? `Finanças & ${rentalModuleName}`
                      : "Finanças Pessoais"
                  }
                >
                  {rentalsEnabled
                    ? `Finanças & ${rentalModuleName}`
                    : "Finanças Pessoais"}
                </p>
              </div>
            </div>

            {/* Seletor de Perfil */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-1 flex items-center justify-between px-1">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  <Users className="h-3 w-3" />
                  Perfil ativo
                </span>
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(true)}
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Gerenciar
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={state.id}
                  onChange={(e) => handleSwitchProfile(e.target.value)}
                  aria-label="Selecionar perfil"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(true)}
                  title="Novo perfil ou gerenciar perfis"
                  aria-label="Novo perfil ou gerenciar perfis"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <nav className="mt-5 space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = effectiveActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === "vila" && state.tenants.length > 0 && (
                      <span className="shrink-0 rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {state.tenants.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <div className="flex items-center justify-between gap-1.5 font-semibold">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  {storageStatus.backend === "indexeddb"
                    ? "100% Local · IndexedDB"
                    : "100% Local no Navegador"}
                </span>
                {isOffline && (
                  <span
                    title="Modo Offline ativo via cache PWA"
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                  >
                    <WifiOff className="h-2.5 w-2.5" />
                    Offline
                  </span>
                )}
              </div>
              <p className="mt-1 opacity-80">
                {rentalsEnabled
                  ? `Seus extratos, finanças e ${trackingItemPlural.toLowerCase()} nunca saem deste dispositivo.`
                  : "Seus extratos e finanças nunca saem deste dispositivo."}
              </p>
            </div>

            {canInstall && (
              <button
                type="button"
                onClick={async () => {
                  const accepted = await triggerInstall();
                  if (accepted) {
                    showToast("MyControl instalado no dispositivo.");
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Instalar App Offline
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>{rootState.theme === "dark" ? "Modo Escuro" : "Modo Claro"}</span>
              {rootState.theme === "dark" ? (
                <Moon className="h-4 w-4 text-blue-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
            </button>
          </div>
        </aside>

        {/* Área Principal */}
        <div className="min-w-0 flex-1">
          {/* Header Superior */}
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Marca + Perfil mobile */}
              <div className="flex items-center gap-2 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                  <Wallet className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  MyControl
                </span>
                <select
                  value={state.id}
                  onChange={(e) => handleSwitchProfile(e.target.value)}
                  aria-label="Selecionar perfil"
                  className="max-w-[130px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(true)}
                  title="Gerenciar perfis"
                  aria-label="Gerenciar perfis"
                  className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Seletores globais de Mês e Banco */}
              <div className="flex flex-wrap items-center gap-2">
                {availableMonths.length > 0 && (
                  <select
                    value={effectiveMonth}
                    onChange={(e) => setSelectedMonthOverride(e.target.value)}
                    aria-label="Selecionar mês"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="ALL">Todos os meses ({availableMonths.length})</option>
                    {availableMonths.map((mk) => (
                      <option key={mk} value={mk}>
                        {formatMonthLabel(mk)}
                      </option>
                    ))}
                  </select>
                )}

                {accounts.length > 1 && (
                  <select
                    value={selectedAccount}
                    onChange={(e) => setSelectedAccount(e.target.value)}
                    aria-label="Selecionar banco ou conta"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="ALL">Todos os bancos ({accounts.length})</option>
                    {accounts.map((acc) => (
                      <option key={acc.key} value={acc.key}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Ações à direita */}
              <div className="flex items-center gap-2">
                {rentalsEnabled && hasTransactions && (
                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(true)}
                    className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    {trackingItemPlural} do OFX
                  </button>
                )}

                <button
                  type="button"
                  onClick={openNewManualModal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <PenLine className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Lançamento</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" />
                  Importar OFX / CSV
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".ofx,.OFX,.csv,.CSV"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleImportFiles(e.target.files);
                      e.target.value = "";
                    }
                  }}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={handleToggleTheme}
                  aria-label="Alternar tema claro e escuro"
                  className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {rootState.theme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Navegação mobile */}
            <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = effectiveActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </header>

          {/* Conteúdo principal */}
          <main className="min-w-0 p-4 sm:p-6">
            {!hasTransactions &&
            effectiveActiveTab !== "settings" &&
            effectiveActiveTab !== "planning" ? (
              <div className="mx-auto mt-6 max-w-3xl rounded-3xl border border-dashed border-slate-300 bg-white p-6 shadow-xs dark:border-slate-700 dark:bg-slate-900 sm:p-10">
                <div className="text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
                    <Wallet className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
                    Bem-vindo ao MyControl
                  </h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500 dark:text-slate-400">
                    Arraste arquivos <code className="font-mono">.ofx</code> ou{" "}
                    <code className="font-mono">.csv</code> aqui, ou comece
                    registrando lançamentos manualmente. Tudo fica 100% offline
                    no seu navegador.
                  </p>
                </div>

                {/* Seletor de Perfil */}
                <div className="mt-7">
                  <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Escolha seu modo de uso
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleRentalsModule(false, { silent: true })
                      }
                      aria-pressed={!rentalsEnabled}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                        !rentalsEnabled
                          ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/40"
                          : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                              !rentalsEnabled
                                ? "bg-blue-600 text-white"
                                : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            <Wallet className="h-4 w-4" />
                          </div>
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Finanças Pessoais
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                          {!rentalsEnabled && <Check className="h-3 w-3" />}
                          Padrão
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        Interface limpa para controlar receitas, despesas por
                        categoria, dívidas, taxa de economia e evolução mensal.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleToggleRentalsModule(true, { silent: true })
                      }
                      aria-pressed={rentalsEnabled}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                        rentalsEnabled
                          ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/40"
                          : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                              rentalsEnabled
                                ? "bg-blue-600 text-white"
                                : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            <Building2 className="h-4 w-4" />
                          </div>
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Finanças + Gestão Personalizada
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {rentalsEnabled && <Check className="h-3 w-3" />}
                          Opcional
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        Adiciona uma aba personalizável para controlar imóveis/aluguéis, loja, clientes ou mensalidades com matriz anual.
                      </p>
                    </button>
                  </div>

                  {rentalsEnabled && (
                    <div className="mt-3 rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20">
                      <ManagementCustomizer
                        settings={settings}
                        onUpdateSettings={handleUpdateSettings}
                        compact
                      />
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <Upload className="h-4 w-4" />
                    Importar OFX / CSV
                  </button>

                  <button
                    type="button"
                    onClick={openNewManualModal}
                    className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60"
                  >
                    <PenLine className="h-4 w-4" />
                    Lançamento Manual
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Database className="h-4 w-4" />
                    Carregar Dados de Exemplo
                  </button>

                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    Restaurar Backup JSON
                  </button>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => handleRestoreBackupText(ev.target.result);
                      reader.readAsText(file);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </div>

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setIsImportHelpOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Como baixar arquivo OFX ou CSV no meu banco?
                  </button>
                </div>
              </div>
            ) : (
              <>
                {effectiveActiveTab === "overview" && (
                  <OverviewTab
                    classifiedPeriodTxs={periodScopedTxs}
                    allClassifiedTxs={accountScopedTxs}
                    tenants={state.tenants}
                    rules={state.rules}
                    budgets={state.budgets}
                    recurringBills={state.recurringBills}
                    planningMonthKey={planningMonthKey}
                    planningMonthTxs={planningMonthTxs}
                    selectedMonth={effectiveMonth}
                    rentalsEnabled={rentalsEnabled}
                    rentalModuleName={rentalModuleName}
                    trackingCategoryName={trackingCategoryName}
                    trackingItemLabel={trackingItemLabel}
                    trackingItemPlural={trackingItemPlural}
                    onSelectMonth={(mk) => setSelectedMonthOverride(mk)}
                    onOpenExtratoWithCategory={(category) => {
                      setExtratoCategory(category);
                      setActiveTab("extrato");
                    }}
                    onGoToPlanning={() => setActiveTab("planning")}
                    onGoToVila={() => setActiveTab("vila")}
                    onOpenTenantPicker={() => setIsPickerOpen(true)}
                  />
                )}

                {effectiveActiveTab === "planning" && (
                  <PlanningTab
                    classifiedMonthTxs={planningMonthTxs}
                    effectiveMonthKey={planningMonthKey}
                    isAllMonthsSelected={effectiveMonth === "ALL"}
                    rules={state.rules}
                    budgets={state.budgets}
                    recurringBills={state.recurringBills}
                    onSetBudget={handleSetBudget}
                    onSaveBill={handleSaveRecurringBill}
                    onDeleteBill={handleDeleteRecurringBill}
                    onToggleBillPaid={handleToggleBillPaid}
                    onPayBillAndRecordTx={handlePayBillAndRecordTx}
                    onOpenExtratoWithCategory={(category) => {
                      setExtratoCategory(category);
                      setActiveTab("extrato");
                    }}
                  />
                )}

                {effectiveActiveTab === "vila" && rentalsEnabled && (
                  <VilaTab
                    moduleName={rentalModuleName}
                    itemLabel={trackingItemLabel}
                    itemPlural={trackingItemPlural}
                    unitLabel={trackingUnitLabel}
                    categoryName={trackingCategoryName}
                    settings={settings}
                    onUpdateSettings={handleUpdateSettings}
                    tenants={state.tenants}
                    classifiedPeriodTxs={periodScopedTxs}
                    allClassifiedTxs={accountScopedTxs}
                    selectedMonth={effectiveMonth}
                    selectedTenantIds={selectedTenantIds}
                    onChangeSelectedTenantIds={setSelectedTenantIds}
                    onSaveTenant={handleSaveTenant}
                    onDeleteTenant={handleDeleteTenant}
                    onOpenTenantPicker={() => setIsPickerOpen(true)}
                    onMergeDuplicateTenants={handleMergeDuplicateTenants}
                    onFilterSelectedInExtrato={() => {
                      setExtratoCategory("ALL");
                      setActiveTab("extrato");
                    }}
                  />
                )}

                {effectiveActiveTab === "extrato" && (
                  <TransactionsTab
                    transactions={periodScopedTxs}
                    tenants={state.tenants}
                    rules={state.rules}
                    rentalsEnabled={rentalsEnabled}
                    rentalModuleName={rentalModuleName}
                    trackingCategoryName={trackingCategoryName}
                    trackingItemLabel={trackingItemLabel}
                    trackingItemPlural={trackingItemPlural}
                    selectedTenantIds={selectedTenantIds}
                    onChangeSelectedTenantIds={setSelectedTenantIds}
                    selectedCategory={extratoCategory}
                    onChangeSelectedCategory={setExtratoCategory}
                    onUpdateTransaction={handleUpdateTransaction}
                    onSaveRuleKeyword={handleSaveRuleKeyword}
                    onOpenNewManual={openNewManualModal}
                    onEditManualTransaction={openEditManualModal}
                    onDeleteManualTransaction={handleDeleteManualTransaction}
                  />
                )}

                {effectiveActiveTab === "settings" && (
                  <SettingsTab
                    rules={state.rules}
                    imports={state.imports}
                    settings={settings}
                    profileName={state.name}
                    profilesCount={profiles.length}
                    storageStatus={storageStatus}
                    onOpenProfileManager={() => setIsProfileModalOpen(true)}
                    onOpenImportHelp={() => setIsImportHelpOpen(true)}
                    onToggleRentalsModule={(enabled) =>
                      handleToggleRentalsModule(enabled)
                    }
                    onUpdateSettings={handleUpdateSettings}
                    onAddRule={(rule) => {
                      updateActiveProfile((prev) => ({
                        ...prev,
                        rules: [rule, ...prev.rules],
                      }));
                      showToast(`Categoria "${rule.name}" criada.`);
                    }}
                    onUpdateRule={(ruleId, patch) => {
                      updateActiveProfile((prev) => ({
                        ...prev,
                        rules: prev.rules.map((r) =>
                          r.id === ruleId ? { ...r, ...patch } : r
                        ),
                      }));
                    }}
                    onDeleteRule={(ruleId) => {
                      updateActiveProfile((prev) => ({
                        ...prev,
                        rules: prev.rules.filter((r) => r.id !== ruleId),
                      }));
                      showToast("Regra removida.", "info");
                    }}
                    onResetDefaultRules={() => {
                      updateActiveProfile((prev) => ({
                        ...prev,
                        rules: DEFAULT_RULES,
                      }));
                      showToast("Regras padrão restauradas.");
                    }}
                    onDeleteImportBatch={(batchId) => {
                      updateActiveProfile((prev) => ({
                        ...prev,
                        transactions: prev.transactions.filter(
                          (tx) => tx.importBatchId !== batchId
                        ),
                        imports: prev.imports.filter((imp) => imp.id !== batchId),
                      }));
                      showToast("Lote importado removido.", "info");
                    }}
                    onExportBackup={() => {
                      exportBackupJSON(rootState);
                      showToast("Backup JSON exportado!");
                    }}
                    onImportBackup={handleRestoreBackupText}
                    onLoadDemoData={handleLoadDemo}
                    onClearAllData={() => {
                      updateActiveProfile((prev) => {
                        const empty = createEmptyProfile(prev.name, {
                          id: prev.id,
                          rentalsEnabled: Boolean(prev.settings?.modules?.rentals),
                          trackingConfig: prev.settings,
                        });
                        return {
                          ...empty,
                          settings: {
                            ...empty.settings,
                            onboardingCompleted: false,
                          },
                        };
                      });
                      resetTransientFilters();
                      showToast(`Dados do perfil "${state.name}" apagados.`, "info");
                    }}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {isProfileModalOpen && (
        <ProfileManagerModal
          profiles={profiles}
          activeProfileId={state.id}
          onClose={() => setIsProfileModalOpen(false)}
          onCreateProfile={handleCreateProfile}
          onSwitchProfile={handleSwitchProfile}
          onRenameProfile={handleRenameProfile}
          onDeleteProfile={handleDeleteProfile}
        />
      )}

      {rentalsEnabled && (
        <TenantPickerModal
          isOpen={isPickerOpen}
          onClose={() => setIsPickerOpen(false)}
          candidates={candidatePayers}
          onConfirmAdd={handleAddTenantsFromPicker}
          moduleName={rentalModuleName}
          itemLabel={trackingItemLabel}
          itemPlural={trackingItemPlural}
        />
      )}

      {manualModal.open && (
        <ManualTransactionModal
          key={manualModal.tx?.id || "new-manual"}
          initialTx={manualModal.tx}
          defaultDate={manualModal.defaultDate}
          rules={state.rules}
          tenants={state.tenants}
          rentalsEnabled={rentalsEnabled}
          trackingCategoryName={trackingCategoryName}
          trackingItemLabel={trackingItemLabel}
          existingAccounts={accounts}
          onClose={() =>
            setManualModal({ open: false, tx: null, defaultDate: "" })
          }
          onSave={handleSaveManualTransaction}
        />
      )}

      {csvQueue.length > 0 && (
        <CsvImportModal
          key={`${csvQueue[0].fileName}-${csvQueue.length}`}
          inspected={csvQueue[0]}
          onClose={() => setCsvQueue((prev) => prev.slice(1))}
          onConfirmImport={handleConfirmCsvImport}
          onOpenHelp={() => setIsImportHelpOpen(true)}
        />
      )}

      <ImportHelpModal
        isOpen={isImportHelpOpen}
        onClose={() => setIsImportHelpOpen(false)}
        onOpenManual={openNewManualModal}
      />
    </div>
  );
}
