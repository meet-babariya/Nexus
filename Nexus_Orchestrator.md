# Nexus — Build Orchestrator
**Version:** 1.0.0-pre  
**Role of this document:** Complete, phase-by-phase build guide. Treat every instruction as exact. When this doc says a file path, that is the file path. When it says a function name, that is the function name. Do not improvise structure. Ask before deviating.

---

## 0. Before You Start

### What you are building
A Chrome Extension (Manifest V3) with a Side Panel UI. Four tabs. No backend server except one Cloudflare Worker for license validation. Everything else — file processing, LLM calls, memory, history — runs in the browser or calls the user's own LLM endpoint/API key.

### Builder assumptions
- You have Node.js 20+ installed
- You have Chrome 120+ installed
- You know React and TypeScript at a working level
- You will read this entire section before writing a single line of code

### What this is NOT
- Not a Flask app. Not a Next.js app. Not a server.
- Not a chatbot. Nexus does not have its own LLM. It uses the user's LLM.
- Not a subscription product. One-time payment unlocks Pro.

### Golden rules
1. All user data stays in the browser (IndexedDB + chrome.storage.local). Nothing is sent to any Nexus server except a license key validation ping.
2. No emoji in any LLM prompt string anywhere in the codebase.
3. Every feature that touches a local LLM must gracefully degrade if no LLM is configured.
4. Free tier must be genuinely useful without Pro. Do not cripple the free tier.
5. API keys are stored in chrome.storage.local. This is safe and correct for extensions. Do not skip persistence.

---

## 1. Design Tokens — Use These Everywhere

### Dark Mode (default, system-derived)
```css
--bg-base: #0a0a0a;
--bg-panel: #0d0d0d;
--bg-card: #111111;
--bg-card-hover: #161616;
--bg-input: #111111;
--border-primary: #1e1e1e;
--border-secondary: #252525;
--border-active: #2a2a2a;
--text-primary: #f0f0f0;
--text-secondary: #a0a0a0;
--text-muted: #505050;
--text-placeholder: #303030;
--accent-primary: #c8f135;       /* lime green — active states, CTA buttons */
--accent-primary-hover: #d4f53c;
--accent-primary-text: #0a0a0a;  /* text ON lime background */
--accent-secondary: #f5a623;     /* amber — warnings, trial banners, derived memory */
--accent-secondary-text: #0a0a0a;
--accent-danger: #f04438;
--accent-success: #4a9e2a;
--btn-primary-bg: #c8f135;
--btn-primary-text: #0a0a0a;
--btn-secondary-bg: #1e1e1e;
--btn-secondary-text: #a0a0a0;
--btn-secondary-border: #2a2a2a;
--nav-active-color: #c8f135;
--nav-inactive-color: #383838;
--pill-pro-bg: rgba(200, 241, 53, 0.1);
--pill-pro-border: rgba(200, 241, 53, 0.25);
--pill-pro-text: #c8f135;
--shadow-card: 0 1px 3px rgba(0,0,0,0.4);
```

### Light Mode
```css
--bg-base: #f0f0e8;
--bg-panel: #fafaf5;
--bg-card: #ffffff;
--bg-card-hover: #f5f5ee;
--bg-input: #ffffff;
--border-primary: #e0e0d4;
--border-secondary: #d8d8cc;
--border-active: #c8c8bc;
--text-primary: #111111;
--text-secondary: #555555;
--text-muted: #999999;
--text-placeholder: #cccccc;
--accent-primary: #2a6b1a;       /* dark green — readable on white */
--accent-primary-hover: #1f5212;
--accent-primary-text: #ffffff;
--accent-secondary: #c88200;
--accent-secondary-text: #ffffff;
--accent-danger: #cc2200;
--accent-success: #2a6b1a;
--btn-primary-bg: #2a6b1a;
--btn-primary-text: #ffffff;
--btn-secondary-bg: #f0f0e8;
--btn-secondary-text: #666666;
--btn-secondary-border: #d8d8cc;
--nav-active-color: #2a6b1a;
--nav-inactive-color: #cccccc;
--pill-pro-bg: rgba(42, 107, 26, 0.07);
--pill-pro-border: rgba(42, 107, 26, 0.25);
--pill-pro-text: #2a6b1a;
--shadow-card: 0 1px 4px rgba(0,0,0,0.06);
```

### Applying theme
- On extension load: read `window.matchMedia('(prefers-color-scheme: dark)')` 
- Override stored in `chrome.storage.local` under key `theme_override` — values: `'dark'` | `'light'` | `null` (null = system)
- Apply via `document.documentElement.setAttribute('data-theme', 'dark' | 'light')`
- All CSS uses `var(--token-name)` — no hardcoded colours anywhere in component files

### Typography
```css
font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--text-xs: 9px;
--text-sm: 10px;
--text-base: 11px;
--text-md: 12px;
--text-lg: 14px;
--text-xl: 18px;
--text-2xl: 20px;
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
--tracking-wide: 0.04em;
--tracking-wider: 0.08em;
--section-label: uppercase, 9px, 600 weight, letter-spacing 0.08em, color var(--text-muted)
```

---

## 2. Project Structure — Exact

