const CHATGPT_SELECTORS = [
  'div#prompt-textarea[contenteditable="true"]',
  'div.ProseMirror[contenteditable="true"]',
  '[data-testid="prompt-textarea"][contenteditable="true"]',
  'textarea[data-testid="prompt-textarea"]',
  'textarea[name="prompt-textarea"]',
  '#prompt-textarea',
  'form [contenteditable="true"]',
  'main [contenteditable="true"]',
  'form textarea',
  'main textarea',
  '[role="textbox"][contenteditable="true"]',
];

const INJECT_SELECTORS: Record<string, string[]> = {
  'claude.ai': [
    'div[contenteditable="true"].ProseMirror',
    'fieldset [contenteditable="true"]',
    'main [contenteditable="true"]',
  ],
  'chat.openai.com': CHATGPT_SELECTORS,
  'chatgpt.com': CHATGPT_SELECTORS,
  'gemini.google.com': [
    'rich-textarea .ql-editor',
    'div.ql-editor[contenteditable="true"]',
    'rich-textarea [contenteditable="true"]',
    'main [contenteditable="true"]',
  ],
  'grok.com': [
    'textarea[data-testid="tweetTextarea_0"]',
    'form textarea',
    'form [contenteditable="true"]',
    'div[contenteditable="true"]',
  ],
  'x.com': [
    'textarea[data-testid="tweetTextarea_0"]',
    'form textarea',
    'div[contenteditable="true"]',
  ],
};

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findInput(hostname: string): HTMLElement | null {
  const key = Object.keys(INJECT_SELECTORS).find((k) => hostname.includes(k));
  if (!key) return null;

  for (const selector of INJECT_SELECTORS[key]) {
    const matches = document.querySelectorAll<HTMLElement>(selector);
    for (const el of matches) {
      if (isElementVisible(el)) return el;
    }
  }
  return null;
}

function placeCaretAtEnd(el: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function setParagraphContent(el: HTMLElement, text: string): void {
  const fragment = document.createDocumentFragment();
  const lines = text.split('\n');
  for (const line of lines) {
    const p = document.createElement('p');
    if (line.length > 0) {
      p.textContent = line;
    } else {
      p.appendChild(document.createElement('br'));
    }
    fragment.appendChild(p);
  }
  el.replaceChildren(fragment);
}

function injectText(el: HTMLElement, text: string): boolean {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const input = el as HTMLTextAreaElement | HTMLInputElement;
    const proto =
      el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(input, text);
    } else {
      input.value = text;
    }
    input.focus();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return input.value.length > 0;
  }

  if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
    const previousLength = (el.textContent ?? '').length;
    el.focus();
    placeCaretAtEnd(el);

    // ProseMirror (ChatGPT/Claude) and Quill handle synthetic paste events cleanly even when sidepanel holds focus
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      el.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: dt,
          bubbles: true,
          cancelable: true,
        })
      );
    } catch {
      // Ignore if ClipboardEvent/DataTransfer construction is restricted
    }

    if ((el.textContent ?? '').length > previousLength) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    // Fallback 1: execCommand with an explicit selection inside the editor
    placeCaretAtEnd(el);
    const inserted =
      typeof document.execCommand === 'function' &&
      document.execCommand('insertText', false, text);

    if (inserted && (el.textContent ?? '').length > previousLength) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    // Fallback 2: directly populate paragraph nodes so ProseMirror/Quill MutationObserver picks up the text
    setParagraphContent(el, text);
    placeCaretAtEnd(el);
    el.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: text,
      })
    );
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return (el.textContent ?? '').trim().length > 0;
  }

  return false;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'INJECT_CONTEXT') return false;

  const el = findInput(window.location.hostname);
  if (!el) {
    sendResponse({ error: 'Could not find a visible chat input on this page.' });
    return false;
  }

  try {
    const ok = injectText(el, message.context);
    if (!ok) {
      sendResponse({ error: 'Could not insert context into the chat input.' });
      return false;
    }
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
