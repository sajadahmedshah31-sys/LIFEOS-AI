import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Parse JSON with a strict 256kb payload limit to prevent memory exhaustion
app.use(express.json({ limit: '256kb' }));

// Trust proxy headers for Cloud Run / reverse proxies
app.set('trust proxy', 1);

// Helper to determine client IP address safely without trusting unvalidated client-injected headers
function getClientIp(req: express.Request): string {
  if (isProduction && typeof req.headers['x-forwarded-for'] === 'string') {
    const hops = req.headers['x-forwarded-for'].split(',').map((p) => p.trim());
    if (hops.length > 0 && hops[hops.length - 1]) {
      return hops[hops.length - 1];
    }
  }
  let ip = req.socket.remoteAddress || req.ip || '127.0.0.1';
  if (ip.startsWith('::ffff:')) {
    ip = ip.substring(7);
  }
  return ip;
}

// In-Memory Rate Limiting per IP
interface RateLimitRecord {
  count: number;
  resetTime: number;
}
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 20; // 20 requests/min per IP
const ipRateLimitStore = new Map<string, RateLimitRecord>();

// Concurrency guard: timestamped map to prevent duplicate spam while avoiding stale deadlocks
const activeStreamsPerIp = new Map<string, number>();

// Adaptive model health circuit breaker to route around transient Google cluster spikes with zero user delay
const modelFailureCooldown = new Map<string, number>();
const COOLDOWN_DURATION_MS = 60 * 1000; // 60s cooldown for failing models

function getPrioritizedModels(): string[] {
  const now = Date.now();
  const baseCandidates = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

  // Skip models currently in cooldown to avoid waiting for known-unavailable models
  const available = baseCandidates.filter((m) => {
    const cooldownUntil = modelFailureCooldown.get(m);
    return !cooldownUntil || now >= cooldownUntil;
  });

  // If all models are temporarily in cooldown, try the one whose cooldown expires earliest
  if (available.length === 0) {
    return [...baseCandidates].sort((a, b) => {
      const aCool = modelFailureCooldown.get(a) || 0;
      const bCool = modelFailureCooldown.get(b) || 0;
      return aCool - bCool;
    });
  }

  return available;
}

// Periodic cleanup of expired rate limit and stream locks every 2 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of ipRateLimitStore.entries()) {
    if (now > record.resetTime) {
      ipRateLimitStore.delete(ip);
    }
  }
  for (const [ip, startTime] of activeStreamsPerIp.entries()) {
    if (now - startTime > 45000) {
      activeStreamsPerIp.delete(ip);
    }
  }
  for (const [model, cooldownTime] of modelFailureCooldown.entries()) {
    if (now > cooldownTime) {
      modelFailureCooldown.delete(model);
    }
  }
}, 2 * 60 * 1000);

// Diagnostic Health Endpoint
app.get('/api/health', (req, res) => {
  const rawKey = process.env.GEMINI_API_KEY;
  const hasKey = Boolean(rawKey && rawKey.trim() !== '' && rawKey !== 'MY_GEMINI_API_KEY');
  const prioritized = getPrioritizedModels();
  res.json({
    status: 'ok',
    hasApiKey: hasKey,
    model: prioritized[0] || 'gemini-3.5-flash-lite',
    rateLimiting: {
      windowSeconds: RATE_LIMIT_WINDOW_MS / 1000,
      maxRequests: MAX_REQUESTS_PER_WINDOW,
      scope: 'In-Memory IP Bucket (Stateless)',
    },
  });
});

