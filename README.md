# KONIG Voice — Bravo Labs

> **English Summary:** **KONIG Voice** is an open-source, production-ready voice studio web application and Cloudflare-native backend (Pages, Workers/Pages Functions, D1, R2, Queues, and KV) built by **KONIG / Bravo Labs**. It includes 12 full studio modules (Dashboard, Voice Cloning with consent, Voice Design, Dubbing, Multi-character Stories, Audiobooks, Diarized Transcription, Voice Gallery, Projects & Job Queue, Engines & Licenses, Audio DSP Tools, and Access Gate with RBAC & credit ledger) plus a pluggable HTTP inference adapter for **Chatterbox (MIT)** on external GPUs. Licensed under the [MIT License](./LICENSE).

---

**KONIG Voice** é um estúdio de voz profissional open source em português brasileiro desenvolvido pela **KONIG / Bravo Labs**. O projeto combina uma SPA completa em React + TypeScript + Tailwind CSS v4 com um back-end portável em Web Standard Fetch pronto para rodar nativamente na plataforma **Cloudflare** (Pages, Workers / Pages Functions, D1, R2, Queues e KV).

- **Identidade estritamente tipográfica**: utiliza apenas o wordmark tipográfico **KONIG Voice** e a assinatura **Bravo Labs**, sem logo inventado, símbolo, monograma, preços fictícios ou depoimentos fabricados.
- **Honestidade operacional**: onde o fluxo depende de inferência externa em GPU (**Chatterbox — Licença MIT**), o adaptador HTTP já está estruturado e expõe claramente o estado **`aguardando integração`** até que `CHATTERBOX_API_URL` seja configurado — nunca simulando síntese real de IA.
- **Navegação técnica rápida**: consulte o índice completo no padrão ARC em [`INDEX.md`](./INDEX.md) e as referências públicas em [`REFERENCIAS.md`](./REFERENCIAS.md).

---

## Módulos do Estúdio (12 Estações)

1. **Início (Dashboard)** — Visão operacional do estúdio, saldo e utilização de créditos, status da fila de jobs, atalhos para todos os módulos e alerta transparente quando o serviço externo de GPU ainda não está conectado.
2. **Clone de voz** — Gravação ou upload assinado para Cloudflare R2, checklist de qualidade acústica, registro obrigatório de consentimento do titular no D1, identificação da voz, status de treinamento e campo de teste com waveform.
3. **Design de voz** — Prompt descritivo livre, presets rápidos, sliders de idade vocal, tom (pitch), ritmo (velocidade), emoção e sotaque, comparação lado a lado de variações **A / B / C** e salvamento direto na galeria.
4. **Dublagem** — Upload de vídeo/áudio para R2, idioma de origem e destino, timeline visual por locutor com edição inline, toggle de sincronia labial, legendas e formatos de exportação.
5. **Histórias** — Editor de roteiro multi-personagem agrupado por cenas/capítulos, atribuição de voz e emoção por trecho, pausas em milissegundos e player visual de prévia.
6. **Audiobook** — Gestão de capítulos com contagem de palavras e minutos estimados, voz do narrador, dicionário de pronúncia personalizado, progresso de renderização por capítulo e formatos de exportação (WAV, MP3, M4B, FLAC).
7. **Transcrição** — Upload ou captura, diarização por locutor, timestamps tabulares, indicador de confiança, edição inline persistida na API e exportação imediata em **SRT, VTT, TXT e DOCX (XML)**.
8. **Galeria de vozes** — Busca e filtros combinados (idioma, gênero, faixa etária, uso, licença e favoritos), prévia com waveform interativo, favoritos persistidos e modal de detalhes técnicos.
9. **Projetos e fila** — Visualização de projetos em lista ou quadro, fila de jobs com prioridade, progresso e máquina de estados (`queued`, `processing`, `done`, `failed`, `canceled`, `awaiting_integration`) com ações de pausar, repetir e cancelar (com estorno automático no ledger).
10. **Motores e licenças** — Cards de adaptadores (com destaque para **Chatterbox — Licença MIT** em GPU externa), escopo de licença (`pessoal` / `comercial`), limites do ciclo, extrato auditável do ledger de créditos e diretrizes de uso responsável.
11. **Ferramentas** — Conversor de formatos (WAV, MP3, FLAC, OGG), normalização de loudness integrado (`-24` a `-9 LUFS`), atenuação de ruído estacionário, corte automático de silêncios, pitch/velocidade e editor visual com waveform.
12. **Gate de acesso** — Tela de entrada com login e-mail+senha, bootstrap único do **superadmin** (dono) com código em secret, resgate de código de convite/licença, solicitação de acesso sob consulta e aceite obrigatório de uso responsável da voz. Não existe cadastro público de admin.
13. **Superadmin** *(só o dono)* — Convite de administrador (admin comum não cria admin; ninguém convida superadmin), usuários/papéis, convites, auditoria de acesso, sessões/revogar, créditos/ledger, motores/licenças, kill-switch de jobs e saúde do sistema.

