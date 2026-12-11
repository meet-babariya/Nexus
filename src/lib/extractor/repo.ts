import { scoreHeuristic, estimateTokens } from '../analyser';
import { finalize, type SourceUnit } from './router';

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  branch?: string;
  subpath?: string;
}

interface GitHubTreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  size?: number;
  sha: string;
}

interface GitHubTreeResponse {
  tree: GitHubTreeItem[];
  truncated?: boolean;
}

const SKIP_SEGMENTS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.venv',
  'venv',
  '__pycache__',
  'vendor',
  'target',
  'coverage',
  '.turbo',
]);

const SKIP_EXTENSIONS = new Set([
  'lock',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'svg',
  'woff',
  'woff2',
  'ttf',
  'eot',
  'pdf',
  'zip',
  'gz',
  'tar',
  'rar',
  '7z',
  'exe',
  'dll',
  'so',
  'dylib',
  'bin',
  'mp3',
  'mp4',
  'wav',
  'mov',
  'avi',
  'wasm',
  'pyc',
  'class',
  'jar',
]);

const PRIORITY_BASENAMES = new Set([
  'readme.md',
  'package.json',
  'tsconfig.json',
  'pyproject.toml',
  'cargo.toml',
  'go.mod',
]);

const PRIORITY_STEMS = ['main', 'index', 'app', 'config', 'schema', 'router', 'server'];

export function parseGitHubRepoUrl(rawInput: string): ParsedGitHubRepo {
  const trimmed = rawInput.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Enter a GitHub repository URL or owner/repo.');
  }

  // Support shorthand "owner/repo"
  if (!trimmed.includes('://') && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) {
    const [owner, repoRaw] = trimmed.split('/');
    return { owner, repo: repoRaw.replace(/\.git$/, '') };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    throw new Error('Invalid GitHub repository URL.');
  }

  if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
    throw new Error('Only github.com repository URLs are supported.');
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length < 2) {
    throw new Error('URL must include both owner and repository name.');
  }

  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, '');

  if (parts[2] === 'tree' && parts[3]) {
    const branch = parts[3];
    const subpath = parts.slice(4).join('/') || undefined;
    return { owner, repo, branch, subpath };
  }

  return { owner, repo };
}

function shouldSkipPath(path: string, size: number | undefined, subpath?: string): boolean {
  if (subpath && !path.startsWith(`${subpath}/`) && path !== subpath) return true;
  if (size !== undefined && size > 200_000) return true;

  const segments = path.split('/');
  if (segments.some((seg) => SKIP_SEGMENTS.has(seg))) return true;

  const fileName = segments[segments.length - 1].toLowerCase();
  if (
    fileName === 'package-lock.json' ||
    fileName === 'yarn.lock' ||
    fileName === 'pnpm-lock.yaml' ||
    fileName === 'cargo.lock' ||
    fileName === 'poetry.lock' ||
    fileName.endsWith('.min.js') ||
    fileName.endsWith('.min.css') ||
    fileName === '.ds_store'
  ) {
    return true;
  }

  const ext = fileName.includes('.') ? fileName.split('.').pop() ?? '' : '';
  return SKIP_EXTENSIONS.has(ext);
}

function rankTreeItem(item: GitHubTreeItem): number {
  const lower = item.path.toLowerCase();
  const baseName = lower.split('/').pop() ?? '';
  if (baseName === 'readme.md') return 10;
  if (PRIORITY_BASENAMES.has(baseName)) return 5;

  const stem = baseName.split('.')[0];
  let score = scoreHeuristic({
    name: item.path,
    metadata: { originalSize: item.size ?? 0, extractedTokens: 0 },
  });
  if (PRIORITY_STEMS.includes(stem)) score += 0.25;
  return score;
}

function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

async function getOptionalGitHubPat(): Promise<string | null> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return null;
  const result = await chrome.storage.local.get('github_pat');
  const pat = typeof result.github_pat === 'string' ? result.github_pat.trim() : '';
  return pat || null;
}

