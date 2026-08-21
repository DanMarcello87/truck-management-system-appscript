# 🚛 Truck Management System

Sistema web para **gestão e controle da movimentação de caminhões**, desenvolvido com Google Apps Script e integrado ao Google Workspace.

A solução centraliza o registro de veículos, controle de entrada e saída, gerenciamento de operações, inspeções, bloqueios, fornecedores, relatórios e armazenamento de evidências.

---

## 🎯 Sobre o projeto

O **Truck Management System** foi desenvolvido para digitalizar e organizar processos relacionados ao controle de caminhões dentro de uma operação industrial.

A aplicação utiliza o **Google Sheets como camada de dados**, Google Drive para armazenamento de evidências e Google Apps Script como backend da aplicação.

O sistema foi projetado com foco em:

* ⚡ Performance
* 🔐 Controle operacional
* 📊 Rastreabilidade
* 🧩 Automação de processos
* 📷 Registro de evidências
* 📋 Padronização das informações

---

## 🚀 Principais funcionalidades

### 🚛 Gestão de caminhões

* Cadastro de caminhões
* Registro de chegada
* Controle de veículos aguardando
* Controle de veículos dentro da empresa
* Registro de saída
* Histórico de movimentações

### 🔒 Controle de bloqueios

O sistema realiza validações antes de permitir determinadas operações, verificando:

* Motorista bloqueado
* Placa do veículo bloqueada
* Motivo do bloqueio

Isso permite impedir a continuidade de uma operação quando uma condição de bloqueio é identificada.

### 🔄 Gestão de operações

O sistema permite trabalhar com múltiplas operações para o mesmo caminhão.

As operações podem ser organizadas em uma **fila de execução**, permitindo que uma nova operação seja iniciada após a conclusão da anterior.

### 🔍 Inspeções

O sistema permite registrar informações relacionadas à inspeção do veículo, incluindo não conformidades como:

* Teste de fumaça
* Faixa refletiva
* Vazamentos
* Buzina
* Pneus
* Iluminação
* Calços
* Sirene de ré
* EPIs
* Ordem de coleta

### 📷 Evidências fotográficas

As imagens registradas durante as inspeções podem ser armazenadas automaticamente no Google Drive.

Os arquivos são organizados utilizando informações do veículo e data/hora do registro.

### 🏢 Gestão de fornecedores

O sistema possui recursos para:

* Consulta de fornecedores
* Busca por CNPJ
* Cadastro de novos fornecedores
* Padronização dos nomes cadastrados

### 📊 Relatórios

As informações das inspeções podem ser consolidadas em uma planilha específica de relatórios, mantendo o histórico das ocorrências e seus respectivos resultados.

### 📧 Feedback

A aplicação também possui um mecanismo para envio de feedbacks e sugestões diretamente para o administrador do sistema.

---

## 🏗️ Arquitetura

```text
                    ┌─────────────────────┐
                    │     Interface Web   │
                    │        HTML/JS      │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │   Google Apps       │
                    │      Script         │
                    │      Backend        │
                    └──────┬──────┬───────┘
                           │      │
              ┌────────────┘      └─────────────┐
              ▼                                  ▼
      ┌─────────────────┐              ┌─────────────────┐
      │ Google Sheets   │              │   Google Drive  │
      │                 │              │                 │
      │ • Caminhões     │              │ • Fotografias   │
      │ • Histórico     │              │ • Evidências    │
      │ • Bloqueios     │              │                 │
      │ • Fornecedores  │              │                 │
      └─────────────────┘              └─────────────────┘
```

---

## 🛠️ Tecnologias utilizadas

| Tecnologia                  | Utilização                  |
| --------------------------- | --------------------------- |
| **Google Apps Script**      | Backend e automações        |
| **Google Sheets**           | Banco de dados              |
| **Google Drive**            | Armazenamento de evidências |
| **HTML / CSS / JavaScript** | Interface web               |
| **Git / GitHub**            | Versionamento               |

---

## ⚡ Performance

O projeto possui diversas otimizações para reduzir o número de operações realizadas na API do Google Sheets.

Entre elas:

* Uso de `getValues()` para leitura de dados
* Processamento em lote
* Redução da quantidade de linhas consultadas quando possível
* Busca otimizada no histórico
* Uso de `setValues()` para atualizações agrupadas
* Normalização de chaves e campos para evitar inconsistências

Essas estratégias são especialmente importantes em aplicações construídas sobre Google Apps Script, onde chamadas excessivas aos serviços do Google podem impactar o desempenho.

---

## 🔐 Segurança e configuração

Antes de executar o projeto, é necessário configurar os identificadores das planilhas e o e-mail administrativo.

Exemplo:

```javascript
const SPREADSHEET_ID = 'SEU_ID_AQUI';
const REPORT_SPREADSHEET_ID = 'SEU_ID_AQUI';
const ADMIN_EMAIL = 'seu-email@empresa.com';
```

**Nunca publique IDs reais de planilhas, e-mails corporativos ou outras informações sensíveis no repositório.**

---

## 📁 Estrutura do projeto

```text
truck-management-system/
│
├── backend_gas.js
├── index.html
├── styles.css
├── scripts.js
└── README.md
```

> A estrutura acima representa a organização esperada do projeto. Ajuste os nomes dos arquivos conforme a estrutura real do seu repositório.

---

## 📌 Status

🟢 **Em desenvolvimento / evolução contínua**

O sistema pode receber novas funcionalidades, melhorias de interface, otimizações de performance e novas integrações com o Google Workspace.

---

## 💡 Objetivo do projeto

Mais do que registrar movimentações, o projeto busca transformar um processo operacional em um **fluxo digital rastreável, padronizado e automatizado**.

A utilização do Google Workspace permite desenvolver uma solução com baixo custo de infraestrutura, aproveitando ferramentas já disponíveis no ambiente corporativo.

---

## 👨‍💻 Desenvolvimento

Projeto desenvolvido utilizando **Google Apps Script + Google Workspace**, com foco em automação de processos, controle operacional e desenvolvimento de soluções internas.

---

⭐ Se este projeto foi útil ou interessante para você, considere deixar uma estrela no repositório.
