# MyControl — Controle Financeiro Pessoal

Painel de controle financeiro construído com **Next.js**, **React** e **Tailwind CSS**, projetado para funcionar **100% localmente no navegador** — combinando importação de extratos bancários (**OFX** e **CSV**), lançamento manual, orçamento mensal e um módulo opcional para gestão de recebimentos recorrentes (como aluguéis ou mensalidades).

## Principais Funcionalidades

- **100% Local e Privado no Navegador:** Nomes, extratos e lançamentos nunca saem do dispositivo. Tudo fica salvo localmente (`localStorage`), com exportação/restauração de **Backup JSON**, exportação para **CSV** e modo **Dados de Exemplo (Fictícios)** para testes imediatos.
- **Importação OFX e CSV + Guia de Bancos:**
  - Suporte a múltiplos arquivos `.ofx` e `.csv` (arraste e solte ou botão) com detecção automática de encoding (`UTF-8` e `Windows-1252`) e deduplicação automática.
  - Importador de **CSV** com detecção de separador (`;` ou `,`), mapeamento de colunas, suporte a colunas separadas de Crédito/Débito e inversão de sinal para faturas de cartão.
  - Guia visual rápido explicando como baixar extratos nos principais bancos brasileiros.
- **Lançamento Manual Completo:** Crie, edite e exclua receitas e despesas (ideal para gastos em dinheiro ou transações fora do extrato), com selos claros de origem (`OFX`, `CSV` e `Manual`).
- **Categorização Automática Inteligente:** Regras editáveis com correspondência por fronteira de palavra (evitando falsos positivos), categoria dedicada **Transferências / Pix**, controle de dívidas (*Empréstimos* e *Cartões de Crédito*) e criação rápida de regras direto na tabela do extrato.
- **Planejamento Financeiro:**
  - **Orçamento Mensal por Categoria:** defina tetos mensais de gastos com barras de progresso e alertas visuais ao atingir **80%** ou ultrapassar **100%**.
  - **Contas a Pagar & Recorrentes:** cadastre despesas fixas com baixa automática pelo extrato, baixa manual ou botão **Pagar e lançar** em 1 clique.
- **Visão Geral & Tema Claro/Escuro:** KPIs financeiros com comparativo percentual em relação ao mês anterior, taxa de economia, gráfico interativo de evolução mensal e alternância de tema Claro/Escuro.
- **Módulo Opcional de Gestão Personalizável:** Ative quando precisar gerenciar recebimentos recorrentes (*Imóveis / Vila*, *Serviços / Mensalidades*, *Cursos / Academia* ou nomes totalmente editáveis), com seleção em lote de pagadores do extrato, acompanhamento mensal (*Pago / Parcial / Pendente*) e **Matriz Anual** (`Jan`–`Dez`).

## Como Executar Localmente

Pré-requisitos: Node.js instalado.

```bash
npm install
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.
