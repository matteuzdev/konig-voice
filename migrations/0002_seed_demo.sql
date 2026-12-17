-- ============================================================================
-- KONIG Voice — Bravo Labs
-- Migration 0002 (OPCIONAL): Dados de demonstração sem credenciais utilizáveis.
-- NÃO é obrigatório aplicar em produção. Nenhum código de convite ativo é
-- pré-cadastrado por padrão por segurança.
-- ============================================================================

INSERT OR IGNORE INTO workspaces (id, name, license_type, status, monthly_credit_limit, created_at)
VALUES ('ws_bravo_demo', 'Estúdio Demonstração — Bravo Labs', 'comercial', 'active', 25000, '2026-12-01T10:00:00.000Z');

-- Exemplo comentado para cadastro manual de convite/licença pelo administrador:
-- Substitua 'DEFINA_SEU_CODIGO_DE_CONVITE' pelo código gerado pela sua operação.
-- INSERT INTO invite_licenses (id, code, label, license_type, granted_role, credit_grant, max_uses, used_count, status, expires_at, created_at)
-- VALUES ('inv_custom_1', 'DEFINA_SEU_CODIGO_DE_CONVITE', 'Licença Comercial', 'comercial', 'operador', 10000, 10, 0, 'active', '2027-12-31T23:59:59.000Z', '2026-12-01T10:00:00.000Z');

INSERT OR IGNORE INTO engines (id, code, name, category, license_model, license_scope, adapter_type, capabilities_json, credit_cost_per_unit, unit_label, status, notes)
VALUES
  (
    'eng_chatterbox_mit',
    'chatterbox-mit-http',
    'Chatterbox (Licença MIT)',
    'Síntese e Clonagem Comercial',
    'MIT Open Source — GPU Externa',
    'ambas',
    'http_inference_chatterbox',
    '["clone_voz","design_voz","historias","audiobook","controle_emocao"]',
    45,
    'minuto de áudio',
    'awaiting_integration',
    'Adaptador HTTP pronto para serviço de GPU externo via CHATTERBOX_API_URL e CHATTERBOX_API_KEY.'
  ),
  (
    'eng_dublagem_pipeline',
    'konig-dub-pipeline',
    'Pipeline de Dublagem & Sincronia',
    'Dublagem Multilíngue',
    'Licença Interna de Estúdio',
    'comercial',
    'http_inference_dubbing',
    '["dublagem","sincronia_labial","legendas","multi_locutor"]',
    90,
    'minuto de vídeo',
    'awaiting_integration',
    'Orquestra separação de trilhas, tradução alinhada por locutor e renderização vocal externa.'
  ),
  (
    'eng_transcricao_diarizacao',
    'konig-asr-diarize',
    'Motor de Transcrição & Diarização',
    'Reconhecimento de Fala',
    'Licença Interna de Estúdio',
    'ambas',
    'http_inference_asr',
    '["transcricao","diarizacao","timestamps","confianca_palavra"]',
    15,
    'minuto de áudio',
    'awaiting_integration',
    'Extração de falas por locutor com marcação de tempo e nível de confiança para SRT/VTT/TXT/DOCX.'
  ),
  (
    'eng_dsp_ferramentas',
    'konig-dsp-chain',
    'Cadeia DSP de Pré e Pós-Produção',
    'Processamento de Áudio',
    'Licença Interna de Estúdio',
    'ambas',
    'http_inference_dsp',
    '["loudness_lufs","reducao_ruido","corte_silencio","pitch_velocidade","conversao_formato"]',
    10,
    'arquivo processado',
    'awaiting_integration',
    'Normalização integrada (-14/-16 LUFS), remoção de ruído estacionário e conversão WAV/MP3/FLAC/OGG.'
  );

INSERT OR IGNORE INTO credit_ledger (id, workspace_id, user_id, job_id, entry_type, amount, balance_after, reason, created_at)
VALUES
  ('led_demo_1', 'ws_bravo_demo', NULL, NULL, 'grant', 25000, 25000, 'Dotação inicial de demonstração do workspace', '2026-12-01T10:00:00.000Z'),
  ('led_demo_2', 'ws_bravo_demo', NULL, 'job_demo_1', 'debit', -320, 24680, 'Demo — Renderização de prévia de capítulo (Audiobook)', '2026-12-12T14:20:00.000Z'),
  ('led_demo_3', 'ws_bravo_demo', NULL, 'job_demo_2', 'reserve', -180, 24500, 'Demo — Reserva para job de dublagem aguardando integração GPU', '2026-12-15T18:10:00.000Z');
