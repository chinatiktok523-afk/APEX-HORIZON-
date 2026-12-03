import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import {GoogleGenAI, Part, ThinkingLevel} from '@google/genai';
import express from 'express';
import {join} from 'node:path';
import {ARENA_MODELS} from './app/core/models';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({limit: '15mb'}));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapThinkingLevel(
  backendModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  depth: string,
): ThinkingLevel {
  if (backendModel === 'gemini-4-hydrogen') {
    if (depth === 'LOW' || depth === 'MINIMAL') return ThinkingLevel.LOW;
    if (depth === 'HIGH') return ThinkingLevel.HIGH;
    return ThinkingLevel.MEDIUM;
  }
  switch (depth) {
    case 'MINIMAL':
      return ThinkingLevel.MINIMAL;
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    default:
      return ThinkingLevel.MEDIUM;
  }
}

function formatGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  try {
    const parsed = JSON.parse(raw) as {error?: {message?: string; code?: number}};
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Not raw JSON
  }
  return raw;
}

function isTransientError(err: unknown): boolean {
  const msg = formatGeminiErrorMessage(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('temporarily')
  );
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  primaryModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  thinkingDepth: string,
  parts: Part[],
  systemInstruction: string,
): Promise<{text: string; backendModel: string}> {
  const candidates: ('gemini-4-hydrogen' | 'gemini-3.1-flash-lite')[] =
    primaryModel === 'gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
      : ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

  let lastError: unknown = null;

  for (const modelName of candidates) {
    try {
      const thinkingLevel = mapThinkingLevel(modelName, thinkingDepth);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: {parts},
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel},
        },
      });
      const text = response.text?.trim();
      if (text) {
        return {text, backendModel: modelName};
      }
      return {
        text: 'No response text was returned by the model.',
        backendModel: modelName,
      };
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
      await sleep(250);
    }
  }

  throw lastError ?? new Error('All model attempts failed.');
}

interface GenerateRequestBody {
  modelId?: string;
  prompt?: string;
  pluginContext?: string;
  systemInstructionOverride?: string;
  images?: {mimeType: string; data: string}[];
  history?: {role: 'user' | 'model'; text: string}[];
}

app.post('/api/arena/generate', async (req, res) => {
  const startedAt = Date.now();
  try {
    const body = (req.body ?? {}) as GenerateRequestBody;
    const prompt = (body.prompt ?? '').trim();
    if (!prompt) {
      res.status(400).json({error: 'Prompt is required.'});
      return;
    }

    const modelConfig =
      ARENA_MODELS.find((m) => m.id === body.modelId) ?? ARENA_MODELS[0];

    const ai = getGeminiClient();

    const parts: Part[] = [];
    if (Array.isArray(body.images)) {
      for (const img of body.images.slice(0, 4)) {
        if (img.data && img.mimeType) {
          parts.push({
            inlineData: {
              mimeType: img.mimeType,
              data: img.data,
            },
          });
        }
      }
    }

    const historyText =
      Array.isArray(body.history) && body.history.length > 0
        ? [
            'Previous conversation context:',
            ...body.history
              .slice(-6)
              .map(
                (turn) =>
                  `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`,
              ),
            '',
          ].join('\n')
        : '';

    const pluginSection = body.pluginContext?.trim()
      ? `${body.pluginContext.trim()}\n\n`
      : '';

    parts.push({
      text: `${historyText}${pluginSection}User Request:\n${prompt}`,
    });

    const systemInstruction = body.systemInstructionOverride?.trim()
      ? `${modelConfig.systemPrompt}\n\nTask Directive:\n${body.systemInstructionOverride.trim()}`
      : modelConfig.systemPrompt;

    const result = await generateWithRetryAndFallback(
      ai,
      modelConfig.backendModel,
      modelConfig.thinkingLevel,
      parts,
      systemInstruction,
    );

    res.json({
      modelId: modelConfig.id,
      backendModel: result.backendModel,
      text: result.text,
      latencyMs: Date.now() - startedAt,
    });
  } catch (error) {
    const message = formatGeminiErrorMessage(error);
    const status = message.includes('GEMINI_API_KEY')
      ? 503
      : isTransientError(error)
        ? 503
        : 500;
    res.status(status).json({
      error: message,
      latencyMs: Date.now() - startedAt,
    });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    modelsCount: ARENA_MODELS.length,
  });
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
