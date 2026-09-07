# Nexus

A Chrome extension (Manifest V3) that packages files and web content into structured context for LLMs. Local-first, privacy-first — all data stays in your browser.

## Features

- **Context tab** — Upload files (drag & drop), fetch URLs, generate JSON context, copy, inject into Claude/ChatGPT/Gemini/Grok, or save to memory
- **History tab** — View previously saved context outputs
- **Memory tab** — Browse saved context snapshots
- **Control tab** — Theme settings (system / dark / light)

## Development

```bash
npm install
npm run dev    # watch mode — load dist/ as unpacked extension in Chrome
npm run build  # production build
```

### Load in Chrome

1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** and select the `dist/` folder

## Project structure

```
src/
  background/     Service worker
  content/        LLM page detection & context injection
  sidepanel/      React UI
  lib/            Extractors, formatter, IndexedDB (Dexie)
```

## Supported file types

- Text / code files (direct read)
- `.docx` (via mammoth)
- `.zip` archives (text files inside)
- Images (metadata only — attach directly to the LLM for vision)
- URLs (via Readability extraction)
- `.pdf` — not yet supported (shows a warning)

## Privacy

- No Nexus backend — data stored in IndexedDB and `chrome.storage.local`
- URL fetching only allows public HTTPS URLs (no localhost/private IPs)
- No external font or analytics requests from the side panel

## Roadmap

See `Nexus_Orchestrator.md` for the full build plan. Remaining work includes conversation history capture, semantic memory, PDF extraction, GitHub repo import, and Pro/LLM routing features.
