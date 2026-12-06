"use client";

import { useState } from "react";
import {
  Building2,
  Check,
  Pencil,
  Plus,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { MANAGEMENT_PRESETS } from "@/lib/defaults";

export default function ProfileManagerModal({
  profiles = [],
  activeProfileId,
  onClose,
  onCreateProfile,
  onSwitchProfile,
  onRenameProfile,
  onDeleteProfile,
}) {
  const [newName, setNewName] = useState("");
  const [newRentalsEnabled, setNewRentalsEnabled] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState(
    MANAGEMENT_PRESETS[0]?.id || "vila"
  );
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleCreate = (e) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;

    const preset = MANAGEMENT_PRESETS.find((p) => p.id === selectedPresetId);
    const trackingConfig =
      newRentalsEnabled && preset
        ? {
            rentalModuleName: preset.rentalModuleName,
            trackingItemLabel: preset.trackingItemLabel,
            trackingItemPlural: preset.trackingItemPlural,
            trackingUnitLabel: preset.trackingUnitLabel,
            trackingCategoryName: preset.trackingCategoryName,
          }
        : null;

    onCreateProfile(clean, {
      rentalsEnabled: newRentalsEnabled,
      trackingConfig,
    });
    setNewName("");
    onClose();
  };

  const commitRename = (profileId) => {
    const clean = editingName.trim();
    if (clean) {
      onRenameProfile(profileId, clean);
    }
    setEditingId(null);
    setEditingName("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Perfis Separados (Espaços de Controle)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cada perfil mantém seus próprios extratos OFX/CSV, cadastros, metas e contas sem misturar dados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Criar Novo Perfil */}
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/20"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              Criar novo perfil isolado
            </h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Nome do Perfil *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Minhas Finanças, Conta da Mãe, Casal..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setNewRentalsEnabled(false)}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                  !newRentalsEnabled
                    ? "border-blue-600 bg-white font-semibold text-blue-700 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-slate-900 dark:text-blue-300"
                    : "border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300"
                }`}
              >
                <Wallet className="h-4 w-4 shrink-0" />
                <span>Finanças Pessoais</span>
              </button>

              <button
                type="button"
                onClick={() => setNewRentalsEnabled(true)}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                  newRentalsEnabled
                    ? "border-blue-600 bg-white font-semibold text-blue-700 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-slate-900 dark:text-blue-300"
                    : "border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0" />
                <span>Finanças + Gestão Recorrente</span>
              </button>
            </div>

            {newRentalsEnabled && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Modelo inicial:
                </span>
                {MANAGEMENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      selectedPresetId === preset.id
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Criar e Abrir Perfil
              </button>
            </div>
          </form>

          {/* Perfis Existentes */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Perfis existentes ({profiles.length})
            </h3>
            <div className="space-y-2">
              {profiles.map((profile) => {
                const isActive = profile.id === activeProfileId;
                const isEditing = editingId === profile.id;
                const txCount = profile.transactions?.length || 0;
                const hasRentals = Boolean(profile.settings?.modules?.rentals);

                return (
                  <div
                    key={profile.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      isActive
                        ? "border-blue-500 bg-blue-50/40 dark:border-blue-600 dark:bg-blue-950/20"
                        : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={40}
                            autoFocus
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitRename(profile.id);
                              } else if (e.key === "Escape") {
                                setEditingId(null);
                              }
                            }}
                            className="w-full max-w-xs rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 outline-none dark:bg-slate-950 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(profile.id)}
                            className="rounded-lg bg-blue-600 p-1 text-white hover:bg-blue-700"
                            title="Salvar nome"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Cancelar"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {profile.name}
                          </span>
                          {isActive && (
                            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                              Ativo
                            </span>
                          )}
                          {hasRentals && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {profile.settings?.rentalModuleName || "Gestão"}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {txCount} lançamento{txCount === 1 ? "" : "s"}
                        {hasRentals && (profile.tenants?.length || 0) > 0
                          ? ` · ${profile.tenants.length} cadastrado(s)`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onSwitchProfile(profile.id);
                            onClose();
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Usar este
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(profile.id);
                          setEditingName(profile.name);
                          setConfirmDeleteId(null);
                        }}
                        title="Renomear perfil"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {profiles.length > 1 &&
                        (confirmDeleteId === profile.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProfile(profile.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(profile.id)}
                            title="Excluir perfil"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
