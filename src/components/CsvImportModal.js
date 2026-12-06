"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, FileSpreadsheet, HelpCircle, X } from "lucide-react";
import { formatCurrency } from "@/lib/categorizer";
import { buildTransactionsFromCSV } from "@/lib/csvParser";

export default function CsvImportModal({
  inspected,
  onClose,
  onConfirmImport,
  onOpenHelp,
}) {
  const [accountLabel, setAccountLabel] = useState(
    inspected.defaultAccountLabel || "Extrato CSV"
  );
  const [dateIdx, setDateIdx] = useState(inspected.mapping.dateIdx);
  const [descIdx, setDescIdx] = useState(inspected.mapping.descIdx);
  const [amountMode, setAmountMode] = useState(
    inspected.mapping.amountIdx < 0 &&
      (inspected.mapping.creditIdx >= 0 || inspected.mapping.debitIdx >= 0)
      ? "split"
      : "single"
  );
  const [amountIdx, setAmountIdx] = useState(inspected.mapping.amountIdx);
  const [creditIdx, setCreditIdx] = useState(inspected.mapping.creditIdx);
  const [debitIdx, setDebitIdx] = useState(inspected.mapping.debitIdx);
  const [typeIdx, setTypeIdx] = useState(inspected.mapping.typeIdx);
  const [invertSign, setInvertSign] = useState(
    Boolean(inspected.suggestInvertSign)
  );

  const preview = useMemo(() => {
    const mapping = {
      ...inspected.mapping,
      dateIdx,
      descIdx,
      amountIdx: amountMode === "single" ? amountIdx : -1,
      creditIdx: amountMode === "split" ? creditIdx : -1,
      debitIdx: amountMode === "split" ? debitIdx : -1,
      typeIdx: amountMode === "single" ? typeIdx : -1,
    };

    return buildTransactionsFromCSV(inspected, {
      mapping,
      invertSign,
      accountLabel,
      fileName: inspected.fileName,
    });
  }, [
    inspected,
    dateIdx,
    descIdx,
    amountMode,
    amountIdx,
    creditIdx,
    debitIdx,
    typeIdx,
    invertSign,
    accountLabel,
  ]);

  const handleConfirm = () => {
    if (preview.transactions.length === 0) return;
    onConfirmImport(preview);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Importar Extrato / Fatura CSV
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Arquivo: <span className="font-mono">{inspected.fileName}</span> · Separador{" "}
                <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">
                  {inspected.delimiter}
                </code>{" "}
                · {inspected.dataRows.length} linha(s)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
              >
                <HelpCircle className="h-4 w-4" />
                Ajuda
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Configurações & Mapeamento */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Nome da Conta / Cartão
              </label>
              <input
                type="text"
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder="Ex: Nubank Fatura (CSV)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40">
                <input
                  type="checkbox"
                  checked={invertSign}
                  onChange={(e) => setInvertSign(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <span>
                  <strong className="block text-slate-800 dark:text-slate-100">
                    Inverter sinais (faturas de cartão)
                  </strong>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {inspected.suggestInvertSign
                      ? "Detectamos formato de fatura: compras positivas serão convertidas em saídas."
                      : "Marque se compras/despesas estiverem com sinal positivo no arquivo."}
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Mapeamento de Colunas
              </span>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAmountMode("single")}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    amountMode === "single"
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  Coluna Valor única
                </button>
                <button
                  type="button"
                  onClick={() => setAmountMode("split")}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    amountMode === "split"
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  Crédito e Débito separados
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Coluna de Data *
                </label>
                <select
                  value={dateIdx}
                  onChange={(e) => setDateIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value={-1}>Selecionar...</option>
                  {inspected.headers.map((h, i) => (
                    <option key={`${h}-${i}`} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Coluna de Descrição *
                </label>
                <select
                  value={descIdx}
                  onChange={(e) => setDescIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value={-1}>Selecionar...</option>
                  {inspected.headers.map((h, i) => (
                    <option key={`${h}-${i}`} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              {amountMode === "single" ? (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Coluna de Valor *
                    </label>
                    <select
                      value={amountIdx}
                      onChange={(e) => setAmountIdx(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value={-1}>Selecionar...</option>
                      {inspected.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Tipo D/C (opcional)
                    </label>
                    <select
                      value={typeIdx}
                      onChange={(e) => setTypeIdx(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value={-1}>Usar sinal do valor</option>
                      {inspected.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Coluna Crédito (Entrada)
                    </label>
                    <select
                      value={creditIdx}
                      onChange={(e) => setCreditIdx(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value={-1}>Nenhuma</option>
                      {inspected.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Coluna Débito (Saída)
                    </label>
                    <select
                      value={debitIdx}
                      onChange={(e) => setDebitIdx(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value={-1}>Nenhuma</option>
                      {inspected.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Prévia */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Prévia dos primeiros lançamentos
              </span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {preview.transactions.length} válido(s)
                </span>
                {preview.skippedCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {preview.skippedCount} linha(s) ignorada(s)
                  </span>
                )}
              </div>
            </div>

            {preview.transactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
                Nenhuma transação válida encontrada com este mapeamento. Ajuste as colunas acima.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Data</th>
                      <th className="px-3 py-2 font-semibold">Descrição</th>
                      <th className="px-3 py-2 text-right font-semibold">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {preview.transactions.slice(0, 5).map((tx) => (
                      <tr key={tx.id}>
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-500 dark:text-slate-400">
                          {tx.dateBR}
                        </td>
                        <td className="max-w-sm truncate px-3 py-2 text-slate-800 dark:text-slate-200">
                          {tx.descricao}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2 text-right font-mono font-semibold ${
                            tx.valor > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {formatCurrency(tx.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={preview.transactions.length === 0}
            onClick={handleConfirm}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Importar {preview.transactions.length} lançamento
            {preview.transactions.length === 1 ? "" : "s"}
          </button>
        </div>
      </div>
    </div>
  );
}
