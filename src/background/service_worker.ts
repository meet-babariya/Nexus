// Service Worker

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

const ALLOWED_FETCH_PROTOCOLS = new Set(['https:']);

function isAllowedFetchUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!ALLOWED_FETCH_PROTOCOLS.has(parsed.protocol)) return false;
    const host = parsed.hostname;
    if (host === 'localhost' || host.endsWith('.local')) return false;
    if (/^(10|127|172\.(1[6-9]|2\d|3[01])|192\.168)\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'FETCH_URL') {
    if (!message.url || !isAllowedFetchUrl(message.url)) {
      sendResponse({ error: 'Only public HTTPS URLs are allowed.' });
      return false;
    }

    fetch(message.url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.text();
      })
      .then((html) => sendResponse({ html }))
      .catch((err) => sendResponse({ error: err instanceof Error ? err.message : 'Fetch failed' }));
    return true;
  }

  if (message.type === 'LLM_DETECTED' && message.llm) {
    chrome.storage.local.set({ detected_llm: message.llm });
    chrome.runtime.sendMessage(message).catch(() => {});
  }

  return false;
});