```
nexus/
├── manifest.json
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts          ← only for utility classes, all colours via CSS vars
├── public/
│   ├── icons/
│   │   ├── icon16.png
│   │   ├── icon32.png
│   │   ├── icon48.png
│   │   └── icon128.png
│   └── sidepanel.html
├── src/
│   ├── sidepanel/
│   │   ├── main.tsx            ← React root
│   │   ├── App.tsx             ← theme init, tab router
│   │   ├── tabs/
│   │   │   ├── Context.tsx
│   │   │   ├── History.tsx
│   │   │   ├── Memory.tsx
│   │   │   └── Control.tsx
│   │   ├── components/
│   │   │   ├── BottomNav.tsx
│   │   │   ├── FileChip.tsx
│   │   │   ├── ImageWarning.tsx
│   │   │   ├── LLMSelector.tsx
│   │   │   ├── OutputCard.tsx
│   │   │   ├── TokenBar.tsx
│   │   │   ├── ProBadge.tsx
│   │   │   ├── ProLockRow.tsx
│   │   │   ├── TrialBanner.tsx
│   │   │   ├── PinLock.tsx
│   │   │   ├── MemoryItem.tsx
│   │   │   ├── HistoryItem.tsx
│   │   │   ├── SnapItem.tsx
│   │   │   └── Toggle.tsx
│   │   └── hooks/
│   │       ├── useTheme.ts
│   │       ├── useLicense.ts
│   │       ├── useStorage.ts   ← chrome.storage.local wrapper
│   │       └── useDetectedLLM.ts
│   ├── background/
│   │   └── service_worker.ts
│   ├── content/
│   │   └── detector.ts
│   ├── lib/
│   │   ├── extractor/
│   │   │   ├── router.ts
│   │   │   ├── zip.ts
│   │   │   ├── docx.ts
│   │   │   ├── pdf.ts
│   │   │   ├── pptx.ts
│   │   │   ├── code.ts
│   │   │   ├── url.ts
│   │   │   ├── video.ts
│   │   │   └── repo.ts
│   │   ├── analyser.ts
│   │   ├── formatter.ts
│   │   ├── enricher.ts
│   │   ├── memory/
│   │   │   ├── MemoryEngine.ts
│   │   │   ├── VectorStore.ts
│   │   │   ├── MemoryGraph.ts
│   │   │   ├── EmbeddingWorker.ts
│   │   │   └── schema.ts
│   │   ├── db/
│   │   │   ├── schema.ts
│   │   │   └── db.ts           ← Dexie instance
│   │   ├── license.ts
│   │   ├── fingerprint.ts
│   │   └── llm/
│   │       ├── router.ts       ← routes to ollama | webllm | api-key
│   │       ├── ollama.ts
│   │       ├── webllm.ts
│   │       └── apikey.ts
│   └── workers/
│       ├── embedding.worker.ts
│       └── extractor.worker.ts
├── cloudflare-worker/
│   └── license-worker.js       ← deploy separately to Cloudflare
└── .env.example                ← VITE_CF_WORKER_URL=https://your-worker.workers.dev
```

---

## 3. Setup & Tooling

### package.json dependencies
```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "dexie": "^4.0.8",
    "dexie-react-hooks": "^1.1.7",
    "jszip": "^3.10.1",
    "mammoth": "^1.8.0",
    "pdfjs-dist": "^4.4.168",
    "@xenova/transformers": "^2.17.2",
    "usearch": "^1.2.0",
    "readability": "^0.5.0",
    "marked": "^12.0.0",
    "highlight.js": "^11.10.0"
  },
  "devDependencies": {
    "vite": "^5.4.0",
    "@vitejs/plugin-react": "^4.3.0",
    "vite-plugin-web-extension": "^4.1.1",
    "typescript": "^5.5.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@types/chrome": "^0.0.270"
  }
}
```

### manifest.json
```json
{
  "manifest_version": 3,
  "name": "Nexus",
  "version": "1.0.0",
  "description": "Your AI memory and context layer. Local-first, privacy-first.",
  "permissions": [
    "storage",
    "sidePanel",
    "activeTab",
    "scripting",
    "alarms"
  ],
  "host_permissions": [
    "https://claude.ai/*",
    "https://chat.openai.com/*",
    "https://gemini.google.com/*",
    "https://grok.com/*",
    "https://x.com/*",
    "https://api.github.com/*",
    "http://localhost:11434/*"
  ],
  "background": {
    "service_worker": "src/background/service_worker.ts",
    "type": "module"
  },
  "side_panel": {
    "default_path": "public/sidepanel.html"
  },
  "content_scripts": [
    {
      "matches": [
        "https://claude.ai/*",
        "https://chat.openai.com/*",
        "https://gemini.google.com/*",
        "https://grok.com/*",
        "https://x.com/*"
      ],
      "js": ["src/content/detector.ts"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_tooltip": "Open Nexus",
    "default_icon": {
      "16": "public/icons/icon16.png",
      "32": "public/icons/icon32.png"
    }
  },
  "icons": {
    "16": "public/icons/icon16.png",
    "48": "public/icons/icon48.png",
    "128": "public/icons/icon128.png"
  },
  "web_accessible_resources": [
    {
      "resources": ["workers/*"],
      "matches": ["<all_urls>"]
    }
  ]
}
```

---

## 4. Database Schema — Dexie / IndexedDB

### src/lib/db/schema.ts
```typescript
export interface HistoryRecord {
  id?: number;                    // auto-increment
  llm: 'claude' | 'chatgpt' | 'gemini' | 'grok' | 'other';
  title: string;                  // first user message, max 60 chars
  preview: string;                // first 140 chars of conversation
  url: string;
  startedAt: Date;
  updatedAt: Date;
  turns: Array<{
    role: 'user' | 'assistant';
    content: string;              // markdown-preserved plain text
    timestamp?: number;
  }>;
  tags: string[];
  tokenEstimate: number;
  memoryProcessed: boolean;       // has memory engine processed this?
}

export interface MemoryNode {
  id?: number;                    // auto-increment
  type: 'static' | 'derived' | 'snapshot';
  content: string;
  embedding?: number[];           // Float32Array serialised as number[]
  confidence: number;             // 0-1
  createdAt: Date;
  lastReinforced: Date;
  sourceIds: number[];            // history record IDs that support this
  edges: Array<{
    targetId: number;
    type: 'related_to' | 'contradicts' | 'supersedes' | 'derived_from' | 'part_of';
    weight: number;
  }>;
  suppressed: boolean;            // user marked "do not re-derive"
  pinned: boolean;                // always inject regardless of relevance
  // for snapshot type only:
  snapshotMeta?: {
    tokenCount: number;
    targetLLM: string;
    sourceFileNames: string[];
    ctxJson: string;              // the full .ctx JSON stringified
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
```

### src/lib/db/db.ts
```typescript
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
```

---

## 5. Phase 1 — Context Tab

**Goal:** User adds files/URLs/repos, writes a prompt, generates a structured context package, injects it into the active LLM. Free tier uses heuristic scoring. Pro tier adds LLM enhancement passes.

### 5.1 File Extraction Pipeline

Every source type outputs a `SourceUnit`:

```typescript
// src/lib/extractor/router.ts
export interface SourceUnit {
  name: string;
  type: 'document' | 'code' | 'data' | 'media' | 'web' | 'repo' | 'archive';
  content: string;
  metadata: {
    originalSize: number;
    extractedTokens: number;
    language?: string;
    pageCount?: number;
    sheetNames?: string[];
    warning?: string;             // shown as amber chip on file card
    isImage?: boolean;
    isBinary?: boolean;
  };
  importance: number;             // 0–1
  children?: SourceUnit[];        // for zips/folders
}
```

