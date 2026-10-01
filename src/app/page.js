"use client";

import { useState } from "react";

export default function Home() {
  const [arquivo, setArquivo] = useState(null);
  const [transacoes, setTransacoes] = useState([]);
  const [resumo, setResumo] = useState({ saldo: 0, entradas: 0, saidas: 0, alugueis: 0 });
  const [gastosPorCategoria, setGastosPorCategoria] = useState([]);

  const formatarMoeda = (valor) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
  };

  const descobrirCategoria = (descricao, valor) => {
    const texto = descricao.toUpperCase();
    
    // 1. ALUGUÉIS DA VILA (Lista EXATA de inquilinos fornecida por ti)
    if (
      texto.includes("MARIA EDUARDA") || 
      texto.includes("MILENA") || 
      texto.includes("MARIA ESTELINA") || 
      texto.includes("LUCAS") || 
      texto.includes("JESSIKA") || 
      texto.includes("SARA")
    ) {
      return "Aluguéis da Vila";
    }

    // 2. SALÁRIO
    if (texto.includes("RONDONIA SECRETARIA")) return "Salário";

    // 3. TRANSPORTE
    if (texto.includes("UBER") || texto.includes("99 TECNOLOGIA") || texto.includes("99APP")) return "Transporte";

    // 4. DÍVIDAS: Empréstimos e Financiamentos
    if (texto.includes("BB CRÉDITO") || texto.includes("BANCO DO BRASIL SA")) return "Empréstimos";

    // 5. DÍVIDAS: Cartões de Crédito e Lojas
    if (texto.includes("CALCARD") || texto.includes("CAIXA ELO") || texto.includes("CLUB MAIS")) return "Cartões de Crédito";

    // 6. Contas Fixas
    if (texto.includes("ENERGISA") || texto.includes("CAERD") || texto.includes("CLARO") || texto.includes("OLLA SERVICOS")) return "Contas Fixas";

    // 7. Alimentação
    if (texto.includes("IFOOD") || texto.includes("BOM PAO") || texto.includes("PANIFICADORA") || texto.includes("AGUIBAR") || texto.includes("MUNDO DA CARNE") || texto.includes("NORDESTE")) return "Alimentação";

    // 8. Compras Diversas
    if (texto.includes("BEMOL") || texto.includes("HAVAN") || texto.includes("CONSTRUCAO") || texto.includes("BRAGA MATERIAL") || texto.includes("CASA ARAGAO") || texto.includes("EXTASE") || texto.includes("LOJA DA CONSTRUCAO")) return "Compras e Lojas";

    // 9. Saúde e Profissão
    if (texto.includes("ULTRAPOPULAR") || texto.includes("CONSELHO REGIONAL DE FONO") || texto.includes("APRENDIZAG")) return "Saúde e Profissão";

    // 10. Taxas e Impostos
    if (texto.includes("JUROS") || texto.includes("IOF") || texto.includes("RECEITA FEDERAL") || texto.includes("SEGUROS")) return "Taxas e Impostos";

    // 11. Serviços Digitais
    if (texto.includes("HOTMART") || texto.includes("EBANX") || texto.includes("PAGAR ME") || texto.includes("BRASIL DIGITAL") || texto.includes("AIKO")) return "Serviços Digitais";

    // 12. OUTRAS ENTRADAS (Qualquer outro depósito ou devolução que não seja salário nem aluguel da vila)
    if (valor > 0) return "Outras Entradas";

    // 13. Se não for nada disso, é um gasto não categorizado
    return "Outros";
  };

  const analisarOFX = (texto) => {
    const blocos = texto.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/g) || [];
    
    let totalEntradas = 0;
    let totalSaidas = 0;
    let totalAlugueis = 0; 
    let categoriasTemp = {};

    const listaLimpa = blocos.map((bloco, index) => {
      const valorBruto = (bloco.match(/<TRNAMT>([^<]+)/) || [])[1] || "0";
      const valor = parseFloat(valorBruto);
      const descricao = (bloco.match(/<MEMO>([^<]+)/) || [])[1] || "Sem descrição";
      
      const categoria = descobrirCategoria(descricao, valor);
      
      const dataBruta = (bloco.match(/<DTPOSTED>([^<]+)/) || [])[1] || "";
      const data = dataBruta.length >= 8 
        ? `${dataBruta.substring(6,8)}/${dataBruta.substring(4,6)}/${dataBruta.substring(0,4)}` 
        : dataBruta;

      if (valor > 0) {
        totalEntradas += valor;
        if (categoria === "Aluguéis da Vila") {
            totalAlugueis += valor;
        }
      } else {
        const valorAbsoluto = Math.abs(valor);
        totalSaidas += valorAbsoluto;
        categoriasTemp[categoria] = (categoriasTemp[categoria] || 0) + valorAbsoluto;
      }

      return { id: index, data, descricao, categoria, valor };
    });

    const categoriasArray = Object.keys(categoriasTemp).map(nome => ({
      nome,
      valor: categoriasTemp[nome],
      percentagem: Math.round((categoriasTemp[nome] / totalSaidas) * 100) || 0
    })).sort((a, b) => b.valor - a.valor);

    setTransacoes(listaLimpa);
    setGastosPorCategoria(categoriasArray);
    setResumo({ 
      saldo: totalEntradas - totalSaidas, 
      entradas: totalEntradas, 
      saidas: totalSaidas,
      alugueis: totalAlugueis
    });
  };

  const lidarComArquivo = (event) => {
    const file = event.target.files[0];
    if (file) {
      setArquivo(file.name);
      const reader = new FileReader();
      reader.onload = (e) => analisarOFX(e.target.result);
      reader.readAsText(file);
    }
  };

  return (
    <main className="min-h-screen p-8 bg-gray-100 font-sans text-gray-900">
      <div className="max-w-6xl mx-auto">
        
        <header className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Painel Financeiro</h1>
          <label className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 transition cursor-pointer">
            + Importar OFX
            <input type="file" accept=".ofx" className="hidden" onChange={lidarComArquivo} />
          </label>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-gray-500 text-sm font-semibold mb-1">Saldo do Mês</h2>
            <p className="text-3xl font-bold text-gray-800">{formatarMoeda(resumo.saldo)}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-gray-500 text-sm font-semibold mb-1">Todas Entradas</h2>
            <p className="text-2xl font-bold text-green-600">{formatarMoeda(resumo.entradas)}</p>
          </div>
          <div className="bg-blue-50 p-6 rounded-lg shadow-sm border border-blue-200">
            <h2 className="text-blue-700 text-sm font-semibold mb-1">Aluguéis (Vila)</h2>
            <p className="text-2xl font-bold text-blue-700">{formatarMoeda(resumo.alugueis)}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-gray-500 text-sm font-semibold mb-1">Total de Saídas</h2>
            <p className="text-2xl font-bold text-red-500">{formatarMoeda(resumo.saidas)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 lg:col-span-2">
              <h2 className="text-lg font-bold text-gray-800 mb-4">Extrato Completo</h2>
              {transacoes.length > 0 ? (
                <div className="overflow-x-auto h-[500px]">
                  <table className="w-full text-left border-collapse relative">
                    <thead className="sticky top-0 bg-white shadow-sm">
                      <tr className="border-b text-gray-500 text-sm">
                        <th className="py-3 font-medium">Data</th>
                        <th className="py-3 font-medium">Descrição</th>
                        <th className="py-3 font-medium">Categoria</th>
                        <th className="py-3 font-medium text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transacoes.map((item) => (
                        <tr key={item.id} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="py-3 text-sm text-gray-600">{item.data}</td>
                          <td className="py-3 text-gray-800 text-sm">{item.descricao}</td>
                          <td className="py-3">
                            <span className={`text-xs px-2 py-1 rounded-full ${
                                item.categoria === 'Aluguéis da Vila' ? 'bg-blue-100 text-blue-700' : 
                                item.categoria === 'Salário' ? 'bg-green-100 text-green-700' :
                                item.categoria === 'Outras Entradas' ? 'bg-emerald-100 text-emerald-700' :
                                'bg-gray-200 text-gray-700'
                            }`}>
                              {item.categoria}
                            </span>
                          </td>
                          <td className={`py-3 text-right font-medium text-sm ${item.valor > 0 ? 'text-green-600' : 'text-red-500'}`}>
                            {formatarMoeda(item.valor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-10">
                  <p className="text-gray-500">Nenhum dado importado ainda.</p>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h2 className="text-lg font-bold text-gray-800 mb-4">Distribuição de Gastos</h2>
                {gastosPorCategoria.length > 0 ? (
                    <div className="space-y-4">
                        {gastosPorCategoria.map((cat, index) => (
                            <div key={index}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="font-medium text-gray-700">{cat.nome}</span>
                                    <span className="text-gray-500">{formatarMoeda(cat.valor)}</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2.5">
                                    <div 
                                        className={`h-2.5 rounded-full ${
                                            cat.nome === 'Empréstimos' || cat.nome === 'Cartões de Crédito' 
                                            ? 'bg-red-500' : 'bg-blue-600'
                                        }`} 
                                        style={{ width: `${cat.percentagem}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-10 text-gray-500 text-sm">
                        <p>Importe um arquivo para visualizar os gastos.</p>
                    </div>
                )}
            </div>

        </div>

      </div>
    </main>
  );
}