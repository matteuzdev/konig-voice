# INDEX — KONIG Voice (Padrão ARC)

Índice arquitetural e mapa de navegação técnica do repositório **konig-voice** (**KONIG Voice — Bravo Labs**).

- Documentação principal: [`README.md`](./README.md)
- Licença: [`LICENSE`](./LICENSE) (MIT — `Copyright (c) 2026 KONIG / Bravo Labs`)
- Referências públicas: [`REFERENCIAS.md`](./REFERENCIAS.md)
- Template de variáveis: [`.env.example`](./.env.example)

---

## 1. Mapa de Pastas e Arquivos

| Caminho | Responsabilidade |
| --- | --- |
| `index.html` | Entrada HTML PT-BR, metadados e carregamento das fontes (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`) |
| `src/App.tsx` | Orquestração da SPA, controle de sessão em memória, navegação entre os 12 módulos, busca global, toasts e WhatsApp FAB |
| `src/index.css` | Tokens Tailwind v4 do tema escuro grafite com acento verde-ciano contido, sliders e `prefers-reduced-motion` |
| `src/services/apiClient.ts` | Cliente HTTP tipado para `/api/*` com token `Authorization: Bearer` em memória e upload assinado R2 |
| `src/components/common/BrandWordmark.tsx` | Wordmark estritamente tipográfico **KONIG Voice / Bravo Labs** (sem símbolo/logo inventado) |
| `src/components/common/WaveformPlayer.tsx` | Visualizador/player de waveform interativo acessível com scrub por mouse e teclado |
| `src/components/common/DataStateView.tsx` | Estados padronizados de tela (`populated`, `loading`, `empty`, `error`) e seletor de inspeção |
| `src/components/common/WhatsAppFab.tsx` | Botão flutuante circular somente com ícone e link configurável via `VITE_WHATSAPP_URL` |
| `src/components/common/ToastStack.tsx` | Pilha acessível de notificações locais (`aria-live="polite"`) |
| `src/components/layout/StudioLayout.tsx` | Sidebar desktop, topbar com busca/créditos/perfil, drawer mobile hambúrguer e rodapé |
| `src/utils/statusLabels.ts` | Rótulos PT-BR de status de jobs/projetos, prioridades e formatação de datas |
| `shared/types.ts` | Contratos TypeScript compartilhados entre front-end e back-end |
| `shared/studioLogic.ts` | Lógica pura: filtros de vozes, máquina de estados da fila, exports SRT/VTT/TXT/DOCX, checklist de clone e validação de upload |
| `shared/studioLogic.test.ts` | Testes unitários da lógica pura (`node:test`) |
| `backend/env.ts` | Interfaces estruturais de bindings Cloudflare (`DB`, `AUDIO_BUCKET`, `SESSION_KV`, `VOICE_JOBS_QUEUE`) |
| `backend/api/router.ts` | Roteador Web Standard Fetch completo de todos os módulos, Gate/RBAC, R2 HMAC, filas e ledger |
| `backend/api/api.test.ts` | Testes integrados do roteador HTTP (Gate, RBAC, fila, estorno de créditos e R2 HMAC) |
| `backend/repository/studioRepository.ts` | Repositório Cloudflare D1 (SQL parametrizado) + implementação em memória para preview local |
| `backend/adapters/chatterboxAdapter.ts` | Interface `VoiceEngineAdapter` e cliente HTTP para **Chatterbox (MIT)** em GPU externa |
| `backend/adapters/r2Storage.ts` | Geração e verificação de URLs assinadas HMAC-SHA256 para Cloudflare R2 |
| `backend/adapters/gateAuth.ts` | Interface `GateAuthProvider`, hash `PBKDF2-SHA256`, sessões em Cloudflare KV e checagem RBAC |
| `backend/data/demoSeed.ts` | Dados fictícios de demonstração marcados (`isDemo: true`), sem códigos de convite utilizáveis |
| `functions/api/[[path]].ts` | Entrypoint oficial **Cloudflare Pages Functions** |
| `worker/queue-consumer.ts` | Consumidor oficial **Cloudflare Queues** para despacho assíncrono ao serviço GPU |
| `migrations/0001_initial_schema.sql` | Schema SQL relacional completo para Cloudflare D1 |
| `migrations/0002_seed_demo.sql` | Seed opcional de demonstração (catálogo base de motores, sem convites ativos) |
| `migrations/0003_superadmin_audit.sql` | Papel `superadmin` (CHECK ampliado em users/workspace_members) + tabela `audit_log` |
| `src/modules/superadmin/SuperadminModule.tsx` | Seção do dono: convite de admin, usuários/papéis, convites, auditoria, sessões, créditos/ledger, motores, kill-switch e saúde |
| `server.ts` | Ponte leve local (Express + Vite middleware) usando adaptadores em memória para desenvolvimento |
| `wrangler.toml` | Configuração de deploy Cloudflare Pages, D1, R2, KV e Queues |

---

## 2. Mapa dos 12 Módulos no Código

| # | Módulo | Componente Front-End | Rotas de API Principais |
| --- | --- | --- | --- |
| 1 | Início (Dashboard) | `src/modules/dashboard/DashboardModule.tsx` | `GET /api/dashboard` |
| 2 | Clone de voz | `src/modules/voice-clone/VoiceCloneModule.tsx` | `POST /api/storage/upload-url`, `POST /api/consents`, `POST /api/voices`, `POST /api/jobs` |
| 3 | Design de voz | `src/modules/voice-design/VoiceDesignModule.tsx` | `POST /api/voices`, `POST /api/jobs` |
| 4 | Dublagem | `src/modules/dubbing/DubbingModule.tsx` | `POST /api/storage/upload-url`, `POST /api/projects`, `POST /api/jobs` |
| 5 | Histórias | `src/modules/stories/StoriesModule.tsx` | `POST /api/projects`, `POST /api/jobs` |
| 6 | Audiobook | `src/modules/audiobook/AudiobookModule.tsx` | `POST /api/jobs` |
| 7 | Transcrição | `src/modules/transcription/TranscriptionModule.tsx` | `GET /api/transcriptions`, `PATCH /api/transcriptions/:id`, `POST /api/storage/upload-url` |
| 8 | Galeria de vozes | `src/modules/voice-gallery/VoiceGalleryModule.tsx` | `GET /api/voices`, `PATCH /api/voices/:id/favorite` |
| 9 | Projetos e fila | `src/modules/projects-queue/ProjectsQueueModule.tsx` | `GET /api/projects`, `GET /api/jobs`, `POST /api/jobs/:id/action` |
| 10 | Motores e licenças | `src/modules/engines-licenses/EnginesLicensesModule.tsx` | `GET /api/engines`, `GET /api/credits/ledger` |
| 11 | Ferramentas | `src/modules/audio-tools/AudioToolsModule.tsx` | `POST /api/storage/upload-url`, `POST /api/jobs` |
| 12 | Gate de acesso | `src/modules/access-gate/AccessGateModule.tsx` | `GET /api/gate/status`, `POST /api/gate/login`, `POST /api/gate/bootstrap-admin`, `POST /api/gate/invite`, `POST /api/gate/demo`, `POST /api/gate/access-request`, `POST /api/gate/invites` |

---

## 3. Arquitetura Cloudflare e Fluxo de Dados/Jobs

1. **Autenticação e Gate**: O cliente autentica via `/api/gate/*` e recebe um token `Bearer` mantido em memória. O Worker armazena apenas o hash SHA-256 do token no **Cloudflare KV** (`SESSION_KV`) com TTL de 12 horas.
2. **Upload de Áudio (R2)**: O cliente pede um ticket em `POST /api/storage/upload-url`. O Worker valida MIME/tamanho, registra metadados em `audio_assets` (D1) e devolve URLs assinadas com HMAC-SHA256 (`PUT/GET /api/storage/object`) gravando diretamente em `AUDIO_BUCKET` (R2).
3. **Criação e Máquina de Estados de Jobs**: `POST /api/jobs` verifica saldo no D1, grava uma reserva (`reserve`) em `credit_ledger`, consulta `ChatterboxHttpAdapter` e envia mensagem à fila `VOICE_JOBS_QUEUE`.
   - Sem `CHATTERBOX_API_URL`: o job assume o estado honesto `awaiting_integration`.
   - Com `CHATTERBOX_API_URL`: o Worker consumidor (`worker/queue-consumer.ts`) despacha para o serviço externo de GPU Chatterbox (MIT).
   - Ao cancelar via `POST /api/jobs/:id/action` (`action: "cancel"`), créditos reservados são automaticamente estornados (`refund`) no `credit_ledger`.

---

## 4. Catálogo de Rotas de API

- **Públicas**:
  - `GET /api/health` — Saúde da API e verificação do adaptador Chatterbox
  - `GET /api/gate/status` — Estado de bootstrap inicial e modo de execução
  - `POST /api/gate/bootstrap-admin` — Bootstrap único do **superadmin** com o código do dono em secret; fecha para sempre após criar (código não é login)
  - `POST /api/gate/login` — Login com verificação PBKDF2 + aceite obrigatório de uso responsável
  - `POST /api/gate/invite` — Resgate de código de convite/licença cadastrado em `invite_licenses`
  - `POST /api/gate/demo` — Sessão demonstrativa explícita (`isDemoSession: true`)
  - `POST /api/gate/access-request` — Registro de solicitação de acesso sob consulta em `access_requests`
  - `PUT /api/storage/object` e `GET /api/storage/object` — Ingestão e leitura no Cloudflare R2 mediante assinatura HMAC válida
- **Protegidas (`Authorization: Bearer`)**:
  - `GET /api/gate/me`, `POST /api/gate/logout`
  - `POST /api/gate/invites` *(admin convida operador/cliente; **só superadmin convida admin**; ninguém convida superadmin)*
  - `/api/superadmin/*` *(só superadmin, auditado)* — `GET overview`, `PATCH users/:id`, `POST invites/:id/revoke`, `POST sessions/revoke`, `POST credits/adjust`, `POST jobs/kill-switch`
  - `GET /api/dashboard`
  - `POST /api/storage/upload-url`
  - `GET /api/voices`, `POST /api/voices`, `PATCH /api/voices/:id/favorite`
  - `GET /api/consents`, `POST /api/consents`
  - `GET /api/projects`, `POST /api/projects`
  - `GET /api/jobs`, `POST /api/jobs`, `POST /api/jobs/:id/action`
  - `GET /api/transcriptions`, `PATCH /api/transcriptions/:id`
  - `GET /api/engines`, `GET /api/credits/ledger`

---

## 5. Modelo de Dados (Cloudflare D1)

Definido em [`migrations/0001_initial_schema.sql`](./migrations/0001_initial_schema.sql):

- **Identidade & Gate**: `users`, `workspaces`, `workspace_members`, `invite_licenses`, `access_requests`
- **Governança de Voz**: `voice_consents`, `engines`, `credit_ledger`
- **Produção & Mídia**: `audio_assets`, `voices`, `projects`, `transcriptions`, `jobs`

---

## 6. Gate, Licenças, Créditos e Variáveis de Ambiente

- **Papéis RBAC**: `superadmin` (dono; convida admin, seção superadmin, auditoria, kill-switch), `admin` (gestão e convite de operador/cliente), `operador` (produção e fila), `cliente` (consumo e projetos do workspace).
- **Licenças**: escopos `pessoal` e `comercial` aplicados no workspace, nos perfis da galeria e nos adaptadores de motor.
- **Variáveis de ambiente (somente nomes)**:
  - `APP_URL`, `SESSION_SECRET`, `R2_SIGNING_SECRET`, `R2_SIGNED_URL_TTL_SECONDS`, `ADMIN_BOOTSTRAP_PASSCODE`
  - `CHATTERBOX_API_URL`, `CHATTERBOX_API_KEY`, `CHATTERBOX_TIMEOUT_MS`
  - `GATE_AUTH_PROVIDER`, `EXTERNAL_GATE_INTROSPECT_URL`
  - `VITE_WHATSAPP_URL`
- Consulte [`README.md`](./README.md) para comandos passo a passo de execução local (`npm run dev`, `npm run test`, `npm run lint`, `npm run build`) e deploy na Cloudflare via Wrangler.

---

## 7. Fontes Citadas

- **Awwwards** — Direção visual e ritmo de micro-interações
- **21st.dev** — Qualidade e ergonomia de componentes
- **Pinterest / Dribbble / Behance** — Referência conceitual de consoles de áudio e timelines
- **Chatterbox (MIT)** — Motor aberto de síntese vocal atrás de adaptador HTTP externo
- **Cloudflare Developers Docs** — Pages, Workers/Functions, D1, R2, Queues, KV e Wrangler
- Detalhes completos em [`REFERENCIAS.md`](./REFERENCIAS.md).
