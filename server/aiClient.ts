import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let cachedV1BetaClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function getV1BetaGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  if (!cachedV1BetaClient) {
    cachedV1BetaClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedV1BetaClient;
}

export const GEMINI_MODEL = 'gemini-4-hydrogen';

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callGeminiJson<T>(params: {
  contents: unknown;
  systemInstruction: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
}): Promise<T> {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: params.contents as never,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          ...(params.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } }
            : {}),
        },
      });

      const raw = (response.text ?? '').trim();
      if (!raw) {
        throw new Error('Model returned an empty JSON response.');
      }
      return JSON.parse(raw) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === 2) {
        break;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Failed to generate structured AI response.');
}

export async function callGeminiText(params: {
  contents: unknown;
  systemInstruction: string;
  thinkingLevel?: ThinkingLevel;
}): Promise<string> {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: params.contents as never,
        config: {
          systemInstruction: params.systemInstruction,
          ...(params.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } }
            : {}),
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Model returned an empty response.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isRetryable || attempt === 2) {
        break;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Failed to generate AI text response.');
}
