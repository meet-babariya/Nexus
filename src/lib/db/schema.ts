export interface HistoryRecord {
  id?: number;
  llm: 'claude' | 'chatgpt' | 'gemini' | 'grok' | 'other';
  title: string;
  preview: string;
  url: string;
  startedAt: Date;
  updatedAt: Date;
  turns: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp?: number;
  }>;
  tags: string[];
  tokenEstimate: number;
  memoryProcessed: boolean;
}

export interface MemoryNode {
  id?: number;
  type: 'static' | 'derived' | 'snapshot';
  content: string;
  embedding?: number[];
  confidence: number;
  createdAt: Date;
  lastReinforced: Date;
  sourceIds: number[];
  edges: Array<{
    targetId: number;
    type: 'related_to' | 'contradicts' | 'supersedes' | 'derived_from' | 'part_of';
    weight: number;
  }>;
  suppressed: boolean;
  pinned: boolean;
  snapshotMeta?: {
    tokenCount: number;
    targetLLM: string;
    sourceFileNames: string[];
    ctxJson: string;
  };
}

export interface ContextOutput {
  id?: number;
  name: string;
  createdAt: Date;
  targetLLM: string;
  tokenEstimate: number;
  ctxJson: string;
  savedToMemory: boolean;
}
