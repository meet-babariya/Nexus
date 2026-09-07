const INJECT_SELECTORS: Record<string, string[]> = {
  'claude.ai': ['div[contenteditable="true"].ProseMirror'],
  'chat.openai.com': ['#prompt-textarea', 'textarea[data-testid="prompt-textarea"]'],
  'chatgpt.com': ['#prompt-textarea', 'textarea[data-testid="prompt-textarea"]', 'div#prompt-textarea'],
  'gemini.google.com': ['rich-textarea .ql-editor', 'div.ql-editor[contenteditable="true"]'],
  'grok.com': ['textarea[data-testid="tweetTextarea_0"]', 'div[contenteditable="true"]'],
  'x.com': ['textarea[data-testid="tweetTextarea_0"]', 'div[contenteditable="true"]'],
};

function findInput(hostname: string): HTMLElement | null {
  const key = Object.keys(INJECT_SELECTORS).find((k) => hostname.includes(k));
  if (!key) return null;

  for (const selector of INJECT_SELECTORS[key]) {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el) return el;
  }
  return null;
}

function injectText(el: HTMLElement, text: string): void {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const input = el as HTMLTextAreaElement | HTMLInputElement;
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(input, text);
    } else {
      input.value = text;
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }

  if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
    el.focus();
    el.dispatchEvent(
      new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: text,
      })
    );
    if (document.execCommand) {
      document.execCommand('insertText', false, text);
    } else {
      el.textContent = text;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'INJECT_CONTEXT') return false;

  const el = findInput(window.location.hostname);
  if (!el) {
    sendResponse({ error: 'Could not find the chat input on this page.' });
    return false;
  }

  try {
    injectText(el, message.context);
    sendResponse({ success: true });
  } catch (err) {
    sendResponse({
      error: err instanceof Error ? err.message : 'Failed to inject context.',
    });
  }

  return false;
});

const LLM_DETECT: Record<string, string> = {
  'claude.ai': 'claude',
  'chat.openai.com': 'chatgpt',
  'chatgpt.com': 'chatgpt',
  'gemini.google.com': 'gemini',
  'grok.com': 'grok',
  'x.com': 'grok',
};

const hostname = window.location.hostname;
const detected = Object.entries(LLM_DETECT).find(([k]) => hostname.includes(k));
if (detected) {
  chrome.runtime.sendMessage({ type: 'LLM_DETECTED', llm: detected[1] });
}