async function githubFetchJson<T>(url: string, pat: string | null): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (pat) {
    headers.Authorization = `Bearer ${pat}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('Repository or branch not found (or private without a GitHub token).');
    }
    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get('x-ratelimit-remaining');
      if (remaining === '0') {
        throw new Error('GitHub API rate limit reached. Try again later or add a GitHub PAT.');
      }
    }
    throw new Error(`GitHub API error (HTTP ${res.status}).`);
  }
  return res.json() as Promise<T>;
}

function inferUnitType(path: string): SourceUnit['type'] {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  if (['json', 'yaml', 'yml', 'toml', 'csv'].includes(ext)) return 'data';
  if (['md', 'txt', 'rst'].includes(ext)) return 'document';
  return 'code';
}

export async function extractGitHubRepo(
  rawInput: string,
  options: { tokenBudget?: number } = {}
): Promise<SourceUnit> {
  const tokenBudget = options.tokenBudget ?? 8000;
  const { owner, repo, branch: requestedBranch, subpath } = parseGitHubRepoUrl(rawInput);
  const pat = await getOptionalGitHubPat();

  const repoMeta = await githubFetchJson<{
    default_branch: string;
    description: string | null;
    html_url: string;
  }>(`https://api.github.com/repos/${owner}/${repo}`, pat);

  const branch = requestedBranch ?? repoMeta.default_branch ?? 'main';
  const treeResp = await githubFetchJson<GitHubTreeResponse>(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    pat
  );

  const candidates = treeResp.tree
    .filter((item) => item.type === 'blob' && !shouldSkipPath(item.path, item.size, subpath))
    .sort((a, b) => rankTreeItem(b) - rankTreeItem(a));

  if (candidates.length === 0) {
    throw new Error('No readable text/code files found in this repository.');
  }

  const children: SourceUnit[] = [];
  let usedTokens = 0;
  let skippedByBudget = 0;
  const BATCH_SIZE = 5;

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    if (usedTokens >= tokenBudget) {
      skippedByBudget += candidates.length - i;
      break;
    }

    const batch = candidates.slice(i, i + BATCH_SIZE);
    const fetched = await Promise.all(
      batch.map(async (item) => {
        const encodedPath = item.path
          .split('/')
          .map((seg) => encodeURIComponent(seg))
          .join('/');
        const fileData = await githubFetchJson<{
          content?: string;
          encoding?: string;
        }>(
          `https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
          pat
        ).catch(() => null);

        if (!fileData?.content || fileData.encoding !== 'base64') return null;
        const text = decodeBase64Utf8(fileData.content);
        if (!text.trim() || text.includes('\u0000')) return null;

        return finalize({
          name: item.path,
          type: inferUnitType(item.path),
          content: text,
          metadata: {
            originalSize: text.length,
            extractedTokens: 0,
            sourceUrl: `${repoMeta.html_url}/blob/${branch}/${item.path}`,
          },
        });
      })
    );

    for (const unit of fetched) {
      if (!unit) continue;
      if (usedTokens > 0 && usedTokens + unit.metadata.extractedTokens > tokenBudget) {
        skippedByBudget += 1;
        continue;
      }
      children.push(unit);
      usedTokens += unit.metadata.extractedTokens;
    }
  }

  if (children.length === 0) {
    throw new Error('Could not decode any source files within the token budget.');
  }

  const totalSize = children.reduce((sum, c) => sum + c.metadata.originalSize, 0);
  const fileListHeader = children.map((c) => `- ${c.name} (${c.metadata.extractedTokens} tokens)`).join('\n');
  const combinedFiles = children.map((c) => `--- ${c.name} ---\n${c.content}`).join('\n\n');
  const descriptionLine = repoMeta.description ? `Description: ${repoMeta.description}\n` : '';
  const combinedContent = `Repository: ${owner}/${repo} (branch: ${branch})\n${descriptionLine}Included files (${children.length}):\n${fileListHeader}\n\n${combinedFiles}`;

  const warnings: string[] = [];
  if (skippedByBudget > 0) {
    warnings.push(
      `Token budget (${tokenBudget.toLocaleString()}) reached: included ${children.length} prioritized files, skipped ${skippedByBudget} lower-priority files.`
    );
  }
  if (treeResp.truncated) {
    warnings.push('GitHub repository tree was truncated due to repository size.');
  }

  return finalize({
    name: `${owner}/${repo}@${branch}`,
    type: 'repo',
    content: combinedContent,
    metadata: {
      originalSize: totalSize,
      extractedTokens: estimateTokens(combinedContent),
      sourceUrl: repoMeta.html_url,
      warning: warnings.length > 0 ? warnings.join(' ') : undefined,
    },
    importance: 0.9,
    children,
  });
}
