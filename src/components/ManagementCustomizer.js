"use client";

import {
  DEFAULT_TRACKING_CONFIG,
  MANAGEMENT_PRESETS,
} from "@/lib/defaults";

const FIELDS = [
  {
    key: "rentalModuleName",
    label: "Nome da gestão / aba",
    placeholder: "Ex: Gestão da Vila, Minha Loja...",
  },
  {
    key: "trackingItemLabel",
    label: "Pagador (singular)",
    placeholder: "Ex: Inquilino, Cliente, Aluno",
  },
  {
    key: "trackingItemPlural",
    label: "Pagadores (plural)",
    placeholder: "Ex: Inquilinos, Clientes, Alunos",
  },
  {
    key: "trackingUnitLabel",
    label: "Campo de referência",
    placeholder: "Ex: Casa / Unidade, Pedido, Plano",
  },
  {
    key: "trackingCategoryName",
    label: "Categoria no extrato",
    placeholder: "Ex: Aluguéis, Vendas, Mensalidades",
  },
];

/**
 * Painel reutilizável para escolher presets ou editar livremente os rótulos do módulo de gestão.
 */
export default function ManagementCustomizer({
  settings,
  onUpdateSettings,
  compact = false,
}) {
  const getNormalized = (key) =>
    (settings?.[key] || "").trim() || DEFAULT_TRACKING_CONFIG[key];

  const isPresetActive = (preset) =>
    FIELDS.every((f) => getNormalized(f.key) === preset[f.key]);

  const applyPreset = (preset) => {
    onUpdateSettings?.({
      rentalModuleName: preset.rentalModuleName,
      trackingItemLabel: preset.trackingItemLabel,
      trackingItemPlural: preset.trackingItemPlural,
      trackingUnitLabel: preset.trackingUnitLabel,
      trackingCategoryName: preset.trackingCategoryName,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Modelos prontos:
        </span>
        {MANAGEMENT_PRESETS.map((preset) => {
          const active = isPresetActive(preset);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-blue-700"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {compact ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label
            htmlFor="compact-rental-name"
            className="text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            Nome da gestão (editável):
          </label>
          <input
            id="compact-rental-name"
            type="text"
            maxLength={40}
            value={
              settings?.rentalModuleName ??
              DEFAULT_TRACKING_CONFIG.rentalModuleName
            }
            onChange={(e) =>
              onUpdateSettings?.({ rentalModuleName: e.target.value })
            }
            onBlur={(e) => {
              if (!e.target.value.trim()) {
                onUpdateSettings?.({
                  rentalModuleName: DEFAULT_TRACKING_CONFIG.rentalModuleName,
                });
              }
            }}
            placeholder={DEFAULT_TRACKING_CONFIG.rentalModuleName}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIELDS.map((field) => (
            <div key={field.key}>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {field.label}
              </label>
              <input
                type="text"
                maxLength={40}
                value={settings?.[field.key] ?? DEFAULT_TRACKING_CONFIG[field.key]}
                onChange={(e) =>
                  onUpdateSettings?.({ [field.key]: e.target.value })
                }
                onBlur={(e) => {
                  if (!e.target.value.trim()) {
                    onUpdateSettings?.({
                      [field.key]: DEFAULT_TRACKING_CONFIG[field.key],
                    });
                  }
                }}
                placeholder={field.placeholder}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
