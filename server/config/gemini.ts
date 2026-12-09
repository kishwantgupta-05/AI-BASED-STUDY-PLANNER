import { GoogleGenAI } from '@google/genai';

const PROHIBITED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const AI_REQUEST_TIMEOUT_MS = 20_000;

export function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return '';
  return apiKey;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

export function getGeminiModel(requestedModel?: string): string {
  const candidate = (requestedModel || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  if (!candidate || PROHIBITED_MODELS.has(candidate)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return candidate;
}

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}
