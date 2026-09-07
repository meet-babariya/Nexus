import { SourceUnit } from './extractor/router';

type ScorableUnit = Pick<SourceUnit, 'name' | 'metadata'>;

export function scoreHeuristic(file: ScorableUnit, _allFiles?: SourceUnit[]): number {
  let score = 0.5;

  const extWeights: Record<string, number> = {
    'README.md': 0.95, 'readme.md': 0.95,
    '.py': 0.80, '.ts': 0.80, '.tsx': 0.78, '.js': 0.75, '.jsx': 0.73,
    '.go': 0.80, '.rs': 0.80, '.java': 0.75, '.cpp': 0.75, '.c': 0.72,
    '.md': 0.65, '.json': 0.60, '.yaml': 0.60, '.yml': 0.60, '.toml': 0.58,
    '.env.example': 0.65, '.sh': 0.55, '.html': 0.50, '.css': 0.45,
    '.txt': 0.40, '.lock': 0.05, '.min.js': 0.02, '.png': 0.01
  };

  const ext = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
  score = extWeights[ext] ?? extWeights[file.name.toLowerCase()] ?? 0.5;

  const depth = (file.name.match(/\//g) || []).length;
  score -= depth * 0.04;

  const boostWords = ['main', 'core', 'index', 'config', 'schema', 'app', 'router', 'api'];
  const baseName = file.name.split('/').pop()?.toLowerCase() ?? '';
  if (boostWords.some(w => baseName.includes(w))) score += 0.12;

  if (file.metadata.originalSize > 100_000) score -= 0.15;
  if (file.metadata.originalSize > 250_000) score -= 0.20;

  return Math.max(0, Math.min(1, score));
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
