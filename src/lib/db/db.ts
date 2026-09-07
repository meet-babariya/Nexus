import Dexie, { type Table } from 'dexie';
import type { HistoryRecord, MemoryNode, ContextOutput } from './schema';

class NexusDB extends Dexie {
  history!: Table<HistoryRecord>;
  memory!: Table<MemoryNode>;
  outputs!: Table<ContextOutput>;

  constructor() {
    super('nexus_db');
    this.version(1).stores({
      history: '++id, llm, updatedAt, memoryProcessed',
      memory: '++id, type, createdAt, lastReinforced, pinned',
      outputs: '++id, createdAt, targetLLM',
    });
  }
}

export const db = new NexusDB();