---

## Arquitetura Cloudflare

Toda a API é escrita em **Web Standard Fetch (`Request` / `Response` / `Web Crypto API`)**, compartilhando o mesmo roteador entre produção na borda da Cloudflare e execução local em modo preview (com bindings em memória, sem SQLite/PostgreSQL local e sem disco local).

```mermaid
flowchart LR
  SPA["Front-End SPA\nCloudflare Pages\n(React + Vite + Tailwind)"] -->|HTTPS + Bearer em memória| API["API Core\nCloudflare Pages Functions\n(Web Standard Fetch)"]
  API --> KV["Cloudflare KV\nSessões Bearer & Config"]
  API --> D1["Cloudflare D1\nSchema SQL & Ledger"]
  API --> R2["Cloudflare R2\nÁudio com URLs HMAC"]
  API --> Q["Cloudflare Queues\nFila de Jobs"]
  Q --> Consumer["Queue Consumer Worker\n(worker/queue-consumer.ts)"]
  Consumer -->|HTTP + Bearer Secret| GPU["Chatterbox (MIT)\nServiço Externo de GPU"]
```

```text
Front-End (Cloudflare Pages)
   └─► Pages Functions (/api/*)
          ├─► Cloudflare KV      (sessões Bearer, expiração e flags)
          ├─► Cloudflare D1      (usuários, workspaces, vozes, projetos, jobs, consentimentos, ledger)
          ├─► Cloudflare R2      (upload/download de áudio via URLs assinadas HMAC-SHA256)
          └─► Cloudflare Queues ─► Queue Consumer Worker ─► Adaptador HTTP Chatterbox (MIT) em GPU externa
```

### Motor Chatterbox (Licença MIT) e Estado Honesto
- O arquivo `backend/adapters/chatterboxAdapter.ts` implementa a interface genérica `VoiceEngineAdapter` apontando para um serviço HTTP externo de GPU executando **Chatterbox (MIT)**.
- O Worker Cloudflare nunca executa inferência pesada em CPU e nunca forja áudio sintético: se `CHATTERBOX_API_URL` não estiver configurado, jobs são registrados com status **`awaiting_integration`** e mensagem explícita, preservando a rastreabilidade do ledger de créditos (incluindo estorno automático ao cancelar).

### Gate de Licença/Convite, RBAC e Ledger de Créditos
- **Autenticação isolada (`GateAuthProvider`)**: suporta o provedor padrão em Cloudflare D1 + KV (`local_d1_kv`) com hash `PBKDF2-SHA256` (100.000 iterações) e pode ser estendido para gateways externos (Cloudflare Access, SSO ou JWT) via `GATE_AUTH_PROVIDER`.
- **RBAC**: hierarquia `superadmin` (dono) > `admin` > `operador` > `cliente`, verificada no servidor. Só o superadmin convida/cria admin e acessa `/api/superadmin/*`; admin convida operador/cliente. Ações sensíveis geram auditoria (`audit_log`).
- **Ledger de créditos**: todas as operações de `grant`, `reserve`, `debit` e `refund` são gravadas de forma sequencial em `credit_ledger`.

---

## Como Rodar Localmente

Pré-requisitos: **Node.js 20+** e **npm**.

```bash
# 1. Clone o repositório
git clone https://github.com/<sua-organizacao>/konig-voice.git
cd konig-voice

# 2. Instale as dependências
npm install

# 3. (Opcional) Crie seu arquivo de ambiente local a partir do exemplo
cp .env.example .env

# 4. Inicie o ambiente de desenvolvimento (Front + API na porta 3000)
npm run dev
```

