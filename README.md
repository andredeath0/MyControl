Dashboard Financeiro Pessoal

 Sobre o Projeto

Este projeto nasceu da necessidade de resolver um problema pessoal: a dificuldade em gerir finanças, categorizar despesas e monitorizar recebimentos específicos (como aluguéis) de forma rápida e segura.

Em vez de depender de integrações complexas de Open Finance ou ceder dados a plataformas de terceiros, este dashboard processa extratos bancários (ficheiros .ofx) de forma 100% local e offline, garantindo total privacidade e velocidade.

Funcionalidades

Importação Offline: Leitura de ficheiros .ofx diretamente no navegador, sem envio de dados para servidores externos.

Categorização Inteligente: Motor de regras customizado que classifica automaticamente as transações com base em palavras-chave (ex: separação entre "Salário" e "Aluguéis").

Dashboard Interativo: Cartões de resumo financeiro atualizados em tempo real.

Visualização de Gastos: Barras de progresso dinâmicas que mostram a distribuição percentual das despesas.

Tecnologias Utilizadas

Frontend: React.js / Next.js

Estilização: Tailwind CSS

Processamento de Dados: JavaScript (FileReader API & Expressões Regulares)

Arquitetura e Fluxo de Dados

O sistema foi desenhado para ser leve e reativo. Abaixo está o fluxo de processamento desde o upload do ficheiro até à renderização na interface:

graph TD
    A[Usuário] -->|Upload arquivo .ofx| B(Frontend: Dashboard)
    B -->|FileReader API| C{Leitura Local na Memória}
    C -->|Texto Bruto| D[Analisador OFX / Regex]
    D -->|Extrai: Data, Valor, Descrição| E[Motor de Categorização]
    E -->|Aplica Regras de Palavras-chave| F[(Estado da Aplicação - React State)]
    F -->|Atualiza UI| G[Cartões de Saldo]
    F -->|Atualiza UI| H[Tabela de Extrato]
    F -->|Atualiza UI| I[Gráfico de Barras]


 Como Executar o Projeto localmente

Pré-requisitos: Node.js instalado.

Clone o repositório ou abra a pasta do projeto no seu terminal.

Instale as dependências:

npm install


Inicie o servidor de desenvolvimento:

npm run dev


Acesse http://localhost:3000 no seu navegador.