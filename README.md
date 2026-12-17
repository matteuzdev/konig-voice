# KONIG Voice — Bravo Labs

Estúdio de voz profissional em português brasileiro da **KONIG / Bravo Labs**, projetado nativamente para **Cloudflare** (Pages, Pages Functions / Workers, D1, R2, Queues e KV) com adaptador HTTP dedicado para o motor comercial **Chatterbox (licença MIT)** em serviço externo de GPU.

---

## 1. Arquitetura Geral

- **Front-End SPA (`src/`)**: React 19 + TypeScript + Tailwind CSS v4, pronto para deploy em **Cloudflare Pages** (`dist/`).
- **API Core em Web Standard Fetch (`backend/api/router.ts`)**: Roteador HTTP 100% compatível com Workers (`Request` / `Response` / `Web Crypto API`), compartilhado entre:
  - **Produção Cloudflare**: `functions/api/[[path]].ts` (Pages Functions) + `worker/queue-consumer.ts` (Consumidor de Cloudflare Queues).
  - **Preview / Desenvolvimento no AI Studio**: `server.ts` (Express + Vite middleware na porta `3000`) utilizando bindings Cloudflare em memória (`createPreviewRuntimeContext`), sem SQLite local, PostgreSQL local, disco local, S3 ou GCS.
- **Persistência (`migrations/` & `backend/repository/studioRepository.ts`)**:
  - `migrations/0001_initial_schema.sql`: schema relacional completo para **Cloudflare D1** (`users`, `workspaces`, `workspace_members`, `invite_licenses`, `access_requests`, `voice_consents`, `engines`, `audio_assets`, `voices`, `projects`, `transcriptions`, `jobs`, `credit_ledger`).
  - `migrations/0002_seed_demo.sql`: seeds de **demonstração** claramente marcados (`is_demo = 1`) — opcionais.
- **Armazenamento de Áudio (`backend/adapters/r2Storage.ts`)**: Cloudflare **R2** (`AUDIO_BUCKET`) com URLs assinadas HMAC-SHA256 de curta validade emitidas pelo Worker (`POST /api/storage/upload-url`, `PUT/GET /api/storage/object`).
- **Sessões e Gate (`backend/adapters/gateAuth.ts`)**: Cloudflare **KV** (`SESSION_KV`) com tokens `Authorization: Bearer` mantidos exclusivamente em memória na SPA, hash `PBKDF2-SHA256` (100.000 iterações) e papéis RBAC (`admin`, `operador`, `cliente`).
- **Fila e Motor de Voz (`backend/adapters/chatterboxAdapter.ts`)**: Cloudflare **Queues** (`VOICE_JOBS_QUEUE`) + adaptador HTTP para **Chatterbox (MIT)** em GPU externa. Quando `CHATTERBOX_API_URL` não está configurado, o sistema nunca simula áudio falso: jobs entram de forma transparente em `awaiting_integration` com reserva e estorno auditáveis no ledger de créditos.

---

## 2. Como Rodar Localmente (Preview)

```bash
npm install
npm run test     # Testes unitários de lógica compartilhada e API
npm run lint     # Verificação de tipos TypeScript
npm run build    # Build de produção do front-end (dist/)
npm run dev      # Inicia o Preview completo (front + API) na porta 3000
```

Códigos de convite de demonstração pré-carregados no ambiente de preview:
- `KONIG-BRAVO-2026` (licença comercial · papel `operador`)
- `KONIG-STUDIO-TEST` (licença pessoal · papel `cliente`)

---

## 3. Deploy na Plataforma Cloudflare (Bravo Labs)

1. **Criar os recursos via Wrangler**:
   ```bash
   wrangler d1 create konig-voice-db
   wrangler r2 bucket create konig-voice-audio
   wrangler kv namespace create SESSION_KV
   wrangler queues create konig-voice-jobs
   ```
2. **Atualizar `wrangler.toml`** com os IDs retornados de `database_id` (D1) e `id` (KV).
3. **Aplicar migrations no Cloudflare D1**:
   ```bash
   wrangler d1 migrations apply konig-voice-db --remote
   ```
4. **Configurar segredos exclusivamente via Wrangler** (nunca versionar no código):
   ```bash
   wrangler secret put SESSION_SECRET
   wrangler secret put R2_SIGNING_SECRET
   wrangler secret put CHATTERBOX_API_KEY
   wrangler secret put ADMIN_BOOTSTRAP_PASSCODE
   ```
5. **Configurar variáveis públicas/não sensíveis** no painel do Cloudflare Pages ou `wrangler.toml`:
   - `CHATTERBOX_API_URL`: URL HTTPS do serviço de GPU Chatterbox (MIT).
   - `VITE_WHATSAPP_URL`: link oficial `https://wa.me/...` para o botão flutuante circular de WhatsApp.
6. **Publicar front + Pages Functions**:
   ```bash
   npm run build
   wrangler pages deploy dist --project-name=konig-voice
   ```
7. **Publicar Worker consumidor da fila** (`worker/queue-consumer.ts`) vinculado à fila `konig-voice-jobs` e ao banco `DB`.

---

## 4. Pontos de Integração para o Gate da Casa (Handoff — Lester)

1. **Troca / acoplamento do Gate corporativo (`backend/adapters/gateAuth.ts`)**:
   - A interface `GateAuthProvider` (`createSession`, `verifyBearerToken`, `revokeBearerToken`) isola toda a autenticação.
   - Para integrar Cloudflare Access, JWT corporativo ou o Gate próprio da Bravo Labs, implemente um novo provedor lendo `EXTERNAL_GATE_INTROSPECT_URL` quando `GATE_AUTH_PROVIDER="external_gate_jwt"`.
   - As rotas em `backend/api/router.ts` já recebem `session.user` com `role` (`admin | operador | cliente`), `workspaceId` e `licenseType`.
2. **Conexão do Serviço de GPU Chatterbox MIT (`backend/adapters/chatterboxAdapter.ts`)**:
   - Ajuste o contrato de payload em `ChatterboxHttpAdapter.dispatchJob()` (`/v1/jobs` ou `/v1/tts`) conforme a rota publicada no container GPU da casa.
   - Ao concluir um job assíncrono na GPU, publique um webhook autenticado no Worker para atualizar `jobs.status = 'done'`, salvar a chave do áudio gerado em `AUDIO_BUCKET` (R2) e converter a reserva do `credit_ledger` em `debit`.
3. **Botão WhatsApp (`src/components/common/WhatsAppFab.tsx`)**:
   - Nenhum número foi embutido no código. Defina `VITE_WHATSAPP_URL` no Cloudflare Pages para ativar o redirecionamento oficial.
4. **Referências de Direção e Arquitetura**:
   - Consulte `REFERENCIAS.md` para as referências visuais, de componentes e de clareza comercial adotadas.
