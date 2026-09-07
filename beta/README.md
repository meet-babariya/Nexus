# Nexus Beta

**Version:** 1.0.0-beta

A Chrome extension (Manifest V3) that packages files and web content into structured context for LLMs. Local-first, privacy-first — all data stays in your browser.

---

## ✨ Current Features (Beta)

- **Context tab** — Upload files (drag & drop), fetch URLs, generate JSON context, copy, inject into Claude/ChatGPT/Gemini/Grok, or save to memory
- **History tab** — View previously saved context outputs
- **Memory tab** — Browse saved context snapshots
- **Control tab** — Theme settings (system / dark / light)
- **Side panel** — React-based UI for interacting with the extension
- **Content script** — Page detection on supported LLM platforms (Claude, ChatGPT, Gemini, Grok, X/Twitter)
- **Background service worker** — File extraction and context generation
- **File type support** — Text/code, .docx (via mammoth), .zip archives, images (metadata), URLs (via Readability), PDF warning

---

## 🛠️ Technical Details

- **Manifest V3** with modular service worker
- **IndexedDB** (Dexie) for persistent storage
- **React 18** with Vite build tooling
- **Highlight.js** for code highlighting
- **PDF.js** for PDF metadata
- **mozilla/readability** for URL content extraction
- **Mammoth** for .docx processing
- **JSZip** for archive handling

---

## 📦 Build & Development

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

---

## 🚧 Roadmap (Coming Soon)

- Conversation history capture
- Semantic memory with vector search
- PDF text extraction
- GitHub repository import
- Pro tier / LLM routing features
- Mobile companion extension
- Collaborative context sharing
- Advanced search and filtering

---

## 🔒 Privacy

- No Nexus backend — data stored in IndexedDB and `chrome.storage.local`
- URL fetching only allows public HTTPS URLs
- No external font or analytics requests from the side panel
- All processing happens locally in your browser