### 5.2 Router — src/lib/extractor/router.ts
```typescript
// Routes by MIME type and extension. Order matters — check MIME first, then extension.
// Supported types:
// .zip, .gz                  → zip.ts (recursive)
// .docx                      → docx.ts (mammoth)
// .pptx                      → pptx.ts (JSZip XML walk)
// .pages                     → pages.ts (JSZip XML walk, sf:text-storage)
// .pdf                       → pdf.ts (pdf.js Web Worker)
// .xlsx, .xls, .csv          → data.ts (SheetJS for xlsx, parse for csv)
// .mp3, .mp4, .wav, .mov     → media.ts (capture metadata, warn, prompt user)
// .png, .jpg, .gif, .webp    → image.ts (capture filename/dims, warn user)
// .py .ts .js .jsx .tsx
//   .rs .go .java .c .cpp
//   .html .css .json .yaml
//   .toml .env .sh .md .txt  → code.ts (raw text, syntax lang detected)
// URL string                 → url.ts (Readability.js)
// github.com URL             → repo.ts (GitHub Contents API)
// YouTube URL                → video.ts (transcript fetch)
```

### 5.3 ZIP Handler — src/lib/extractor/zip.ts
```typescript
// Use JSZip to unpack in-memory
// Walk all entries recursively
// For each file entry: call router.ts with the extracted file blob
// Skip: __MACOSX/*, .DS_Store, *.pyc, node_modules/*, .git/*, dist/*, build/*
// Skip files over 500KB unless they are .md or config files
// Return a SourceUnit with type 'archive' and children[] of all extracted SourceUnits
// Show a toggle on the UI (zip chip has expand arrow) to see the file tree
```

### 5.4 PPTX Handler — src/lib/extractor/pptx.ts
```typescript
// .pptx is a ZIP of XML files
// Use JSZip to open
// Walk ppt/slides/slide*.xml in slide number order
// From each slide XML: extract all <a:t> text node contents
// Concatenate with slide number prefix: "--- Slide N ---\n[text]"
// Return SourceUnit with type 'document'
// No python-pptx. No server. Pure browser.
```

### 5.5 PDF Handler — src/lib/extractor/pdf.ts
```typescript
// Use pdfjs-dist
// Run in extractor.worker.ts (Web Worker) to avoid blocking UI
// Extract text page by page using page.getTextContent()
// If all pages return empty text: set metadata.warning = 
//   "This PDF appears to be scanned. Text could not be extracted. Attach directly to the LLM."
// Return SourceUnit with pageCount in metadata
```

### 5.6 Image Handler — inline in router.ts
```typescript
// Do NOT attempt OCR
// Capture: filename, file size, dimensions via createImageBitmap()
// Set content = "[Image: {filename}, {width}x{height}, {sizeKB}KB]"
// Set metadata.isImage = true
// Set metadata.warning = 
//   "Only filename and dimensions captured. Attach this image directly to the LLM for visual understanding."
// The ImageWarning component renders an amber inline banner below the file chip
```

### 5.7 URL Handler — src/lib/extractor/url.ts
```typescript
// Fetch via background service worker to avoid CORS
// Message pattern: sidepanel sends { type: 'FETCH_URL', url } to service worker
// Service worker fetches and returns HTML string
// Parse with Readability.js: new Readability(document).parse()
// Return: title, author, publishedDate, content (article body text)
// If fetch fails (JS-heavy SPA, auth wall): instruct user to use "Capture current tab" button instead
// "Capture current tab": content script reads document.body.innerText from active tab
```

### 5.8 YouTube Handler — src/lib/extractor/video.ts
```typescript
// Extract video ID from URL
// Fetch transcript: GET https://www.youtube.com/watch?v={id}
// Parse timedtext from page response (unofficial, no API key needed for public videos)
// Alternative: fetch https://video.google.com/timedtext?lang=en&v={id}
// Return transcript as plain text with timestamps stripped
// If no transcript available: return SourceUnit with warning "No transcript available for this video."
// For mp3/mp4 local files: capture metadata only (filename, duration via HTMLMediaElement)
//   Show optional text area: "Add transcript or description (optional)"
```

### 5.9 GitHub Repo Handler — src/lib/extractor/repo.ts
```typescript
// Parse owner/repo from URL
// GET https://api.github.com/repos/{owner}/{repo}/git/trees/{branch}?recursive=1
// For auth: use PAT from chrome.storage.local key 'github_pat' if available
// File fetch priority:
//   1. README.md (always fetch)
//   2. Files matching: main.*, index.*, app.*, config.*, schema.*
//   3. All other source files by importance score, descending
//   4. Stop when token budget reached (default 8000 tokens, user can adjust)
// Skip: *.lock, *.min.js, dist/*, build/*, node_modules/*, .git/*
// Each file: GET https://api.github.com/repos/{owner}/{repo}/contents/{path}
// Response has base64 content — decode with atob()
// Return SourceUnit[] (one per file) wrapped in archive SourceUnit
```

### 5.10 Importance Scoring — src/lib/analyser.ts

**Free tier (heuristic):**
```typescript
function scoreHeuristic(file: SourceUnit, allFiles: SourceUnit[]): number {
  let score = 0.5;

  // Extension weights — tuned for typical project structures
  const extWeights: Record<string, number> = {
    'README.md': 0.95, 'readme.md': 0.95,
    '.py': 0.80, '.ts': 0.80, '.tsx': 0.78, '.js': 0.75, '.jsx': 0.73,
    '.go': 0.80, '.rs': 0.80, '.java': 0.75, '.cpp': 0.75, '.c': 0.72,
    '.md': 0.65, '.json': 0.60, '.yaml': 0.60, '.yml': 0.60, '.toml': 0.58,
    '.env.example': 0.65, '.sh': 0.55, '.html': 0.50, '.css': 0.45,
    '.txt': 0.40, '.lock': 0.05, '.min.js': 0.02, '.png': 0.01
  };

  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  score = extWeights[ext] ?? extWeights[file.name.toLowerCase()] ?? 0.5;

  // Path depth penalty (root files more important)
  const depth = (file.name.match(/\//g) || []).length;
  score -= depth * 0.04;

  // Filename keyword boost
  const boostWords = ['main', 'core', 'index', 'config', 'schema', 'app', 'router', 'api'];
  const baseName = file.name.split('/').pop()?.toLowerCase() ?? '';
  if (boostWords.some(w => baseName.includes(w))) score += 0.12;

  // Size penalty for very large files
  if (file.metadata.originalSize > 100_000) score -= 0.15;
  if (file.metadata.originalSize > 250_000) score -= 0.20;

  return Math.max(0, Math.min(1, score));
}
```

**Pro tier (LLM-scored):**  
See Section 5.13 — Pro Enhancement Pass 1.

### 5.11 Token Estimation
```typescript
// Approximation: 1 token ≈ 4 characters (good enough for UI display)
// For precise counts: use tiktoken-wasm if available, else this approximation
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

// LLM context window limits (for the token bar % calculation):
const TOKEN_LIMITS: Record<string, number> = {
  claude: 200_000,
  'gpt-4o': 128_000,
  gemini: 1_000_000,
  grok: 131_072,
  other: 32_000,
};
```

