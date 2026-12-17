import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewRuntimeContext, handleApiRequest } from './router';
import type { CloudflareEnv } from '../env';

const TEST_ENV: CloudflareEnv = {
  APP_ENV: 'test',
  SESSION_SECRET: 'test-session-secret-konig-voice-32chars',
  R2_SIGNING_SECRET: 'test-r2-signing-secret-konig-voice-32ch',
  CHATTERBOX_API_URL: '',
};

async function apiJson(
  runtime: ReturnType<typeof createPreviewRuntimeContext>,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const req = new Request(`http://localhost:3000${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const res = await handleApiRequest(req, TEST_ENV, runtime);
  const data = await res.json();
  return { status: res.status, data };
}

test('protected routes reject unauthenticated callers', async () => {
  const runtime = createPreviewRuntimeContext();
  const res = await apiJson(runtime, '/api/dashboard');
  assert.equal(res.status, 401);
});

test('gate invite redemption, job enqueueing (awaiting_integration), and cancel credit refund', async () => {
  const runtime = createPreviewRuntimeContext();
  const ephemeralCode = 'TEST-INVITE-UNIT-01';
  await runtime.repo.createInviteLicense({
    id: 'inv_unit_test',
    code: ephemeralCode,
    label: 'Licença de Teste Unitário',
    licenseType: 'comercial',
    grantedRole: 'operador',
    creditGrant: 5000,
    maxUses: 5,
    usedCount: 0,
    status: 'active',
    expiresAt: null,
  });

  // Invite without consent fails
  const denied = await apiJson(runtime, '/api/gate/invite', {
    method: 'POST',
    body: { code: ephemeralCode, name: 'Teste', responsibleUseAccepted: false },
  });
  assert.equal(denied.status, 400);

  // Valid invite succeeds
  const auth = await apiJson(runtime, '/api/gate/invite', {
    method: 'POST',
    body: {
      code: ephemeralCode,
      name: 'Operador Teste',
      email: 'operador@example.com',
      responsibleUseAccepted: true,
    },
  });
  assert.equal(auth.status, 200);
  assert.ok(auth.data.token);
  const initialBalance = auth.data.credits.balance;

  // Enqueue job reserves credits and reports honest awaiting_integration when Chatterbox URL is empty
  const created = await apiJson(runtime, '/api/jobs', {
    method: 'POST',
    token: auth.data.token,
    body: {
      module: 'voice-design',
      title: 'Teste de síntese Chatterbox MIT',
      engineId: 'eng_chatterbox_mit',
      estimatedCredits: 90,
      payload: { prompt: 'Voz firme de estúdio' },
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.job.status, 'awaiting_integration');
  assert.equal(created.data.credits.balance, initialBalance - 90);

  // Cancel job refunds reserved credits
  const canceled = await apiJson(runtime, `/api/jobs/${created.data.job.id}/action`, {
    method: 'POST',
    token: auth.data.token,
    body: { action: 'cancel' },
  });
  assert.equal(canceled.status, 200);
  assert.equal(canceled.data.job.status, 'canceled');
  assert.equal(canceled.data.credits.balance, initialBalance);
});

test('signed R2 upload and download verifies HMAC signature and stores bytes', async () => {
  const runtime = createPreviewRuntimeContext();
  const demo = await apiJson(runtime, '/api/gate/demo', {
    method: 'POST',
    body: { responsibleUseAccepted: true },
  });
  assert.equal(demo.status, 200);

  const ticket = await apiJson(runtime, '/api/storage/upload-url', {
    method: 'POST',
    token: demo.data.token,
    body: { fileName: 'amostra.wav', mimeType: 'audio/wav', sizeBytes: 12, moduleOrigin: 'voice-clone' },
  });
  assert.equal(ticket.status, 200);
  assert.ok(ticket.data.uploadUrl.includes('sig='));

  const putRes = await handleApiRequest(
    new Request(`http://localhost:3000${ticket.data.uploadUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'audio/wav' },
      body: new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]),
    }),
    TEST_ENV,
    runtime
  );
  assert.equal(putRes.status, 200);

  const getRes = await handleApiRequest(
    new Request(`http://localhost:3000${ticket.data.downloadUrl}`, { method: 'GET' }),
    TEST_ENV,
    runtime
  );
  assert.equal(getRes.status, 200);
  const bytes = new Uint8Array(await getRes.arrayBuffer());
  assert.equal(bytes.byteLength, 8);
});
