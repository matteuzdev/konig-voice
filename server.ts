import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CloudflareEnv } from './backend/env';
import { createPreviewRuntimeContext, handleApiRequest } from './backend/api/router';

/**
 * KONIG Voice — Bravo Labs
 * Servidor leve exclusivamente para Preview local / AI Studio (porta 3000).
 * Monta exatamente o mesmo roteador Web Standard Fetch (`backend/api/router.ts`)
 * usado nas Cloudflare Pages Functions, utilizando bindings Cloudflare em memória
 * (zero disco local, zero SQLite/PostgreSQL local, zero lock-in).
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const runtime = createPreviewRuntimeContext();

  const previewEnv: CloudflareEnv = {
    APP_ENV: isProduction ? 'production' : 'preview',
    APP_URL: process.env.APP_URL || `http://localhost:${PORT}`,
    GATE_AUTH_PROVIDER: process.env.GATE_AUTH_PROVIDER || 'local_d1_kv',
    EXTERNAL_GATE_INTROSPECT_URL: process.env.EXTERNAL_GATE_INTROSPECT_URL || '',
    SESSION_SECRET: process.env.SESSION_SECRET,
    R2_SIGNING_SECRET: process.env.R2_SIGNING_SECRET,
    R2_SIGNED_URL_TTL_SECONDS: process.env.R2_SIGNED_URL_TTL_SECONDS || '900',
    ADMIN_BOOTSTRAP_PASSCODE: process.env.ADMIN_BOOTSTRAP_PASSCODE,
    CHATTERBOX_API_URL: process.env.CHATTERBOX_API_URL || '',
    CHATTERBOX_API_KEY: process.env.CHATTERBOX_API_KEY || '',
    CHATTERBOX_TIMEOUT_MS: process.env.CHATTERBOX_TIMEOUT_MS || '30000',
  };

  // Ponte Express -> Web Standard Request/Response para /api/*
  app.use('/api', async (req, res) => {
    try {
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }

      let bodyBuffer: Buffer | undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
        }
        bodyBuffer = Buffer.concat(chunks);
      }

      const webRequest = new Request(fullUrl, {
        method: req.method,
        headers,
        body: bodyBuffer && bodyBuffer.length > 0 ? new Uint8Array(bodyBuffer) : undefined,
      });

      const webResponse = await handleApiRequest(webRequest, previewEnv, runtime);
      res.status(webResponse.status);
      webResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const outBuf = Buffer.from(await webResponse.arrayBuffer());
      res.send(outBuf);
    } catch (err) {
      console.error('Erro na rota /api:', err);
      res.status(500).json({ error: 'Erro interno ao processar requisição da API.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist não encontrado. Execute npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KONIG Voice — Bravo Labs rodando na porta ${PORT} (${runtime.mode})`);
  });
}

startServer();