### 5.12 Output Formatter — src/lib/formatter.ts

The formatter shapes the assembled `SourceUnit[]` into an LLM-ready context package. Output is a `.ctx` JSON object:

```typescript
interface CtxPackage {
  nexus_version: string;           // "1.0.0"
  generated_at: string;            // ISO timestamp
  target_llm: string;
  token_estimate: number;
  prompt: {
    original: string;
    enhanced?: string;             // Pro only — populated after enhancement pass
  };
  memory_injected: Array<{
    type: string;
    content: string;
  }>;
  project_overview?: string;       // Pro only — from enhancement pass 2
  architecture?: string;           // Pro only — from enhancement pass 2
  sources: Array<{
    name: string;
    type: string;
    importance: number;
    role?: string;                 // Pro only — from enhancement pass 1
    key_functions?: Array<{ name: string; purpose: string }>;   // Pro only
    content: string;
    warning?: string;
  }>;
}
```

Per-LLM formatting differences:
- **Claude:** Plain text, XML tags for sections (`<context>`, `<source name="...">`)
- **GPT-4o:** Markdown with `###` headers
- **Gemini:** Plain text, minimal structure
- **Grok:** Markdown, compact
- **Other:** Plain text, no special formatting

### 5.13 Pro Enhancement — src/lib/enricher.ts

Three sequential LLM passes. All go through `src/lib/llm/router.ts` which picks the configured LLM (Ollama → WebLLM → API key, in that priority order).

**Pass 1 — Per-file analysis (parallelised, one call per file):**
```
Analyse this source file. Return a JSON object with exactly these fields, nothing else:
{
  "role": "<one sentence: what this file does in the project>",
  "key_functions": [{"name": "<functionName>", "purpose": "<one sentence>"}],
  "dependencies": ["<files or modules imported>"],
  "exports": ["<what this file provides to other parts>"],
  "importance_score": <0.0 to 1.0 float>
}

File: <filename>
Content:
<file content, truncated at 3000 tokens>

Return only the JSON object. No prose. No markdown fences. No explanation.
```

**Pass 2 — Architecture synthesis (one call after all Pass 1 results):**
```
You are building a technical context document for an LLM that will answer questions about this codebase.

File analyses:
<JSON array of Pass 1 results>

User query: <user prompt>

Generate a structured context document with exactly these sections:
PROJECT OVERVIEW: What this project does. Two to three sentences maximum.
ARCHITECTURE: How the main components connect and interact.
RELEVANT FILES: Which files matter most for this query and why.
KEY INTERFACES: Important function signatures, API endpoints, data schemas.
ENTRY POINTS: Where execution starts, main configuration.

Technical precision required. No emojis. No preamble. Target length: 350 to 500 words.
Write for LLM comprehension, not human readability.
```

**Pass 3 — Prompt engineering (one call):**
```
You are a prompt engineer. Improve this user prompt for <target_llm>.

Original prompt: <user raw prompt>
Project context summary: <Pass 2 output, first 300 tokens>
User memory context: <top 3 relevant memories, one per line>
Target LLM: <target_llm>

Rewrite following these rules:
- State the task with precise technical language
- Reference specific files and functions by name where relevant
- Specify expected output format: code only, explanation only, or both
- Specify appropriate output length: concise (under 200 words or short function), detailed (200-500 words or medium function), or comprehensive (full implementation or architectural explanation)
- Add constraints that prevent the most common failure modes for this task type
- If the task modifies code: specify the language, coding style to match, and what must not change

Detect task type automatically:
- If prompt contains: write, build, create, implement, add → output format is code with brief explanation
- If prompt contains: explain, what, how, why, describe → output format is explanation only
- If prompt contains: refactor, fix, improve, optimise → output format is code only with change summary

Return only the improved prompt text. No explanation. No preamble. No emojis. No meta-commentary about what you changed.
```

### 5.14 Inject Mechanism — src/content/detector.ts

```typescript
// Selectors per LLM — update when these sites change their HTML
const INJECT_SELECTORS: Record<string, string> = {
  'claude.ai': 'div[contenteditable="true"].ProseMirror',
  'chat.openai.com': '#prompt-textarea',
  'gemini.google.com': 'rich-textarea .ql-editor',
  'grok.com': 'textarea[data-testid="tweetTextarea_0"]',
  'x.com': 'textarea[data-testid="tweetTextarea_0"]',
};

// Listen for inject message from sidepanel
chrome.runtime.onMessage.addListener((message) => {
  if (message.type !== 'INJECT_CONTEXT') return;
  
  const hostname = window.location.hostname;
  const key = Object.keys(INJECT_SELECTORS).find(k => hostname.includes(k));
  if (!key) return;
  
  const el = document.querySelector(INJECT_SELECTORS[key]) as HTMLElement;
  if (!el) return;

  // Set value and trigger React synthetic event
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype, 'value'
  )?.set;
  
  if (el.tagName === 'TEXTAREA' && nativeInputValueSetter) {
    nativeInputValueSetter.call(el, message.context);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (el.hasAttribute('contenteditable')) {
    // ContentEditable (Claude, Gemini)
    el.focus();
    document.execCommand('insertText', false, message.context);
  }
});

// Detect which LLM is active and report to sidepanel
const LLM_DETECT: Record<string, string> = {
  'claude.ai': 'claude',
  'chat.openai.com': 'chatgpt',
  'gemini.google.com': 'gemini',
  'grok.com': 'grok',
  'x.com': 'grok',
};

const hostname = window.location.hostname;
const detected = Object.entries(LLM_DETECT).find(([k]) => hostname.includes(k));
if (detected) {
  chrome.runtime.sendMessage({ type: 'LLM_DETECTED', llm: detected[1] });
}
```

### 5.15 Context Tab UI — src/sidepanel/tabs/Context.tsx

Structure (top to bottom):
1. Greeting: "Good morning / afternoon / evening, [firstName if known from memory]"
2. Detected LLM pill (live, green pulse dot)
3. Input card:
   - Source type selector row (Files active by default): Files | URL | Video | Repo | History
   - File chips area (drag-drop target)
   - Image warning banner (amber, shows when any image is attached)
   - Prompt textarea (min 3 lines, grows to 6)
   - Footer: [+ Memory pill] [Enhance pill (Pro)] ... [Generate button]