No ambiente local (`server.ts`), a API utiliza adaptadores em memória compatíveis com os contratos de D1, R2, KV e Queues — não há necessidade de instalar banco local ou gravar arquivos em disco.

---

## Como Fazer Deploy na Cloudflare (Passo a Passo)

1. **Autentique o Wrangler CLI**:
   ```bash
   npx wrangler login
   ```
2. **Crie os recursos na sua conta Cloudflare**:
   ```bash
   npx wrangler d1 create konig-voice-db
   npx wrangler r2 bucket create konig-voice-audio
   npx wrangler kv namespace create SESSION_KV
   npx wrangler queues create konig-voice-jobs
   ```
3. **Preencha os IDs em `wrangler.toml`**:
   Atualize `database_id` (D1) e `id` (KV) com os identificadores retornados no passo anterior.
4. **Aplique o schema SQL no Cloudflare D1**:
   ```bash
   npx wrangler d1 migrations apply konig-voice-db --remote
   ```
   > `migrations/0001_initial_schema.sql` cria toda a estrutura de tabelas. `migrations/0002_seed_demo.sql` é **opcional** (apenas catálogo base de motores e dados de demonstração, sem códigos de convite utilizáveis).
5. **Configure segredos exclusivamente via `wrangler secret put`** (nunca coloque valores sensíveis em `wrangler.toml` ou no repositório):
   ```bash
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put R2_SIGNING_SECRET
   npx wrangler secret put CHATTERBOX_API_KEY
   npx wrangler secret put ADMIN_BOOTSTRAP_PASSCODE
   ```
6. **Gere o build e publique no Cloudflare Pages**:
   ```bash
   npm run build
   npx wrangler pages deploy dist --project-name=konig-voice
   ```
7. **Publique o Worker consumidor de filas**:
   Configure o consumidor apontando para `worker/queue-consumer.ts` com os bindings `DB`, `VOICE_JOBS_QUEUE` e os segredos do adaptador Chatterbox.
8. **Cadastre seus próprios códigos de convite/licença**:
   No primeiro acesso, crie a conta do **superadmin** no Gate com o código do dono (`ADMIN_BOOTSTRAP_PASSCODE`); o bootstrap fecha em seguida e o código não serve como login. Depois, convide administradores na seção **Superadmin** dentro do sistema (ou via `POST /api/gate/invites` autenticado como superadmin).

---

## Variáveis de Ambiente

Consulte [`.env.example`](./.env.example). Nenhum segredo ou credencial real é versionado no repositório.

| Variável | Camada | Finalidade |
| --- | --- | --- |
| `APP_URL` | Worker / Pages | URL pública da aplicação |
| `SESSION_SECRET` | Secret (`wrangler secret put`) | Assinatura e derivação de hash de sessões Bearer no KV |
| `R2_SIGNING_SECRET` | Secret (`wrangler secret put`) | Chave HMAC-SHA256 para URLs assinadas de upload/download no R2 |
| `R2_SIGNED_URL_TTL_SECONDS` | Variável (`wrangler.toml`) | Tempo de expiração em segundos das URLs assinadas do R2 |
| `ADMIN_BOOTSTRAP_PASSCODE` | Secret (`wrangler secret put`) | Código do dono usado uma única vez para criar o superadmin no bootstrap; não é login |
| `CHATTERBOX_API_URL` | Variável / Secret | URL HTTPS do serviço externo de GPU Chatterbox (MIT) |
| `CHATTERBOX_API_KEY` | Secret (`wrangler secret put`) | Token Bearer enviado pelo Worker ao serviço externo de GPU |
| `CHATTERBOX_TIMEOUT_MS` | Variável (`wrangler.toml`) | Timeout das requisições HTTP para o motor Chatterbox |
| `GATE_AUTH_PROVIDER` | Variável (`wrangler.toml`) | Seleção do provedor de autenticação do Gate (`local_d1_kv` ou externo) |
| `EXTERNAL_GATE_INTROSPECT_URL` | Variável / Secret | Endpoint opcional de introspecção/JWKS para gate externo |
| `VITE_WHATSAPP_URL` | Front-End (Pages) | URL opcional para o botão flutuante circular de WhatsApp |

---

## Estrutura de Pastas

