import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sendAiError(res: express.Response, err: unknown, fallbackMessage: string) {
  console.error('[Sacred Timeline AI Error]', err);
  const message = err instanceof Error ? err.message : fallbackMessage;
  if (/API_KEY_INVALID|PERMISSION_DENIED|not configured/i.test(message)) {
    return res.status(401).json({
      error: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    });
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
    return res.status(429).json({
      error: 'Gemini API rate limit or quota reached. Please try again shortly or upgrade your key in Settings > Secrets.',
    });
  }
  return res.status(502).json({ error: message || fallbackMessage });
}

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Smart Paste Parser: Converts resume / LinkedIn / bio text into structured life records
  app.post('/api/ai/parse-life-text', async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || text.trim().length < 10) {
        return res.status(400).json({ error: 'Please paste at least a short bio, resume excerpt, or profile text.' });
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You extract chronological personal life archive records from resumes, LinkedIn profiles, bios, and personal notes. ' +
          'Return only factual records present in the input. Normalize dates to YYYY-MM-DD (use YYYY-01-01 if only year is known, or YYYY-MM-01 if only month/year is known). ' +
          'Pick the closest valid category from the schema enum.',
        input: `Extract structured life records from this text:\n\n${text.slice(0, 18000)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                category: { type: 'string', enum: [...VALID_CATEGORIES] },
                organization: { type: 'string' },
                startDate: { type: 'string' },
                endDate: { type: 'string' },
                description: { type: 'string' },
                impact: { type: 'string' },
                link: { type: 'string' },
              },
              required: ['title', 'category', 'organization', 'startDate', 'description'],
            },
          },
        },
      });

      const raw = interaction.output_text?.trim() || '[]';
      const records = JSON.parse(raw);
      return res.json({ records: Array.isArray(records) ? records : [] });
    } catch (err) {
      return sendAiError(res, err, 'Could not parse pasted text with Gemini.');
    }
  });

  // 2. AI Short-Term Goal Suggestions based on life archive + Purpose + existing branches
  app.post('/api/ai/suggest-goals', async (req, res) => {
    try {
      const { lifeRecords, purpose, existingGoals, focusGoal, count = 4 } = req.body ?? {};
      if (!purpose || !purpose.title) {
        return res.status(400).json({ error: 'Define your Purpose (Rank 1 goal) before requesting suggestions.' });
      }

      const safeCount = Math.min(Math.max(Number(count) || 4, 2), 6);
      const ai = getGeminiClient();

      const contextPayload = JSON.stringify({
        purpose: { title: purpose.title, description: purpose.description, targetDate: purpose.targetDate },
        focusGoal: focusGoal
          ? { id: focusGoal.id, title: focusGoal.title, description: focusGoal.description, rank: focusGoal.rank }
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

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a pragmatic personal life strategist helping one ambitious individual build a branching goal roadmap leading to their ultimate Purpose. ' +
          'Analyze their existing accomplishments (where they stand now) and existing branches to spot concrete skill, credibility, portfolio, network, or execution gaps. ' +
          'Propose actionable, non-generic short-term goals that logically merge into their focusGoal (if provided) or directly into their Purpose/primary branch. ' +
          'Include 3-4 tiny unlockable micro-milestones per suggested goal.',
        input:
          `Propose ${safeCount} distinct, high-leverage goals that bridge the gaps between the user's current life archive and their destination.\n` +
          (focusGoal
            ? `These should be child sub-branches directly expanding "${focusGoal.title}" and merging back into it.`
            : 'These should be practical short-term or mid-term goals feeding into the Purpose or existing primary branches.') +
          `\n\nContext JSON:\n${contextPayload}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                rationale: { type: 'string' },
                targetDate: { type: 'string' },
                suggestedParentId: { type: 'string' },
                milestones: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['title', 'description', 'rationale', 'targetDate', 'milestones'],
            },
          },
        },
      });

      const raw = interaction.output_text?.trim() || '[]';
      const suggestions = JSON.parse(raw);
      return res.json({ suggestions: Array.isArray(suggestions) ? suggestions : [] });
    } catch (err) {
      return sendAiError(res, err, 'Could not generate goal suggestions.');
    }
  });

  // 3. AI Merge Suggestion for an orphaned / unmerged branch
  app.post('/api/ai/merge-orphan', async (req, res) => {
    try {
      const { orphanGoal, purpose, existingGoals } = req.body ?? {};
      if (!orphanGoal || !purpose) {
        return res.status(400).json({ error: 'Missing orphan goal or purpose data.' });
      }

      const candidates = (Array.isArray(existingGoals) ? existingGoals : [])
        .filter((g: any) => g.id !== orphanGoal.id)
        .map((g: any) => ({ id: g.id, title: g.title, description: g.description }));

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You connect stray or unmerged goal branches back into a unified life roadmap toward the user’s Purpose. ' +
          'Choose the single best target goal ID from candidates (or the Purpose ID) and explain clearly how this branch reinforces that destination, plus 2 bridging micro-milestones.',
        input: JSON.stringify({ orphanGoal, purpose: { id: purpose.id, title: purpose.title, description: purpose.description }, candidates }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              recommendedTargetId: { type: 'string' },
              explanation: { type: 'string' },
              bridgingMilestones: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['recommendedTargetId', 'explanation', 'bridgingMilestones'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, err, 'Could not analyze branch merge path.');
    }
  });

  // 4. Interactive Decision & Strategy Chat inside Expanded Goal Workspace
  app.post('/api/ai/goal-chat', async (req, res) => {
    try {
      const { goal, purpose, lifeRecords, siblingGoals, messages, userMessage } = req.body ?? {};
      if (!goal || !userMessage || typeof userMessage !== 'string') {
        return res.status(400).json({ error: 'Goal context and user message are required.' });
      }

      const ai = getGeminiClient();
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

      const historySteps: any[] = [];
      for (const msg of (Array.isArray(messages) ? messages : []).slice(-16)) {
        if (msg.role === 'user') {
          historySteps.push({
            type: 'user_input',
            content: [{ type: 'text', text: String(msg.content) }],
          });
        } else if (msg.role === 'assistant') {
          historySteps.push({
            type: 'model_output',
            content: [{ type: 'text', text: String(msg.content) }],
          });
        }
      }
      historySteps.push({
        type: 'user_input',
        content: [{ type: 'text', text: userMessage }],
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: historySteps,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'Gemini returned an empty response.' });
      }
      return res.json({ reply });
    } catch (err) {
      return sendAiError(res, err, 'Could not get a strategy response from Gemini.');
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

    // Vite 8 in middleware mode still injects /@vite/client and unconditionally calls
    // transport.connect() against port 24678 even when hmr/ws are false. Serve Vite's
    // real transformed client module with only the auto-connect call disabled so CSS
    // style injection and all exported helpers keep working with zero WebSocket errors.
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sacred Timeline listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