4. LLM selector row (shape output for): Claude | GPT-4o | Gemini | Grok | Auto
5. Output card (hidden until generation complete):
   - Filename, timestamp, token count
   - Copy | Save | Inject buttons
   - Token bar (% of target LLM limit used, "X% saved" in accent-primary)

---

## 6. Phase 2 — History Tab

**Goal:** Cross-LLM conversation archive. 2 free chats for trial. Auto-save or manual. Date-grouped. Searchable. Opens in chat view.

### 6.1 Auto-save — src/content/detector.ts (additions)

```typescript
// MutationObserver watches for new message nodes
// Debounce: save at most once per 10 seconds during active conversation
// Save trigger: new assistant message detected
// Also save on: visibilitychange to hidden, beforeunload

const CONVERSATION_SELECTORS: Record<string, {
  container: string;
  userMsg: string;
  assistantMsg: string;
}> = {
  'claude.ai': {
    container: '[data-testid="conversation-turn"]',
    userMsg: '[data-testid="human-turn-text"]',
    assistantMsg: '[data-testid="ai-turn-text"]',
  },
  'chat.openai.com': {
    container: '[data-testid="conversation-turn"]',
    userMsg: '[data-message-author-role="user"] .markdown',
    assistantMsg: '[data-message-author-role="assistant"] .markdown',
  },
  'gemini.google.com': {
    container: 'message-turn',
    userMsg: '.user-query-text',
    assistantMsg: '.model-response-text',
  },
  'grok.com': {
    container: '[class*="message-bubble"]',
    userMsg: '[class*="human"]',
    assistantMsg: '[class*="assistant"]',
  },
};

// Title generation: first 60 chars of first user message
// Preview: first 140 chars of conversation text
// Tags: keyword extraction — check for: code, python, javascript, architecture, 
//       writing, research, design, business, data — set matching tags
```

### 6.2 Free tier gate
```typescript
// Before inserting new history record:
const count = await db.history.count();
const isPro = await checkLicense(); // see Section 8

if (count >= 2 && !isPro) {
  // Block save. Send message to sidepanel to show trial banner.
  chrome.runtime.sendMessage({ type: 'HISTORY_LIMIT_REACHED' });
  return;
}
```

### 6.3 Update logic (for auto-save)
```typescript
// Compute a stable conversation ID from: hostname + URL path (minus query params)
// On each auto-save: check if record with same URL exists
// If exists AND new turn count > stored turn count: UPDATE (spread turns, update updatedAt)
// If exists AND same turn count: skip (no change)
// If not exists: INSERT
```

### 6.4 History Tab UI — src/sidepanel/tabs/History.tsx

Structure:
1. Section label "History"
2. Trial banner (amber) — shown when count >= 2 and free tier, shows "2 of 2 free chats used" + "Unlock Pro" button
3. Search input (full-text search across title + preview + turns content)
4. LLM filter segment: All | Claude | ChatGPT | Gemini | Grok
5. Date groups: Today | Yesterday | This Week | This Month | Older
6. Each history item: LLM dot (colour-coded) | title | relative time | preview | tag chips
7. Click history item → opens chat view (in-panel, back button to list)

**Chat view:**
- Header: LLM name + date + back button
- Conversation rendered as chat bubbles: user right-aligned, assistant left-aligned
- Markdown rendered with marked.js
- Code blocks with highlight.js syntax highlighting
- Per-message: "Copy" button, "Add to context" button (adds turn to Context tab source)
- Bottom: "Delete conversation" button

**LLM colours (dot + border accent):**
- Claude: #c8f135 (lime, consistent with accent-primary in dark, matches brand)
- ChatGPT: #19c37d
- Gemini: #4285f4
- Grok: #f5a623
- Other: #888888

---

## 7. Phase 3 — Memory Tab

**Goal:** Three-tier memory. Snapshots (free) + Static instructions (free) + Personal memory engine (Pro). Pro memory uses vector graph with decay, contradiction resolution, relevance retrieval.

### 7.1 Embedding Worker — src/workers/embedding.worker.ts
```typescript
import { pipeline } from '@xenova/transformers';

// Model: Xenova/all-MiniLM-L6-v2
// Downloads once (~23MB), cached by browser
// Runs in Web Worker — never blocks UI thread

let extractor: any = null;

async function getExtractor() {
  if (!extractor) {
    extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }
  return extractor;
}

self.onmessage = async (event) => {
  const { id, text } = event.data;
  const ext = await getExtractor();
  const output = await ext(text, { pooling: 'mean', normalize: true });
  const embedding = Array.from(output.data) as number[];
  self.postMessage({ id, embedding });
};
```

### 7.2 Vector Store — src/lib/memory/VectorStore.ts
```typescript
// Uses usearch WASM for approximate nearest-neighbour search
// Index is built in memory on startup from stored embeddings in IndexedDB
// Persistent: embeddings serialised as number[] in MemoryNode.embedding
// On startup: load all MemoryNode records with embedding, add to usearch index

import USearch from 'usearch';

export class VectorStore {
  private index: any;
  private idMap: Map<number, number> = new Map(); // usearch internal id → DB record id

  async init(nodes: MemoryNode[]) {
    this.index = new USearch.Index({ metric: 'cos', connectivity: 16, dimensions: 384 });
    for (const node of nodes) {
      if (node.embedding && node.id !== undefined) {
        const vec = new Float32Array(node.embedding);
        const internalId = this.index.size();
        this.index.add(internalId, vec);
        this.idMap.set(internalId, node.id);
      }
    }
  }

  async search(queryEmbedding: number[], topK: number = 20): Promise<Array<{ id: number; score: number }>> {
    const vec = new Float32Array(queryEmbedding);
    const results = this.index.search(vec, topK);
    return results.keys.map((internalId: number, i: number) => ({
      id: this.idMap.get(internalId) ?? -1,
      score: results.distances[i],
    })).filter(r => r.id !== -1);
  }

  add(dbId: number, embedding: number[]) {
    const vec = new Float32Array(embedding);
    const internalId = this.index.size();
    this.index.add(internalId, vec);
    this.idMap.set(internalId, dbId);
  }
}
```

### 7.3 Memory Engine — src/lib/memory/MemoryEngine.ts

#### Write pipeline (called from service worker alarm, every 30 minutes)
```typescript
async function processUnprocessedHistory() {
  const unprocessed = await db.history
    .where('memoryProcessed').equals(0)
    .toArray();

  for (const record of unprocessed) {
    const conversationText = record.turns
      .map(t => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.content}`)
      .join('\n')
      .slice(0, 8000); // truncate for LLM call

    const candidates = await extractFacts(conversationText);
    
    for (const factText of candidates) {
      await writeMemoryNode(factText, record.id!);
    }

    await db.history.update(record.id!, { memoryProcessed: true });
  }
}

