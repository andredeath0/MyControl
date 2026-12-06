"use client";

import { Building2, HelpCircle, PenLine, X } from "lucide-react";

const BANK_GUIDES = [
  {
    bank: "Nubank",
    badge: "CSV",
    steps:
      "No app: Conta → Pedir extrato (envia CSV por e-mail). Para cartão: Fatura fechada → Exportar CSV (no importador do MyControl, deixe marcada a opção Inverter sinais).",
  },
  {
    bank: "Banco Inter",
    badge: "CSV / OFX",
    steps:
      "No Super App ou Internet Banking: Conta → Extrato → Exportar → escolha CSV ou OFX para o período desejado.",
  },
  {
    bank: "Banco do Brasil",
    badge: "OFX / CSV",
    steps:
      "No Internet Banking (PC): Conta Corrente → Extratos → selecione o período → ícone de disquete/salvar → escolha OFX (Money 2000+) ou CSV.",
  },
  {
    bank: "Itaú",
    badge: "OFX / CSV",
    steps:
      "No Itaú na Web (PC): Conta Corrente → Extrato → Salvar em outros formatos → OFX ou CSV/Excel.",
  },
  {
    bank: "Bradesco & Santander",
    badge: "OFX / CSV",
    steps:
      "No Internet Banking (PC): Extrato → Exportar arquivo → escolha OFX (Money) ou CSV.",
  },
  {
    bank: "Caixa Econômica",
    badge: "OFX",
    steps:
      "No Internet Banking Caixa: Minha Conta → Extrato por período → Gerar arquivo para Gerenciador Financeiro (OFX).",
  },
];

export default function ImportHelpModal({ isOpen, onClose, onOpenManual }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Como exportar OFX ou CSV do seu banco
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Seus arquivos nunca saem do navegador — tudo é lido localmente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar guia"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-6">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            <strong>Não quer baixar arquivos?</strong> Você pode usar o{" "}
            <strong>Lançamento Manual</strong> a qualquer momento para registrar
            receitas, gastos no cartão ou dinheiro vivo diretamente no MyControl.
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BANK_GUIDES.map((item) => (
              <div
                key={item.bank}
                className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                    <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    {item.bank}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {item.badge}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {item.steps}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/60">
          {onOpenManual ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenManual();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <PenLine className="h-3.5 w-3.5" />
              Ir para Lançamento Manual
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
