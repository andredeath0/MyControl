"use client";

import { useRef, useState } from "react";
import {
  Building2,
  Database,
  Download,
  FileCode2,
  HardDrive,
  HelpCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { DEFAULT_TRACKING_CONFIG } from "@/lib/defaults";
import ManagementCustomizer from "./ManagementCustomizer";
import { COLOR_PALETTE } from "./uiHelpers";

function formatStorageBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1).replace(".", ",")} KB`;
  return `${(num / (1024 * 1024)).toFixed(2).replace(".", ",")} MB`;
}

export default function SettingsTab({
  rules,
  imports,
  settings,
  profileName = "Perfil Principal",
  profilesCount = 1,
  storageStatus = null,
  onOpenProfileManager,
  onOpenImportHelp,
  onToggleRentalsModule,
  onUpdateSettings,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onResetDefaultRules,
  onDeleteImportBatch,
  onExportBackup,
  onImportBackup,
  onLoadDemoData,
  onClearAllData,
}) {
  const rentalsEnabled = Boolean(settings?.modules?.rentals);
  const rentalModuleName =
    (settings?.rentalModuleName || "").trim() ||
    DEFAULT_TRACKING_CONFIG.rentalModuleName;
  const trackingItemPlural =
    (settings?.trackingItemPlural || "").trim() ||
    DEFAULT_TRACKING_CONFIG.trackingItemPlural;
  const [newRuleName, setNewRuleName] = useState("");
  const [newRuleType, setNewRuleType] = useState("expense");
  const [newRuleColor, setNewRuleColor] = useState("blue");
  const [newRuleIsDebt, setNewRuleIsDebt] = useState(false);
  const [newRuleKeywords, setNewRuleKeywords] = useState("");
  const [keywordInputs, setKeywordInputs] = useState({});
  const [confirmClear, setConfirmClear] = useState(false);

  const backupInputRef = useRef(null);

  const handleCreateRule = (e) => {
    e.preventDefault();
    const name = newRuleName.trim();
    if (!name) return;

    const keywords = newRuleKeywords
      .split(",")
      .map((k) => k.trim().toUpperCase())
      .filter((k) => k.length >= 2);

    onAddRule({
      id: `rule-${Date.now()}`,
      name,
      color: newRuleColor,
      type: newRuleType,
      isDebt: newRuleIsDebt,
      keywords,
    });

    setNewRuleName("");
    setNewRuleKeywords("");
    setNewRuleIsDebt(false);
  };

  const handleAddKeywordToRule = (ruleId) => {
    const val = (keywordInputs[ruleId] || "").trim().toUpperCase();
    if (val.length < 2) return;
    const rule = rules.find((r) => r.id === ruleId);
    if (!rule) return;

    const updatedKeywords = Array.from(new Set([...(rule.keywords || []), val]));
    onUpdateRule(ruleId, { keywords: updatedKeywords });
    setKeywordInputs((prev) => ({ ...prev, [ruleId]: "" }));
  };

  const handleRemoveKeyword = (ruleId, kw) => {
    const rule = rules.find((r) => r.id === ruleId);
    if (!rule) return;
    onUpdateRule(ruleId, {
      keywords: (rule.keywords || []).filter((item) => item !== kw),
    });
  };

  const handleBackupFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onImportBackup(ev.target.result);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      {/* Perfil & Módulos do MyControl */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Perfil & Módulos do MyControl
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Use o modo limpo de Finanças Pessoais ou habilite o módulo personalizável para gerenciar imóveis/aluguéis, loja, clientes ou mensalidades.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              rentalsEnabled
                ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
            }`}
          >
            {rentalsEnabled ? (
              <Building2 className="h-3.5 w-3.5" />
            ) : (
              <Wallet className="h-3.5 w-3.5" />
            )}
            {rentalsEnabled
              ? `Finanças + ${rentalModuleName}`
              : "Finanças Pessoais"}
          </span>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 shadow-2xs dark:bg-slate-900 dark:text-blue-400">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Módulo de Gestão Personalizada (Vila, Loja, Clientes...)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ativa a aba dedicada de controle de recebimentos, filtro no extrato e matriz anual com nomes editáveis.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={rentalsEnabled}
              aria-label="Ativar ou desativar módulo de gestão personalizada"
              onClick={() => onToggleRentalsModule?.(!rentalsEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                rentalsEnabled
                  ? "bg-blue-600"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  rentalsEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {rentalsEnabled && (
            <div className="mt-4 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <ManagementCustomizer
                settings={settings}
                onUpdateSettings={onUpdateSettings}
              />
            </div>
          )}

          <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
            Desativar este módulo apenas oculta a aba e os cartões dessa gestão; seus cadastros ({trackingItemPlural.toLowerCase()}) e lançamentos salvos permanecem preservados.
          </p>
        </div>
      </div>

      {/* Backup & Privacidade */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Armazenamento 100% Local & Backup — {profileName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {rentalsEnabled
                  ? `Seus extratos, regras e ${trackingItemPlural.toLowerCase()} deste perfil ficam salvos apenas neste navegador (${profilesCount} perfil${profilesCount > 1 ? "is" : ""} isolado${profilesCount > 1 ? "s" : ""}).`
                  : `Seus extratos, regras e configurações deste perfil ficam salvos apenas neste navegador (${profilesCount} perfil${profilesCount > 1 ? "is" : ""} isolado${profilesCount > 1 ? "s" : ""}).`}
              </p>
            </div>
          </div>

          {onOpenProfileManager && (
            <button
              type="button"
              onClick={onOpenProfileManager}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Users className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Gerenciar Perfis ({profilesCount})
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <HardDrive className="h-3.5 w-3.5" />
            {storageStatus?.backend === "indexeddb"
              ? "IndexedDB ativo (sem limite de 5 MB)"
              : "Armazenamento local ativo"}
          </span>
          {formatStorageBytes(storageStatus?.usageBytes) && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Uso estimado neste domínio: {formatStorageBytes(storageStatus.usageBytes)}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            Exportar Backup JSON
          </button>

          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Restaurar Backup JSON
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleBackupFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={onLoadDemoData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Database className="h-4 w-4" />
            Carregar Dados de Exemplo
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
              Limpar Dados deste Perfil
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 dark:border-rose-800 dark:bg-rose-950/60">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Apagar tudo mesmo?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Motor de Categorias Editável */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Tag className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Regras de Categorização Automática
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edite palavras-chave sem mexer no código. A categorização ignora acentos e maiúsculas/minúsculas.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDefaultRules}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar padrão
          </button>
        </div>

        {/* Nova regra */}
        <form
          onSubmit={handleCreateRule}
          className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40 md:grid-cols-12"
        >
          <input
            type="text"
            required
            value={newRuleName}
            onChange={(e) => setNewRuleName(e.target.value)}
            placeholder="Nome da nova categoria..."
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 md:col-span-3"
          />
          <input
            type="text"
            value={newRuleKeywords}
            onChange={(e) => setNewRuleKeywords(e.target.value)}
            placeholder="Palavras-chave (ex: PETSHOP, RACAO)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 md:col-span-4"
          />
          <select
            value={newRuleType}
            onChange={(e) => setNewRuleType(e.target.value)}
            aria-label="Tipo da categoria"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 md:col-span-2"
          >
            <option value="expense">Saídas</option>
            <option value="income">Entradas</option>
            <option value="both">Ambos</option>
          </select>
          <select
            value={newRuleColor}
            onChange={(e) => setNewRuleColor(e.target.value)}
            aria-label="Cor da categoria"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 md:col-span-1"
          >
            {Object.entries(COLOR_PALETTE).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between gap-2 md:col-span-2">
            <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={newRuleIsDebt}
                onChange={(e) => setNewRuleIsDebt(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              Dívida
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Criar
            </button>
          </div>
        </form>

        <div className="space-y-3">
          {rules.map((rule) => {
            const palette = COLOR_PALETTE[rule.color] || COLOR_PALETTE.slate;
            return (
              <div
                key={rule.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`h-3 w-3 rounded-full ${palette.dot}`} />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {rule.name}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {rule.type === "income"
                        ? "Entradas"
                        : rule.type === "expense"
                        ? "Saídas"
                        : "Ambos"}
                    </span>
                    {(rule.isFallback || rule.id === "rule-pix") && (
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
                        Fallback (após regras)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(rule.isDebt)}
                        onChange={(e) =>
                          onUpdateRule(rule.id, { isDebt: e.target.checked })
                        }
                        className="rounded border-slate-300 text-rose-600"
                      />
                      Contar como dívida
                    </label>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      title="Excluir regra"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {(rule.keywords || []).map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(rule.id, kw)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}

                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={keywordInputs[rule.id] || ""}
                      onChange={(e) =>
                        setKeywordInputs((prev) => ({
                          ...prev,
                          [rule.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddKeywordToRule(rule.id);
                        }
                      }}
                      placeholder="+ palavra-chave"
                      className="w-32 rounded-lg border border-dashed border-slate-300 bg-transparent px-2 py-0.5 text-[11px] text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:text-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddKeywordToRule(rule.id)}
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Histórico de Arquivos Importados */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Arquivos Importados — OFX / CSV ({imports.length})
          </h2>
          {onOpenImportHelp && (
            <button
              type="button"
              onClick={onOpenImportHelp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <HelpCircle className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Como baixar OFX / CSV?
            </button>
          )}
        </div>

        {imports.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nenhum arquivo importado até o momento.
          </p>
        ) : (
          <div className="space-y-2">
            {imports.map((imp) => {
              const fmt =
                imp.format ||
                (imp.fileName?.toLowerCase().endsWith(".csv") ? "CSV" : "OFX");
              return (
                <div
                  key={imp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {imp.fileName}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          fmt === "CSV"
                            ? "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {fmt}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {imp.accountLabel} · {imp.addedCount} novas
                      {imp.duplicateCount > 0
                        ? ` · ${imp.duplicateCount} duplicadas ignoradas`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteImportBatch(imp.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover lote
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
