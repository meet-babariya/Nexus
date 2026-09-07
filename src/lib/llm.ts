export type LLMId = 'claude' | 'chatgpt' | 'gemini' | 'grok' | 'auto';

export const TOKEN_LIMITS: Record<string, number> = {
  claude: 200_000,
  chatgpt: 128_000,
  gemini: 1_000_000,
  grok: 131_072,
  auto: 200_000,
  other: 32_000,
};

export const LLM_LABELS: Record<LLMId, string> = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  grok: 'Grok',
  auto: 'Auto',
};

export function resolveLLM(selected: LLMId, detected: string | null): string {
  if (selected !== 'auto') return selected;
  return detected ?? 'claude';
}
