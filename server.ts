import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
// Default to loopback so a personal local server isn't exposed on your LAN/Wi-Fi.
const HOST = process.env.HOST || '127.0.0.1';
const isProduction = process.env.NODE_ENV === 'production';

type AIProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'ollama';

interface ResolvedAIConfig {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

const VALID_PROVIDERS = new Set<AIProviderId>([
  'gemini',
  'openai',
  'anthropic',
  'openrouter',
  'ollama',
]);

const DEFAULT_MODELS: Record<AIProviderId, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-20250514',
  openrouter: 'google/gemini-2.5-flash',
  ollama: 'llama3.2',
};

const VALID_CATEGORIES = [
  'Achievements & Awards',
  'Events Hosted / Organized',
  'Certifications & Licenses',
  'Academic Records & Education',
  'Work Experience & Internships',
  'Projects & Publications',
  'Skills',
  'Volunteering',
  'Custom Personal Milestones',
] as const;

function sanitizeHeaderString(value: unknown, maxLen = 256): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateOllamaBaseUrl(rawUrl: string): string {
  const fallback = 'http://127.0.0.1:11434';
  if (!rawUrl) return fallback;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid Ollama Base URL. Use e.g. http://127.0.0.1:11434');
  }
  const allowedHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Ollama Base URL must use http:// or https://.');
  }
  if (!allowedHosts.has(parsed.hostname)) {
    throw new Error(
      'For security, Ollama Base URL is restricted to localhost / 127.0.0.1.'
    );
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function resolveAIConfig(req: express.Request): ResolvedAIConfig {
  const rawProvider = sanitizeHeaderString(req.headers['x-ai-provider'], 32).toLowerCase();
  const provider: AIProviderId = VALID_PROVIDERS.has(rawProvider as AIProviderId)
    ? (rawProvider as AIProviderId)
    : 'gemini';

  const rawModel = sanitizeHeaderString(req.headers['x-ai-model'], 120);
  const model = rawModel || DEFAULT_MODELS[provider];

  const headerKey = sanitizeHeaderString(req.headers['x-ai-api-key'], 512);
  const apiKey = headerKey || (provider === 'gemini' ? process.env.GEMINI_API_KEY || '' : '');

  const rawBaseUrl = sanitizeHeaderString(req.headers['x-ai-base-url'], 256);
  const baseUrl = provider === 'ollama' ? validateOllamaBaseUrl(rawBaseUrl) : undefined;

  if (provider !== 'ollama' && !apiKey) {
    throw new Error(
      `No API key configured for ${provider}. Open AI Settings in the header to add your key.`
    );
  }

  return { provider, model, apiKey, baseUrl };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) return fenceMatch[1].trim();
  return trimmed;
}

function redactErrorMessage(message: string, secret?: string): string {
  let out = message || 'AI provider request failed.';
  if (secret && secret.length >= 6) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out.slice(0, 400);
}