// Secure Streaming AI Chat Proxy Endpoint with Hardened Controls & Phase 7D Diagnostics
app.post('/api/ai/chat', async (req, res) => {
  const tExpressRecv = performance.now();
  const reqId = (req.headers['x-request-id'] as string) || `req-${Math.random().toString(36).slice(2, 9)}`;
  const clientIp = getClientIp(req);
  const rawKey = process.env.GEMINI_API_KEY;
  const hasKey = Boolean(rawKey && rawKey.trim() !== '' && rawKey !== 'MY_GEMINI_API_KEY');

  // 1. Verify API Key Presence
  if (!hasKey) {
    res.status(503).json({
      error: 'MISSING_API_KEY',
      message:
        'The Gemini API Key is not configured in the server environment. Please configure GEMINI_API_KEY in Google AI Studio Secrets to enable live AI responses.',
    });
    return;
  }

  // 2. Enforce In-Flight Concurrency Lock (prevents accidental double-clicks & spam)
  const now = Date.now();
  const activeStreamStart = activeStreamsPerIp.get(clientIp);
  if (activeStreamStart && now - activeStreamStart < 45000) {
    res.status(429).json({
      error: 'CONCURRENT_REQUEST_LIMIT',
      message:
        'An AI generation is already currently active from your session. Please wait for it to complete or halt it before starting a new request.',
    });
    return;
  }

  // 3. Sliding Window Rate Limiting per IP
  let rateRecord = ipRateLimitStore.get(clientIp);

  if (!rateRecord || now > rateRecord.resetTime) {
    rateRecord = { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS };
    ipRateLimitStore.set(clientIp, rateRecord);
  } else {
    rateRecord.count += 1;
    if (rateRecord.count > MAX_REQUESTS_PER_WINDOW) {
      const retryAfterSec = Math.ceil((rateRecord.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSec.toString());
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: `Too many requests. Please wait ${retryAfterSec} seconds before sending another AI request.`,
        retryAfter: retryAfterSec,
      });
      return;
    }
  }

  // 4. Validate and Sanitize Request Payload
  const { messages, systemInstruction } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'The request body must contain a non-empty messages array.',
    });
    return;
  }

  if (messages.length > 50) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'Conversation history exceeds the maximum limit of 50 messages.',
    });
    return;
  }

  let totalCharCount = 0;
  const MAX_CHAR_PER_MSG = 10000;
  const MAX_TOTAL_CHARS = 25000;

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!m || typeof m !== 'object') {
      res.status(400).json({
        error: 'INVALID_REQUEST',
        message: `Message item at index ${i} is not a valid object.`,
      });
      return;
    }

    const text = (m.text || m.content || '').trim();
    if (typeof text !== 'string') {
      res.status(400).json({
        error: 'INVALID_REQUEST',
        message: `Message text at index ${i} must be a string.`,
      });
      return;
    }

    if (text.length > MAX_CHAR_PER_MSG) {
      res.status(400).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: `Message at index ${i} exceeds the ${MAX_CHAR_PER_MSG} character limit.`,
      });
      return;
    }

    totalCharCount += text.length;
  }

  if (totalCharCount > MAX_TOTAL_CHARS) {
    res.status(400).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: `Total prompt content (${totalCharCount} characters) exceeds the maximum allowed limit of ${MAX_TOTAL_CHARS} characters.`,
    });
    return;
  }

  if (systemInstruction && typeof systemInstruction === 'string' && systemInstruction.length > 2500) {
    res.status(400).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: 'System instruction exceeds the 2,500 character limit.',
    });
    return;
  }

  // 5. Establish Stream & Manage Lifecycle
  activeStreamsPerIp.set(clientIp, Date.now());
  let isClientConnected = true;

  const releaseConcurrencyLock = () => {
    activeStreamsPerIp.delete(clientIp);
  };

  res.on('close', () => {
    if (!res.writableFinished) {
      isClientConnected = false;
    }
    releaseConcurrencyLock();
  });
  res.on('finish', releaseConcurrencyLock);

  // Send SSE response headers immediately to establish connection
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('X-Request-Id', reqId);
  if (typeof (res as express.Response & { flushHeaders?: () => void }).flushHeaders === 'function') {
    (res as express.Response & { flushHeaders?: () => void }).flushHeaders();
  }

  // Timeout guard (60 seconds maximum stream lifetime)
  const streamTimeout = setTimeout(() => {
    if (isClientConnected && !res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: 'STREAM_TIMEOUT', message: 'The AI generation timed out after 60 seconds.' })}\n\n`);
      res.end();
    }
    releaseConcurrencyLock();
  }, 60000);

  let activeModel = 'unknown';

  try {
    const ai = new GoogleGenAI({ apiKey: rawKey });

    const contents = messages.map((m: { role: string; content?: string; text?: string }) => ({
      role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
      parts: [{ text: (m.text || m.content || '').trim() }],
    }));

    const config = {
      systemInstruction:
        (typeof systemInstruction === 'string' && systemInstruction.trim()) ||
        'You are LIFEOS AI, an intelligent, calm, disciplined, and practical everyday life assistant. ' +
          'Help users structure their thinking, break down challenges, organize tasks, draft clear communications, ' +
          'and maintain clarity. Format responses with clean Markdown, bullet points, and high legibility. ' +
          'Never claim professional medical, legal, or financial liability.',
    };

    // Resilient Multi-Model Fallback Chain for capacity spikes
    const MODEL_CANDIDATES = getPrioritizedModels();
    let responseStream = null;
    let lastError: unknown = null;
    let tGeminiInit = 0;
    let tStreamReady = 0;

    for (let i = 0; i < MODEL_CANDIDATES.length; i++) {
      const candidateModel = MODEL_CANDIDATES[i];
      activeModel = candidateModel;
      const thinkingLevel =
        candidateModel === 'gemini-3.8-flash'
          ? ThinkingLevel.LOW
          : ThinkingLevel.MINIMAL;

      try {
        tGeminiInit = performance.now();
        responseStream = await ai.models.generateContentStream({
          model: candidateModel,
          contents,
          config: {
            ...config,
            thinkingConfig: { thinkingLevel },
          },
        });
        tStreamReady = performance.now();
        // Clear any previous failure cooldown on success
        modelFailureCooldown.delete(candidateModel);
        break;
      } catch (err: unknown) {
        lastError = err;
        const errLower = err instanceof Error ? err.message.toLowerCase() : '';
        const isTransient =
          errLower.includes('503') ||
          errLower.includes('unavailable') ||
          errLower.includes('overloaded') ||
          errLower.includes('econnreset') ||
          errLower.includes('resource_exhausted') ||
          errLower.includes('429');

        if (isTransient) {
          modelFailureCooldown.set(candidateModel, Date.now() + COOLDOWN_DURATION_MS);
          if (i < MODEL_CANDIDATES.length - 1) {
            console.warn(`[AI Proxy Notice] Model ${candidateModel} busy, failing over to ${MODEL_CANDIDATES[i + 1]}`);
            await new Promise((resolve) => setTimeout(resolve, 400));
            continue;
          }
        }
        throw err;
      }
    }

    if (!responseStream) {
      throw lastError || new Error('All AI models temporarily busy');
    }

    if (!isClientConnected) {
      clearTimeout(streamTimeout);
      releaseConcurrencyLock();
      return;
    }

    const flushableRes = res as express.Response & { flush?: () => void };
    let tUpstreamFirstChunk: number | null = null;
    let tDownstreamFirstChunk: number | null = null;
    let chunkCount = 0;

    for await (const chunk of responseStream) {
      if (!isClientConnected) {
        break;
      }
      chunkCount++;
      if (tUpstreamFirstChunk === null) {
        tUpstreamFirstChunk = performance.now();
      }

      const text = chunk.text;
      if (text) {
        if (tDownstreamFirstChunk === null) {
          tDownstreamFirstChunk = performance.now();
          // Send non-sensitive diagnostic timing metadata to downstream consumer
          res.write(
            `data: ${JSON.stringify({
              _diag: {
                reqId,
                model: activeModel,
                expressRecvToInitMs: Math.round(tGeminiInit - tExpressRecv),
                streamReadyWaitMs: Math.round(tStreamReady - tGeminiInit),
                upstreamTTFTMs: Math.round(tUpstreamFirstChunk - tGeminiInit),
                proxyLatencyMs: Math.round(tDownstreamFirstChunk - tUpstreamFirstChunk),
              },
            })}\n\n`
          );
        }

        res.write(`data: ${JSON.stringify({ text })}\n\n`);
        if (typeof flushableRes.flush === 'function') {
          flushableRes.flush();
        }
      }
    }

    const tStreamDone = performance.now();
    console.log(
      `[DIAG:${reqId}] model=${activeModel} expressRecvToInit=${Math.round(tGeminiInit - tExpressRecv)}ms streamReadyWait=${Math.round(tStreamReady - tGeminiInit)}ms upstreamTTFT=${Math.round((tUpstreamFirstChunk || tStreamDone) - tGeminiInit)}ms totalServerTime=${Math.round(tStreamDone - tExpressRecv)}ms chunks=${chunkCount}`
    );

    if (isClientConnected) {
      res.write('data: [DONE]\n\n');
      if (typeof flushableRes.flush === 'function') {
        flushableRes.flush();
      }
      res.end();
    }
  } catch (err: unknown) {
    const rawError = err instanceof Error ? err.message : 'Unknown generation error';

    // Sanitize error messages: never leak keys, internal URLs, or credentials
    let userFacingMessage = 'The AI service encountered an error while processing your request.';
    let errorCode = 'API_ERROR';
    let statusCode = 500;

    const lower = rawError.toLowerCase();
    if (lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('429')) {
      userFacingMessage = 'AI service capacity reached. Please wait a brief moment before submitting your next prompt.';
      errorCode = 'PROVIDER_QUOTA_EXCEEDED';
      statusCode = 429;
    } else if (lower.includes('unavailable') || lower.includes('503') || lower.includes('overloaded')) {
      userFacingMessage = 'The AI model service is temporarily experiencing high demand. Please click Retry in a few seconds.';
      errorCode = 'PROVIDER_UNAVAILABLE';
      statusCode = 503;
    } else if (lower.includes('invalid argument') || lower.includes('bad request')) {
      userFacingMessage = 'The request parameters were invalid for the AI model.';
      errorCode = 'INVALID_MODEL_ARGUMENT';
      statusCode = 400;
    }

    console.warn(`[AI Proxy Notice] IP: ${clientIp.substring(0, 8)}... Code: ${errorCode} Model: ${activeModel}`);

    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: errorCode, message: userFacingMessage })}\n\n`);
      res.end();
    } else {
      res.status(statusCode).json({
        error: errorCode,
        message: userFacingMessage,
      });
    }
  } finally {
    clearTimeout(streamTimeout);
    releaseConcurrencyLock();
  }
});

// Vite Integration (dev middleware mode vs production static)
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distPath, 'index.html');

    app.use(express.static(distPath));

    app.get('*', (req, res) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'API endpoint not found' });
      }
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Application build in progress. Please refresh in a moment.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFEOS AI server is listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
