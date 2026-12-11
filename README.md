# Nexus

A Chrome extension (Manifest V3) that packages files, PDFs, URLs, and GitHub repositories into structured context for LLMs. Local-first, privacy-first — all data stays in your browser.

## Features

- **Context tab** — Upload files (drag & drop), extract PDFs (`pdfjs-dist`), fetch public HTTPS URLs, import GitHub repositories with a configurable token budget, generate `.ctx` JSON context, copy, inject directly into Claude/ChatGPT/Gemini/Grok, or save snapshots
- **History tab** — View previously saved context outputs
- **Memory tab** — Browse saved context snapshots
- **Control tab** — Theme settings (system / dark / light)

## Supported Sources

- Text & code files (direct read)
- `.pdf` (local page-by-page extraction via `pdfjs-dist`; scanned PDFs show a warning)
- `.docx` (via `mammoth`)
- `.zip` archives (text files inside, with expandable file list)
- Images (filename and size metadata — attach images directly to the LLM for vision)
- Public `https://` URLs (via `@mozilla/readability`)
- GitHub repositories (`https://github.com/owner/repo` or `owner/repo`)

## Development

```bash
npm install
npm run dev      # watch mode — load dist/ as unpacked extension in Chrome
npm run build    # production build into dist/
npm run package  # build, clean dist/, and create release/nexus-v<version>.zip
```

### Load Locally in Chrome

1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** and select the `dist/` folder

## Free Distribution & Deployment

Nexus has no backend server and runs 100% in the browser, so you can share and deploy it for free:

1. **Direct ZIP / GitHub Releases (\$0, instant, no review wait)**
   - Run `npm run package` to generate `release/nexus-v1.0.0.zip`.
   - Upload the `.zip` to GitHub Releases (or share it directly). Anyone can unzip it and load the extracted folder via `chrome://extensions` → **Developer mode** → **Load unpacked**.
2. **Microsoft Edge Add-ons (\$0 registration fee, public store install)**
   - Supports Manifest V3 Chromium extensions directly with zero developer registration fee. Upload `release/nexus-v1.0.0.zip` in Partner Center (`partner.microsoft.com/dashboard/microsoftedge`) along with `PRIVACY.md`.
3. **Chrome Web Store (\$5 one-time Google developer fee, free to host & install)**
   - Upload `release/nexus-v1.0.0.zip` in the Chrome Web Store Developer Dashboard and link `PRIVACY.md`.

## Privacy

See [PRIVACY.md](./PRIVACY.md). All data stays in browser IndexedDB and `chrome.storage.local`.

## Roadmap

See `Nexus_Orchestrator.md` for the full build plan. Remaining work includes conversation history capture, semantic memory, Pro/LLM routing features, and additional extractors (`.pptx`, `.xlsx`, YouTube transcripts).