async function extractFacts(conversationText: string): Promise<string[]> {
  const prompt = `Extract persistent facts about the user from this conversation.
Focus on: preferences, skills, ongoing projects, constraints, goals, recurring patterns.
Ignore: one-off questions, transient topics, conversational filler.
Do not infer things not clearly stated or implied.
Do not use emojis.

Conversation:
${conversationText}

Return only a JSON array of strings. Each string is one fact. Maximum 8 facts.
Example: ["Prefers Python over JavaScript", "Building a Chrome extension", "Dislikes verbose explanations"]
Return only the JSON array. No explanation. No preamble.`;

  // Route through configured LLM (ollama → webllm → api key)
  const response = await llmRouter.complete(prompt);
  try {
    return JSON.parse(response) as string[];
  } catch {
    return [];
  }
}
```

#### Contradiction resolution and deduplication
```typescript
async function writeMemoryNode(factText: string, sourceId: number) {
  // 1. Embed the candidate fact
  const embedding = await embed(factText);

  // 2. Find nearest neighbours (top 5)
  const neighbours = await vectorStore.search(embedding, 5);
  
  for (const neighbour of neighbours) {
    const existing = await db.memory.get(neighbour.id);
    if (!existing) continue;

    // 3a. Near-duplicate (cosine similarity > 0.85): reinforce, skip insert
    if (neighbour.score > 0.85) {
      await db.memory.update(existing.id!, {
        lastReinforced: new Date(),
        confidence: Math.min(1, existing.confidence + 0.05),
        sourceIds: [...new Set([...existing.sourceIds, sourceId])],
      });
      return;
    }

    // 3b. Potential contradiction or update (similarity 0.55–0.85):
    if (neighbour.score > 0.55) {
      const isContradiction = await checkContradiction(factText, existing.content);
      if (isContradiction) {
        // Add contradicts edge — newer supersedes older
        await db.memory.update(existing.id!, {
          edges: [...existing.edges, {
            targetId: -1, // placeholder, will update after insert
            type: 'supersedes',
            weight: 1,
          }],
          confidence: existing.confidence * 0.5, // reduce confidence of older fact
        });
      }
    }
  }

  // 4. Insert new node
  const newId = await db.memory.add({
    type: 'derived',
    content: factText,
    embedding: Array.from(embedding),
    confidence: 0.7,
    createdAt: new Date(),
    lastReinforced: new Date(),
    sourceIds: [sourceId],
    edges: [],
    suppressed: false,
    pinned: false,
  });

  vectorStore.add(newId, Array.from(embedding));
}

async function checkContradiction(newFact: string, existingFact: string): Promise<boolean> {
  const prompt = `Do these two facts about a user contradict each other?
Fact 1: ${existingFact}
Fact 2: ${newFact}
Reply with only: yes or no`;
  
  const response = await llmRouter.complete(prompt);
  return response.trim().toLowerCase().startsWith('yes');
}
```

#### Decay function
```typescript
// Applied at query time, not storage time — scores decay but nodes are never auto-deleted
function decayScore(baseScore: number, lastReinforced: Date): number {
  const daysSince = (Date.now() - lastReinforced.getTime()) / (1000 * 60 * 60 * 24);
  const lambda = 0.01; // slow decay constant — ~70 days to halve
  return baseScore * Math.exp(-lambda * daysSince);
}
```

#### Retrieval pipeline (called when building context package)
```typescript
async function retrieveRelevantMemories(prompt: string, topK: number = 5): Promise<MemoryNode[]> {
  // 1. Embed the prompt
  const queryEmbedding = await embed(prompt);

  // 2. Vector similarity search — top 20 candidates
  const candidates = await vectorStore.search(queryEmbedding, 20);

  // 3. Load full node records
  const nodes = await Promise.all(
    candidates.map(c => db.memory.get(c.id))
  );

  // 4. Score each candidate
  const scored = nodes
    .filter(Boolean)
    .filter(n => !n!.suppressed)
    .map((node, i) => {
      let score = candidates[i].score; // cosine similarity
      
      // Keyword overlap boost
      const promptWords = new Set(prompt.toLowerCase().split(/\W+/).filter(w => w.length > 3));
      const nodeWords = new Set(node!.content.toLowerCase().split(/\W+/).filter(w => w.length > 3));
      const overlap = [...promptWords].filter(w => nodeWords.has(w)).length;
      score += (overlap / Math.max(promptWords.size, 1)) * 0.3;
      
      // Recency and confidence weighting
      score = decayScore(score, node!.lastReinforced) * node!.confidence;
      
      // Filter out superseded nodes
      const isSuperseded = node!.edges.some(e => e.type === 'supersedes');
      if (isSuperseded) score *= 0.1;
      
      return { node: node!, score };
    })
    .sort((a, b) => b.score - a.score);

  // 5. Always include pinned memories first
  const pinned = await db.memory.where('pinned').equals(1).toArray();
  const topNonPinned = scored.slice(0, topK).map(s => s.node);
  
  return [...pinned, ...topNonPinned.filter(n => !n.pinned)].slice(0, topK + pinned.length);
}
```

### 7.4 Memory Tab UI — src/sidepanel/tabs/Memory.tsx

Three sections, each collapsible:

**Section 1: Saved context files (Snapshots)**
- List of ContextOutput records from db.outputs, date-sorted descending
- Each item: file icon | name | token count | date | target LLM chip
- Click: loads .ctx JSON back into Context tab (restores prompt, source list)
- Long press / right-click: rename, delete

**Section 2: Static instructions**
- List of MemoryNode records with type='static', lime dot
- Add input + Add button
- Each item: editable inline, delete button, "Apply to" LLM selector (all / specific)

**Section 3: Personal memory (Pro)**
- Lime dot = static, amber dot = derived
- Derived memories show source chip: "From Claude conversation"
- Actions per memory: promote to static, edit, delete, "Do not re-derive" (suppresses)
- Pro lock row shown at bottom when no LLM configured: "Connect a local LLM or API key in Control to enable personal memory"
- Model download progress shown here when WebLLM is loading (amber progress bar)

---

## 8. Phase 4 — Control Tab

**Goal:** Local model config, privacy locks, themes, API keys, license management, feedback.

### 8.1 License System — src/lib/license.ts

```typescript
const CF_WORKER_URL = import.meta.env.VITE_CF_WORKER_URL;

interface LicenseStatus {
  valid: boolean;
  tier: 'free' | 'pro';
  devicesActive: number;
  devicesMax: number;
  deviceList: Array<{ fingerprint: string; name: string; activatedAt: string }>;
}

