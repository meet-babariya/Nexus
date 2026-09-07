import { SourceUnit } from './extractor/router';
import { estimateTokens } from './analyser';
import type { MemoryNode } from './db/schema';

export interface CtxPackage {
  nexus_version: string;
  generated_at: string;
  target_llm: string;
  token_estimate: number;
  prompt: {
    original: string;
    enhanced?: string;
  };
  memory_injected: Array<{
    type: string;
    content: string;
  }>;
  project_overview?: string;
  architecture?: string;
  sources: Array<{
    name: string;
    type: string;
    importance: number;
    role?: string;
    key_functions?: Array<{ name: string; purpose: string }>;
    content: string;
    warning?: string;
  }>;
}

export function formatContext(
  prompt: string, 
  targetLLM: string, 
  sources: SourceUnit[], 
  memoryNodes: Pick<MemoryNode, 'type' | 'content'>[] = []
): CtxPackage {
  
  const sourcesPayload = sources.map(s => ({
    name: s.name,
    type: s.type,
    importance: s.importance,
    content: s.content,
    warning: s.metadata.warning
  }));

  const payload: CtxPackage = {
    nexus_version: "1.0.0",
    generated_at: new Date().toISOString(),
    target_llm: targetLLM,
    token_estimate: 0,
    prompt: {
      original: prompt
    },
    memory_injected: memoryNodes.map(m => ({ type: m.type, content: m.content })),
    sources: sourcesPayload
  };

  const jsonString = JSON.stringify(payload);
  payload.token_estimate = estimateTokens(jsonString);

  return payload;
}

export function stringifyForLLM(ctx: CtxPackage): string {
  // Free tier simple JSON stringify, we can refine per LLM later
  return JSON.stringify(ctx, null, 2);
}
