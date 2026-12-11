# Nexus Privacy Policy

**Effective date:** 2026-12-11

Nexus is a local-first Chrome extension. All context packaging, file parsing, and settings storage run locally inside your browser.

## Data Storage
- **Local storage only:** Generated context snapshots, outputs, and preferences (such as theme selection and detected LLM state) are stored locally in your browser using IndexedDB and `chrome.storage.local`.
- **No Nexus backend:** Nexus does not operate a remote server and does not collect, store, or transmit your files, prompts, or browsing history to Nexus.

## Network Requests
Nexus only makes outbound network requests when you explicitly trigger a feature that fetches remote content:
- **URL import:** Fetches the public `https://` URL you enter directly from your browser to extract readable article text. Localhost and private network URLs are blocked.
- **GitHub Repo import:** Requests repository metadata and source file contents from `https://api.github.com` for the repository you specify (using an optional personal access token only if you configure one locally in `chrome.storage.local`).

## Permissions Explained
- `storage`: Saves user preferences and local extension state.
- `sidePanel`: Displays the Nexus UI in Chrome's side panel.
- `activeTab` & `scripting`: Injects your generated context package into the active supported LLM chat input (`claude.ai`, `chatgpt.com`, `chat.openai.com`, `gemini.google.com`, `grok.com`, `x.com`) when you click **Inject**.

## Analytics & Tracking
- Nexus includes **no** analytics, telemetry, ads, or third-party tracking scripts.