export async function checkLicense(): Promise<LicenseStatus> {
  const { license_key } = await chrome.storage.local.get('license_key');
  if (!license_key) return { valid: false, tier: 'free', devicesActive: 0, devicesMax: 3, deviceList: [] };

  const deviceId = await getDeviceFingerprint();
  
  const response = await fetch(`${CF_WORKER_URL}/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: license_key, deviceId }),
  });

  if (!response.ok) return { valid: false, tier: 'free', devicesActive: 0, devicesMax: 3, deviceList: [] };
  return response.json();
}

export async function activateDevice(key: string): Promise<{ success: boolean; error?: string }> {
  const deviceId = await getDeviceFingerprint();
  const deviceName = `Chrome on ${navigator.platform}`;
  
  const response = await fetch(`${CF_WORKER_URL}/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, deviceId, deviceName }),
  });

  const result = await response.json();
  if (result.success) {
    await chrome.storage.local.set({ license_key: key });
  }
  return result;
}

export async function deactivateDevice(key: string, targetDeviceId?: string): Promise<void> {
  const deviceId = targetDeviceId ?? await getDeviceFingerprint();
  
  await fetch(`${CF_WORKER_URL}/deactivate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, deviceId }),
  });

  if (!targetDeviceId) {
    // Removing self — clear local key
    await chrome.storage.local.remove('license_key');
  }
}
```

### 8.2 Device Fingerprint — src/lib/fingerprint.ts
```typescript
// No PII. Stable across sessions. Regenerated if cleared.
export async function getDeviceFingerprint(): Promise<string> {
  const stored = await chrome.storage.local.get('device_id');
  if (stored.device_id) return stored.device_id;

  // Generate stable ID from browser characteristics
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl');
  const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer = debugInfo ? gl?.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';

  const raw = [
    navigator.language,
    navigator.hardwareConcurrency,
    screen.colorDepth,
    screen.width + 'x' + screen.height,
    renderer,
    new Date().getTimezoneOffset(),
  ].join('|');

  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const id = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);

  await chrome.storage.local.set({ device_id: id });
  return id;
}
```

### 8.3 Cloudflare Worker — cloudflare-worker/license-worker.js
```javascript
// Deploy to Cloudflare Workers. Uses Cloudflare KV namespace: LICENSES
// KV key structure:
//   license:{key} → { tier: 'pro', devicesMax: 3, createdAt: ISO }
//   devices:{key} → { [deviceId]: { name, activatedAt } }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const body = await request.json();

    if (url.pathname === '/validate') {
      return handleValidate(body, env);
    }
    if (url.pathname === '/activate') {
      return handleActivate(body, env);
    }
    if (url.pathname === '/deactivate') {
      return handleDeactivate(body, env);
    }
    return new Response('Not found', { status: 404 });
  }
};

async function handleValidate({ key, deviceId }, env) {
  const licenseRaw = await env.LICENSES.get(`license:${key}`);
  if (!licenseRaw) return json({ valid: false, tier: 'free' });

  const license = JSON.parse(licenseRaw);
  const devicesRaw = await env.LICENSES.get(`devices:${key}`) ?? '{}';
  const devices = JSON.parse(devicesRaw);

  return json({
    valid: true,
    tier: license.tier,
    devicesActive: Object.keys(devices).length,
    devicesMax: license.devicesMax,
    deviceList: Object.entries(devices).map(([fp, d]) => ({ fingerprint: fp, ...d })),
  });
}

async function handleActivate({ key, deviceId, deviceName }, env) {
  const licenseRaw = await env.LICENSES.get(`license:${key}`);
  if (!licenseRaw) return json({ success: false, error: 'Invalid license key' });

  const license = JSON.parse(licenseRaw);
  const devicesRaw = await env.LICENSES.get(`devices:${key}`) ?? '{}';
  const devices = JSON.parse(devicesRaw);

  if (devices[deviceId]) {
    return json({ success: true }); // already activated on this device
  }

  if (Object.keys(devices).length >= license.devicesMax) {
    return json({ success: false, error: 'Device limit reached', deviceList: Object.entries(devices).map(([fp, d]) => ({ fingerprint: fp, ...d })) });
  }

  devices[deviceId] = { name: deviceName, activatedAt: new Date().toISOString() };
  await env.LICENSES.put(`devices:${key}`, JSON.stringify(devices));
  return json({ success: true });
}

async function handleDeactivate({ key, deviceId }, env) {
  const devicesRaw = await env.LICENSES.get(`devices:${key}`) ?? '{}';
  const devices = JSON.parse(devicesRaw);
  delete devices[deviceId];
  await env.LICENSES.put(`devices:${key}`, JSON.stringify(devices));
  return json({ success: true });
}

function json(data) {
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
  });
}
```

### 8.4 LLM Router — src/lib/llm/router.ts
```typescript
// Priority: Ollama → WebLLM → API key (user-configured in Control)
// Never falls back silently — always tells UI which path is being used

export async function complete(prompt: string, systemPrompt?: string): Promise<string> {
  const config = await getLLMConfig(); // reads chrome.storage.local key 'llm_config'

  if (config.ollama?.enabled) {
    return ollamaComplete(prompt, config.ollama.endpoint, config.ollama.model, systemPrompt);
  }
  if (config.webllm?.enabled) {
    return webllmComplete(prompt, systemPrompt);
  }
  if (config.apiKey?.provider && config.apiKey?.key) {
    return apiKeyComplete(prompt, config.apiKey.provider, config.apiKey.key, systemPrompt);
  }

  throw new Error('NO_LLM_CONFIGURED');
  // Callers catch this and show: "Connect a local LLM or API key in Control to use this feature"
}
```

**API key storage transparency:**
When user enters an API key: show this message once, permanently dismissable:
> "Your API key is stored in your browser's secure extension storage. It never leaves your device and is never sent to Nexus servers. All LLM calls go directly from your browser to the provider."

### 8.5 Ollama integration — src/lib/llm/ollama.ts
```typescript
// GET http://localhost:11434/api/tags → list available models
// POST http://localhost:11434/api/generate → streamed response
// Default endpoint: http://localhost:11434
// User can override endpoint in Control (for non-default Ollama installs)

async function listModels(endpoint: string): Promise<string[]> {
  const res = await fetch(`${endpoint}/api/tags`);
  const data = await res.json();
  return data.models.map((m: any) => m.name);
}
```

### 8.6 WebLLM — src/lib/llm/webllm.ts
```typescript
// Uses @mlc-ai/web-llm (import as needed — heavy, load lazily)
// Default model: Phi-3.5-mini-instruct-q4f16_1 (~2GB download, cached after first load)
// Check WebGPU availability first:

export function isWebGPUSupported(): boolean {
  return 'gpu' in navigator;
}

// If WebGPU not available: disable WebLLM option in Control, show message:
// "WebLLM requires WebGPU which is not available on this device. Use Ollama or an API key instead."

// Model download progress: emit events that Control tab renders as progress bar
```

### 8.7 Control Tab UI — src/sidepanel/tabs/Control.tsx

Sections (scrollable):
1. **Stats row:** Tokens generated | Chats saved | Memories stored
2. **Local model card:** Live status (green pulse) | model name | endpoint | speed. Config: Ollama endpoint input + model dropdown + test connection. OR WebLLM toggle with download progress.
3. **API keys (Pro):** Provider selector (Anthropic | OpenAI | Google | Custom). Key input (masked, reveal toggle). Storage transparency message (shown once). GitHub PAT input (for private repo access).
4. **Privacy lock:** Three toggles — Lock history | Lock memory | Lock control. Set/change PIN. PIN stored as SHA-256 hash in chrome.storage.local.
5. **Theme:** 2-column grid of theme thumbnails (Forge selected by default). Custom upload slot.
6. **License:** Masked key + tier badge. Device count. Device list with "Remove this device" and "Remove" per device. Link to add more devices (Gumroad add-on page).
7. **Feedback:** Text input + Send (POST to Cloudflare Worker /feedback endpoint, or mailto: fallback).

---

## 9. Service Worker — src/background/service_worker.ts

```typescript
// Responsibilities:
// 1. Open side panel on extension icon click
// 2. Fetch URLs on behalf of content script (avoids CORS)
// 3. Fire alarm for memory processing every 30 minutes
// 4. Route messages between content scripts and sidepanel

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FETCH_URL') {
    fetch(message.url)
      .then(r => r.text())
      .then(html => sendResponse({ html }))
      .catch(err => sendResponse({ error: err.message }));
    return true; // keep channel open for async response
  }
  
  if (message.type === 'LLM_DETECTED') {
    // Forward to sidepanel
    chrome.runtime.sendMessage(message);
  }
});

// Memory processing alarm
chrome.alarms.create('memory-processing', { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'memory-processing') {
    // Check if Pro and LLM configured before running
    const isPro = await checkLicense().then(s => s.valid);
    if (!isPro) return;
    // Import and run memory engine
    const { processUnprocessedHistory } = await import('./memory/MemoryEngine');
    await processUnprocessedHistory();
  }
});
```

---

## 10. Build Phases — Execution Order

### Phase 1 — Context Tab (build this first, get it working end to end)
1. Project scaffold (manifest, vite config, package.json, folder structure)
2. Design tokens CSS file, theme hook, App.tsx with bottom nav
3. Dexie schema and db.ts
4. Extractor pipeline: router → zip → docx → pptx → pdf → code → image
5. URL + video + repo handlers
6. Heuristic importance scoring
7. Formatter (free tier, no enhancement)
8. Context Tab UI — all states: empty, files added, generating, output ready
9. Content script detector + inject mechanism
10. Test inject on Claude, ChatGPT, Gemini
11. Pro enhancement (passes 1, 2, 3) — gated behind license check
12. LLM router — Ollama path first (most common Pro user path)

### Phase 2 — History Tab
1. Content script additions: MutationObserver, conversation capture
2. Save/update logic with free tier gate
3. History Tab UI: list, search, filter, date groups
4. Chat viewer UI: markdown render, syntax highlight, copy/add-to-context per turn

### Phase 3 — Memory Tab
1. Embedding worker (transformers.js)
2. VectorStore (usearch WASM)
3. MemoryEngine: extract facts, write pipeline, deduplication, contradiction check
4. Retrieval pipeline with decay and reranking
5. Service worker alarm for background processing
6. Memory Tab UI: all three sections, Pro lock row

### Phase 4 — Control Tab
1. License system (license.ts, fingerprint.ts)
2. Cloudflare Worker (deploy separately, test against it)
3. LLM router: Ollama → WebLLM → API key
4. Control Tab UI: all sections
5. Theme system (CSS vars switching)
6. Privacy lock (PIN hashing, lock overlay component)

### v1.0 Integration
1. Wire memory retrieval into Context generation (inject top-K memories)
2. Wire History "Add to context" button into Context tab
3. Wire Memory snapshots load-into-context flow
4. End-to-end test: free tier (no license) — verify nothing Pro bleeds through
5. End-to-end test: Pro tier — full flow from attach → enhance → inject → save to memory
6. Chrome Web Store listing prep (see below)

---

## 11. Chrome Web Store Submission

### Required assets
- 1280x800 or 640x400 screenshots (at least 3): Context tab, History tab, Memory tab
- 440x280 promotional tile
- Privacy policy URL (must state: all data local, no server storage, API keys never transmitted)

### Short description (132 chars max)
```
Your AI memory and context layer. Local-first, privacy-first. Works with Claude, ChatGPT, Gemini, Grok and more.
```

### Privacy policy must include
- All conversation history stored locally on device only
- API keys stored in browser extension storage, never transmitted to Nexus servers
- License key validation pings Cloudflare Worker with hashed device fingerprint only — no conversation content, no personal data
- No analytics, no tracking, no training data collection

---

## 12. Common Mistakes — Do Not Make These

1. **Never hardcode any LLM API key or provider URL.** All provider config comes from user input in Control tab, stored in chrome.storage.local, read at runtime.
2. **Never use emoji in any string passed to an LLM as part of a prompt.**
3. **Never block the main thread with file processing.** All heavy work goes in extractor.worker.ts or embedding.worker.ts.
4. **Never call the Cloudflare Worker with any user conversation content.** Only license key + device fingerprint.
5. **Never delete memory nodes automatically.** Mark as superseded, reduce confidence, but preserve. User deletes manually.
6. **Never show Pro UI elements to free users without a lock/upgrade prompt.** Free users must see clearly what is and isn't available without feeling cheated.
7. **Never make the free tier feel broken.** Context packaging (without LLM enhancement) must work fully, beautifully, for free users.
8. **Always handle the NO_LLM_CONFIGURED error gracefully.** Show: "Connect a local LLM or API key in Control to use this feature." Never crash or show a raw error.
9. **Content script selectors will break when LLM sites update their HTML.** Pin selector versions in comments with the date they were last verified.
10. **Test the inject mechanism on all four supported LLMs before shipping.** The inject is the core magic — it must work.

---

*End of Nexus_Orchestrator.md — v1.0.0-pre*  
*Update this document whenever a technical decision changes. This document is the source of truth.*