async function generateWithAI(params: {
  config: ResolvedAIConfig;
  systemInstruction: string;
  messages: ChatTurn[];
  jsonMode?: boolean;
  jsonHint?: string;
}): Promise<string> {
  const { config, systemInstruction, messages, jsonMode = false, jsonHint } = params;
  const fullSystem = jsonMode && jsonHint
    ? `${systemInstruction}\n\nRespond ONLY with valid JSON matching this structure (no markdown prose outside the JSON):\n${jsonHint}`
    : systemInstruction;

  if (config.provider === 'gemini') {
    const ai = new GoogleGenAI({ apiKey: config.apiKey });
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
    const response = await ai.models.generateContent({
      model: config.model,
      contents,
      config: {
        systemInstruction: fullSystem,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    });
    const text = response.text?.trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  }

  if (config.provider === 'openai' || config.provider === 'openrouter') {
    const endpoint =
      config.provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    };
    if (config.provider === 'openrouter') {
      headers['X-Title'] = 'Sacred Timeline';
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: fullSystem },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiErr = data?.error?.message || `HTTP ${res.status}`;
      throw new Error(`${config.provider} error: ${apiErr}`);
    }
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error(`${config.provider} returned an empty response.`);
    return text;
  }

  if (config.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 2048,
        system: fullSystem,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiErr = data?.error?.message || `HTTP ${res.status}`;
      throw new Error(`Anthropic error: ${apiErr}`);
    }
    const text = Array.isArray(data?.content)
      ? data.content
          .filter((b: any) => b?.type === 'text' && typeof b?.text === 'string')
          .map((b: any) => b.text)
          .join('\n')
          .trim()
      : '';
    if (!text) throw new Error('Anthropic returned an empty response.');
    return text;
  }

  // Ollama (local)
  const ollamaUrl = `${config.baseUrl || 'http://127.0.0.1:11434'}/api/chat`;
  const res = await fetch(ollamaUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      stream: false,
      ...(jsonMode ? { format: 'json' } : {}),
      messages: [
        { role: 'system', content: fullSystem },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Ollama error (HTTP ${res.status}). Is Ollama running locally?`);
  }
  const text = data?.message?.content?.trim();
  if (!text) throw new Error('Ollama returned an empty response.');
  return text;
}

function sendAiError(
  res: express.Response,
  err: unknown,
  fallbackMessage: string,
  secret?: string
) {
  const rawMessage = err instanceof Error ? err.message : fallbackMessage;
  const safeMessage = redactErrorMessage(rawMessage, secret);
  console.error('[Sacred Timeline AI Error]', safeMessage);

  if (/No API key configured|API_KEY_INVALID|Incorrect API key|invalid x-api-key|401|PERMISSION_DENIED/i.test(safeMessage)) {
    return res.status(401).json({
      error: safeMessage || 'API key is missing or invalid. Open AI Settings to check your key.',
    });
  }
  if (/RESOURCE_EXHAUSTED|rate limit|quota|429/i.test(safeMessage)) {
    return res.status(429).json({
      error: 'API rate limit or quota reached for the selected provider. Try again shortly or switch providers in AI Settings.',
    });
  }
  if (/Ollama Base URL|Invalid Ollama/i.test(safeMessage)) {
    return res.status(400).json({ error: safeMessage });
  }
  return res.status(502).json({ error: safeMessage });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasServerGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 0. Connection test for AI Settings modal
  app.post('/api/ai/test', async (req, res) => {
    let secret = '';
    try {
      const config = resolveAIConfig(req);
      secret = config.apiKey;
      const reply = await generateWithAI({
        config,
        systemInstruction: 'Reply concisely in one short sentence confirming the connection works.',
        messages: [{ role: 'user', content: 'Respond with: Connected.' }],
      });
      return res.json({ ok: true, provider: config.provider, model: config.model, reply });
    } catch (err) {
      return sendAiError(res, err, 'Could not connect to AI provider.', secret);
    }
  });

  // 1. Smart Paste Parser: Converts resume / LinkedIn / bio text into structured life records
  app.post('/api/ai/parse-life-text', async (req, res) => {
    let secret = '';
    try {
      const config = resolveAIConfig(req);
      secret = config.apiKey;
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || text.trim().length < 10) {
        return res.status(400).json({
          error: 'Please paste at least a short bio, resume excerpt, or profile text.',
        });
      }

      const raw = await generateWithAI({
        config,
        systemInstruction:
          'You extract chronological personal life archive records from resumes, LinkedIn profiles, bios, and personal notes. ' +
          'Return only factual records present in the input. Normalize dates to YYYY-MM-DD (use YYYY-01-01 if only year is known, or YYYY-MM-01 if only month/year is known). ' +
          `Each record category must be one of: ${VALID_CATEGORIES.join(' | ')}.`,
        messages: [
          {
            role: 'user',
            content: `Extract structured life records from this text:\n\n${text.slice(0, 18000)}`,
          },
        ],
        jsonMode: true,
        jsonHint:
          '{ "records": [{ "title": string, "category": string, "organization": string, "startDate": "YYYY-MM-DD", "endDate"?: "YYYY-MM-DD", "description": string, "impact"?: string, "link"?: string }] }',
      });

      const parsed = JSON.parse(extractJsonText(raw));
      const records = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.records)
          ? parsed.records
          : [];
      return res.json({ records });
    } catch (err) {
      return sendAiError(res, err, 'Could not parse pasted text with the selected AI provider.', secret);
    }
  });

  // 2. AI Short-Term Goal Suggestions based on life archive + Purpose + existing branches
  app.post('/api/ai/suggest-goals', async (req, res) => {
    let secret = '';
    try {
      const config = resolveAIConfig(req);
      secret = config.apiKey;
      const { lifeRecords, purpose, existingGoals, focusGoal, count = 4 } = req.body ?? {};
      if (!purpose || !purpose.title) {
        return res.status(400).json({
          error: 'Define your Purpose (Rank 1 goal) before requesting suggestions.',
        });
      }

      const safeCount = Math.min(Math.max(Number(count) || 4, 2), 6);
      const contextPayload = JSON.stringify({
        purpose: {
          title: purpose.title,
          description: purpose.description,
          targetDate: purpose.targetDate,
        },
        focusGoal: focusGoal
          ? {
              id: focusGoal.id,
              title: focusGoal.title,
              description: focusGoal.description,
              rank: focusGoal.rank,
            }
          : null,
        existingGoals: (Array.isArray(existingGoals) ? existingGoals : []).map((g: any) => ({
          id: g.id,
          title: g.title,
          parentId: g.parentId,
          mergeTargetId: g.mergeTargetId,
          description: g.description,
        })),
        lifeArchiveSummary: (Array.isArray(lifeRecords) ? lifeRecords : []).slice(0, 40).map((r: any) => ({
          title: r.title,
          category: r.category,
          organization: r.organization,
          date: r.startDate,
          impact: r.impact,
        })),
      });

      const raw = await generateWithAI({
        config,
        systemInstruction:
          'You are a pragmatic personal life strategist helping one ambitious individual build a branching goal roadmap leading to their ultimate Purpose. ' +
          'Analyze their existing accomplishments (where they stand now) and existing branches to spot concrete skill, credibility, portfolio, network, or execution gaps. ' +
          'Propose actionable, non-generic short-term goals that logically merge into their focusGoal (if provided) or directly into their Purpose/primary branch. ' +
          'Include 3-4 tiny unlockable micro-milestones per suggested goal.',
        messages: [
          {
            role: 'user',
            content:
              `Propose ${safeCount} distinct, high-leverage goals that bridge the gaps between the user's current life archive and their destination.\n` +
              (focusGoal
                ? `These should be child sub-branches directly expanding "${focusGoal.title}" and merging back into it.`
                : 'These should be practical short-term or mid-term goals feeding into the Purpose or existing primary branches.') +
              `\n\nContext JSON:\n${contextPayload}`,
          },
        ],
        jsonMode: true,
        jsonHint:
          '{ "suggestions": [{ "title": string, "description": string, "rationale": string, "targetDate": "YYYY-MM-DD", "suggestedParentId"?: string, "milestones": string[] }] }',
      });

      const parsed = JSON.parse(extractJsonText(raw));
      const suggestions = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.suggestions)
          ? parsed.suggestions
          : [];
      return res.json({ suggestions });
    } catch (err) {
      return sendAiError(res, err, 'Could not generate goal suggestions.', secret);
    }
  });

  // 3. AI Merge Suggestion for an orphaned / unmerged branch
  app.post('/api/ai/merge-orphan', async (req, res) => {
    let secret = '';
    try {
      const config = resolveAIConfig(req);
      secret = config.apiKey;
      const { orphanGoal, purpose, existingGoals } = req.body ?? {};
      if (!orphanGoal || !purpose) {
        return res.status(400).json({ error: 'Missing orphan goal or purpose data.' });
      }

      const candidates = (Array.isArray(existingGoals) ? existingGoals : [])
        .filter((g: any) => g.id !== orphanGoal.id)
        .map((g: any) => ({ id: g.id, title: g.title, description: g.description }));

      const raw = await generateWithAI({
        config,
        systemInstruction:
          'You connect stray or unmerged goal branches back into a unified life roadmap toward the user’s Purpose. ' +
          'Choose the single best target goal ID from candidates (or the Purpose ID) and explain clearly how this branch reinforces that destination, plus 2 bridging micro-milestones.',
        messages: [
          {
            role: 'user',
            content: JSON.stringify({
              orphanGoal,
              purpose: { id: purpose.id, title: purpose.title, description: purpose.description },
              candidates,
            }),
          },
        ],
        jsonMode: true,
        jsonHint:
          '{ "recommendedTargetId": string, "explanation": string, "bridgingMilestones": string[] }',
      });

      const parsed = JSON.parse(extractJsonText(raw));
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, err, 'Could not analyze branch merge path.', secret);
    }
  });

  // 4. Interactive Decision & Strategy Chat inside Expanded Goal Workspace
  app.post('/api/ai/goal-chat', async (req, res) => {
    let secret = '';
    try {
      const config = resolveAIConfig(req);
      secret = config.apiKey;
      const { goal, purpose, lifeRecords, siblingGoals, messages, userMessage } = req.body ?? {};
      if (!goal || !userMessage || typeof userMessage !== 'string') {
        return res.status(400).json({ error: 'Goal context and user message are required.' });
      }

      const systemInstruction =
        'You are the user’s private strategic decision advisor embedded inside their Sacred Timeline desktop workspace. ' +
        'You have full awareness of their Life Archive (past accomplishments), their ultimate Purpose (Rank 1), and the exact goal branch currently open. ' +
        'Give sharp, practical, honest counsel: pros/cons, opportunity-cost trade-offs, concrete next actions, and sequencing advice tailored to their background. ' +
        'Avoid generic fluff or pep-talk clichés. Keep answers well-structured with crisp paragraphs or short bullets.\n\n' +
        `PURPOSE (Rank 1): ${purpose?.title || 'Unset'} — ${purpose?.description || ''}\n` +
        `ACTIVE GOAL: ${goal.title} (Target: ${goal.targetDate || 'TBD'})\n` +
        `ACTIVE GOAL NOTES: ${goal.description || ''} ${goal.notes || ''}\n` +
        `MILESTONES: ${(goal.milestones || []).map((m: any) => `[${m.completed ? 'x' : ' '}] ${m.title}`).join('; ') || 'None yet'}\n` +
        `RELATED GOALS: ${(siblingGoals || []).slice(0, 12).map((g: any) => g.title).join(', ')}\n` +
        `LIFE ARCHIVE HIGHLIGHTS: ${(lifeRecords || []).slice(0, 20).map((r: any) => `${r.title} (${r.category}, ${r.startDate})`).join('; ')}`;

      const turns: ChatTurn[] = [];
      for (const msg of (Array.isArray(messages) ? messages : []).slice(-16)) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          turns.push({ role: msg.role, content: String(msg.content) });
        }
      }
      turns.push({ role: 'user', content: userMessage });

      const reply = await generateWithAI({
        config,
        systemInstruction,
        messages: turns,
      });

      return res.json({ reply });
    } catch (err) {
      return sendAiError(res, err, 'Could not get a strategy response from the AI provider.', secret);
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          return next();
        }
        const patched = result.code
          .replace('console.debug("[vite] connecting...");', '')
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            /createConnection:\s*\(\)\s*=>\s*new WebSocket\([^)]*\)/g,
            'createConnection: () => { throw new Error("HMR disabled"); }'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        return res.status(200).send(patched);
      } catch (err) {
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Sacred Timeline listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