```text
konig-voice/
├── backend/
│   ├── adapters/        # Adaptador HTTP Chatterbox (MIT), R2 HMAC e GateAuthProvider (KV)
│   ├── api/             # Roteador Web Standard Fetch e testes de API
│   ├── data/            # Dados de demonstração marcados (sem códigos de convite ativos)
│   ├── repository/      # Repositório D1 (SQL parametrizado) e shim em memória para preview
│   └── env.ts           # Contratos tipados de bindings Cloudflare
├── functions/
│   └── api/[[path]].ts  # Entrypoint Cloudflare Pages Functions
├── worker/
│   └── queue-consumer.ts# Consumidor Cloudflare Queues -> Chatterbox GPU
├── migrations/
│   ├── 0001_initial_schema.sql
│   └── 0002_seed_demo.sql
├── shared/              # Tipos compartilhados, lógica pura e testes unitários
├── src/
│   ├── components/      # Shell responsivo, wordmark tipográfico, waveform, toasts, WhatsApp FAB
│   ├── modules/         # Os 12 módulos do estúdio (1 pasta por módulo)
│   ├── services/        # Cliente HTTP com token Bearer mantido em memória
│   └── utils/           # Rótulos de status e formatação PT-BR
├── server.ts            # Host de desenvolvimento local (Express + Vite middleware)
├── wrangler.toml        # Configuração Cloudflare Pages/D1/R2/KV/Queues
├── .env.example         # Template de variáveis (somente placeholders)
├── INDEX.md             # Índice técnico completo no padrão ARC
├── REFERENCIAS.md       # Fontes públicas citadas
└── LICENSE              # Licença MIT
```

---

## Testes e Verificação

```bash
npm run test   # Testes unitários (lógica de filtros, fila, exports SRT/VTT/TXT/DOCX, API, R2 HMAC e RBAC)
npm run lint   # Checagem estrita de tipos TypeScript (tsc --noEmit)
npm run build  # Build de produção Vite para Cloudflare Pages (dist/)
```

---

## Segurança, Consentimento de Voz e Uso Responsável

- **Consentimento rastreável**: a clonagem de voz exige registro formal de autorização do titular na tabela `voice_consents` (D1) antes de criar o perfil ou enfileirar treinamento.
- **Zero segredos no front-end**: tokens de sessão ficam exclusivamente em memória JavaScript (nunca em `localStorage` ou `sessionStorage`); chaves privadas permanecem apenas no Worker via Wrangler Secrets.
- **SQL parametrizado e uploads confinados**: todas as queries D1 usam prepared statements parametrizados, uploads passam por allowlist de MIME/tamanho e são gravados em chaves R2 confinadas por workspace com verificação HMAC-SHA256.
- **Uso ético**: é proibido utilizar o estúdio para personificação não autorizada, fraude ou uso comercial sem licença compatível.

---

## Como Contribuir

Contribuições da comunidade são bem-vindas:

1. Faça um fork do repositório e crie uma branch descritiva (`feat/minha-melhoria` ou `fix/correcao`).
2. Mantenha a arquitetura compatível com Cloudflare Workers (Web Standard APIs, sem acoplamento a disco local ou bancos proprietários locais) e preserve a identidade tipográfica **KONIG Voice / Bravo Labs**.
3. Execute `npm run test`, `npm run lint` e `npm run build` antes de abrir o Pull Request.
4. Nunca inclua arquivos `.env`, tokens, chaves, números pessoais ou credenciais reais em commits.

---

## Fontes Citadas

As inspirações públicas de design, engenharia de interface, documentação de borda e motores abertos estão documentadas em [`REFERENCIAS.md`](./REFERENCIAS.md), incluindo:
- **Awwwards** (direção visual e movimento sutil)
- **21st.dev** (acabamento de componentes)
- **Pinterest / Dribbble / Behance** (referência conceitual de interfaces de áudio)
- **Cloudflare Developers Docs** (Pages, Workers, D1, R2, Queues e KV)
- **Chatterbox — Licença MIT** (motor aberto de síntese vocal em GPU externa)

---

## Licença

Distribuído sob a **Licença MIT**. Consulte [`LICENSE`](./LICENSE) para o texto integral (`Copyright (c) 2026 KONIG / Bravo Labs`).
