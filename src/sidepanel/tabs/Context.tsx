import React, { useState, useCallback } from 'react';
import { LLMSelector } from '../components/LLMSelector';
import { FileChip } from '../components/FileChip';
import { OutputCard } from '../components/OutputCard';
import { processFile, extractFromHtml, SourceUnit } from '../../lib/extractor/router';
import { extractGitHubRepo } from '../../lib/extractor/repo';
import { formatContext, stringifyForLLM } from '../../lib/formatter';
import { TOKEN_LIMITS, resolveLLM, LLM_LABELS, type LLMId } from '../../lib/llm';
import { useDetectedLLM } from '../hooks/useDetectedLLM';
import { db } from '../../lib/db/db';

interface ContextOutput {
  filename: string;
  timestamp: string;
  tokenCount: number;
  json: string;
}

type InputMode = 'files' | 'url' | 'repo';

export const ContextTab = () => {
  const detectedLLM = useDetectedLLM();
  const [llm, setLlm] = useState<LLMId>('auto');
  const [prompt, setPrompt] = useState('');
  const [files, setFiles] = useState<SourceUnit[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [output, setOutput] = useState<ContextOutput | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>('files');
  const [urlInput, setUrlInput] = useState('');
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [repoInput, setRepoInput] = useState('');
  const [repoBudget, setRepoBudget] = useState(8000);
  const [isFetchingRepo, setIsFetchingRepo] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const effectiveLlm = resolveLLM(llm, detectedLLM);
  const llmLabel = llm === 'auto'
    ? detectedLLM
      ? `Auto (${LLM_LABELS[detectedLLM as LLMId] ?? detectedLLM})`
      : 'Auto Detect'
    : LLM_LABELS[llm];

  const addFiles = useCallback(async (fileList: File[]) => {
    if (!fileList.length) return;
    const newUnits = await Promise.all(fileList.map(processFile));
    setFiles((prev) => [...prev, ...newUnits]);
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    await addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length) await addFiles(dropped);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleFetchUrl = async () => {
    const url = urlInput.trim();
    if (!url) return;

    setIsFetchingUrl(true);
    setStatusMessage(null);

    try {
      const response = await chrome.runtime.sendMessage({ type: 'FETCH_URL', url });
      if (response?.error) throw new Error(response.error);
      const unit = extractFromHtml(response.html, url);
      setFiles((prev) => [...prev, unit]);
      setUrlInput('');
      setInputMode('files');
      setStatusMessage(`Added content from ${url}`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to fetch URL.');
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleFetchRepo = async () => {
    const repo = repoInput.trim();
    if (!repo) return;

    setIsFetchingRepo(true);
    setStatusMessage(null);

    try {
      const unit = await extractGitHubRepo(repo, { tokenBudget: repoBudget });
      setFiles((prev) => [...prev, unit]);
      setRepoInput('');
      setInputMode('files');
      const count = unit.children?.length ?? 0;
      setStatusMessage(
        `Imported ${unit.name} (${count} file${count === 1 ? '' : 's'}, ${unit.metadata.extractedTokens.toLocaleString()} tokens).`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to import repository.');
    } finally {
      setIsFetchingRepo(false);
    }
  };

  const handleGenerate = () => {
    setIsGenerating(true);
    setStatusMessage(null);

    try {
      const ctx = formatContext(prompt, effectiveLlm, files);
      setOutput({
        filename: `context_${Date.now()}.ctx`,
        timestamp: new Date().toLocaleString(),
        tokenCount: ctx.token_estimate,
        json: stringifyForLLM(ctx),
      });
    } finally {
      setIsGenerating(false);
    }
  };

  function injectContextInPage(text: string): { success?: boolean; error?: string } {
    const chatgptSelectors = [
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
      '[contenteditable="true"]',
      'textarea',
    ];
    const selectorsByHost: Record<string, string[]> = {
      'claude.ai': [
        'div[contenteditable="true"].ProseMirror',
        'fieldset [contenteditable="true"]',
        'main [contenteditable="true"]',
        '[contenteditable="true"]',
      ],
      'chat.openai.com': chatgptSelectors,
      'chatgpt.com': chatgptSelectors,
      'gemini.google.com': [
        'rich-textarea .ql-editor',
        'div.ql-editor[contenteditable="true"]',
        'rich-textarea [contenteditable="true"]',
        'main [contenteditable="true"]',
        '[contenteditable="true"]',
      ],
      'grok.com': [
        'textarea[data-testid="tweetTextarea_0"]',
        'form textarea',
        'form [contenteditable="true"]',
        'div[contenteditable="true"]',
        'textarea',
      ],
      'x.com': [
        'textarea[data-testid="tweetTextarea_0"]',
        'form textarea',
        'div[contenteditable="true"]',
        'textarea',
      ],
    };

    const isVisible = (el: HTMLElement): boolean => {
      if (!el.isConnected) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const queryDeep = (root: Document | ShadowRoot, selector: string): HTMLElement[] => {
      const results = Array.from(root.querySelectorAll<HTMLElement>(selector));
      const all = root.querySelectorAll('*');
      for (const node of all) {
        if (node.shadowRoot) {
          results.push(...queryDeep(node.shadowRoot, selector));
        }
      }
      return results;
    };

    const hostname = window.location.hostname;
    const hostKey = Object.keys(selectorsByHost).find((k) => hostname.includes(k));
    if (!hostKey) {
      return { error: 'Open a supported LLM page (Claude, ChatGPT, Gemini, or Grok) and try again.' };
    }

    let targetEl: HTMLElement | null = null;
    for (const selector of selectorsByHost[hostKey]) {
      for (const candidate of queryDeep(document, selector)) {
        if (isVisible(candidate)) {
          targetEl = candidate;
          break;
        }
      }
      if (targetEl) break;
    }

    if (!targetEl) {
      return { error: 'Could not find a visible chat input on this page.' };
    }

    if (targetEl.tagName === 'TEXTAREA' || targetEl.tagName === 'INPUT') {
      const input = targetEl as HTMLTextAreaElement | HTMLInputElement;
      const proto =
        targetEl.tagName === 'TEXTAREA'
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
      return input.value.length > 0
        ? { success: true }
        : { error: 'Could not insert context into the chat input.' };
    }

    if (targetEl.isContentEditable || targetEl.hasAttribute('contenteditable')) {
      const placeCaret = (el: HTMLElement) => {
        const selection = window.getSelection();
        if (!selection) return;
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      };

      const prevLength = (targetEl.textContent ?? '').length;
      targetEl.focus();
      placeCaret(targetEl);

      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        targetEl.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData: dt,
            bubbles: true,
            cancelable: true,
          })
        );
      } catch {
        // Ignore if ClipboardEvent/DataTransfer is unavailable
      }

      if ((targetEl.textContent ?? '').length > prevLength) {
        targetEl.dispatchEvent(new Event('input', { bubbles: true }));
        return { success: true };
      }

      placeCaret(targetEl);
      const execOk =
        typeof document.execCommand === 'function' &&
        document.execCommand('insertText', false, text);
      if (execOk && (targetEl.textContent ?? '').length > prevLength) {
        targetEl.dispatchEvent(new Event('input', { bubbles: true }));
        return { success: true };
      }

      const fragment = document.createDocumentFragment();
      for (const line of text.split('\n')) {
        const p = document.createElement('p');
        if (line.length > 0) {
          p.textContent = line;
        } else {
          p.appendChild(document.createElement('br'));
        }
        fragment.appendChild(p);
      }
      targetEl.replaceChildren(fragment);
      placeCaret(targetEl);
      targetEl.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          inputType: 'insertText',
          data: text,
        })
      );
      targetEl.dispatchEvent(new Event('change', { bubbles: true }));
      return (targetEl.textContent ?? '').trim().length > 0
        ? { success: true }
        : { error: 'Could not insert context into the chat input.' };
    }

    return { error: 'Found an unsupported chat input element.' };
  }

  const handleInject = () => {
    if (!output) return;
    setStatusMessage(null);

    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id) {
        setStatusMessage('No active tab found.');
        return;
      }

      if (!chrome.scripting?.executeScript) {
        setStatusMessage(
          'Reload Nexus in chrome://extensions (pointing to Nexus\\dist), then try Inject again.'
        );
        return;
      }

      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: activeTab.id },
          func: injectContextInPage,
          args: [output.json],
        });

        const result = results[0]?.result;
        if (result?.success) {
          setStatusMessage('Context injected successfully.');
          return;
        }

        setStatusMessage(result?.error ?? 'Could not find a visible chat input on this page.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to inject context.';
        setStatusMessage(`Inject error: ${msg}`);
      }
    });
  };

  const handleSave = async () => {
    if (!output) return;
    setStatusMessage(null);

    try {
      await db.outputs.add({
        name: output.filename,
        createdAt: new Date(),
        targetLLM: effectiveLlm,
        tokenEstimate: output.tokenCount,
        ctxJson: output.json,
        savedToMemory: true,
      });

      await db.memory.add({
        type: 'snapshot',
        content: output.json.slice(0, 2000),
        confidence: 1,
        createdAt: new Date(),
        lastReinforced: new Date(),
        sourceIds: [],
        edges: [],
        suppressed: false,
        pinned: false,
        snapshotMeta: {
          tokenCount: output.tokenCount,
          targetLLM: effectiveLlm,
          sourceFileNames: files.map((f) => f.name),
          ctxJson: output.json,
        },
      });

      setStatusMessage('Saved to memory.');
    } catch {
      setStatusMessage('Failed to save to memory.');
    }
  };

  return (
    <div className="flex flex-col h-full animate-fade-in pb-20">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <h2 className="section-label">Context</h2>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-primary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-primary"></span>
          </span>
          <span className="text-xs text-text-secondary font-medium tracking-wide">
            {llmLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1">
        <div className="flex flex-col bg-card border border-border-primary rounded-xl p-3 shadow-card">
          <div className="flex gap-2 mb-3 border-b border-border-secondary pb-3">
            <button
              onClick={() => setInputMode('files')}
              className={`flex-1 text-center py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                inputMode === 'files'
                  ? 'text-text-primary bg-border-active'
                  : 'text-text-muted hover:text-text-primary hover:bg-border-primary'
              }`}
            >
              Files
            </button>
            <button
              onClick={() => setInputMode('url')}
              className={`flex-1 text-center py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                inputMode === 'url'
                  ? 'text-text-primary bg-border-active'
                  : 'text-text-muted hover:text-text-primary hover:bg-border-primary'
              }`}
            >
              URL
            </button>
            <button
              onClick={() => setInputMode('repo')}
              className={`flex-1 text-center py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                inputMode === 'repo'
                  ? 'text-text-primary bg-border-active'
                  : 'text-text-muted hover:text-text-primary hover:bg-border-primary'
              }`}
            >
              Repo
            </button>
          </div>

          {inputMode === 'url' ? (
            <div className="flex flex-col gap-2 mb-3">
              <input
                type="url"
                placeholder="https://example.com/article"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full bg-input text-text-primary text-sm p-3 rounded-lg border border-border-secondary focus:border-accent-primary focus:outline-none"
              />
              <button
                onClick={handleFetchUrl}
                disabled={isFetchingUrl || !urlInput.trim()}
                className="px-4 py-1.5 bg-btn-primary-bg text-btn-primary-text font-bold text-xs rounded-lg uppercase tracking-wider hover:bg-accent-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isFetchingUrl ? 'Fetching...' : 'Add URL'}
              </button>
            </div>
          ) : inputMode === 'repo' ? (
            <div className="flex flex-col gap-2 mb-3">
              <input
                type="text"
                placeholder="https://github.com/owner/repo or owner/repo"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                className="w-full bg-input text-text-primary text-sm p-3 rounded-lg border border-border-secondary focus:border-accent-primary focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] text-text-muted uppercase tracking-wider font-semibold">
                  Token budget
                </label>
                <div className="flex gap-1">
                  {[4000, 8000, 16000, 32000].map((budget) => (
                    <button
                      key={budget}
                      type="button"
                      onClick={() => setRepoBudget(budget)}
                      className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors ${
                        repoBudget === budget
                          ? 'bg-border-active text-text-primary'
                          : 'text-text-muted hover:text-text-primary hover:bg-border-primary'
                      }`}
                    >
                      {budget / 1000}k
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={handleFetchRepo}
                disabled={isFetchingRepo || !repoInput.trim()}
                className="px-4 py-1.5 bg-btn-primary-bg text-btn-primary-text font-bold text-xs rounded-lg uppercase tracking-wider hover:bg-accent-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isFetchingRepo ? 'Importing...' : 'Import Repo'}
              </button>
            </div>
          ) : files.length > 0 ? (
            <div className="flex flex-col gap-2 mb-3 max-h-40 overflow-y-auto">
              {files.map((file) => (
                <FileChip key={file.id} file={file} onRemove={() => removeFile(file.id)} />
              ))}
            </div>
          ) : (
            <label
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center py-8 mb-3 border-2 border-dashed rounded-lg cursor-pointer transition-all ${
                isDragging
                  ? 'border-accent-primary bg-border-primary/30'
                  : 'border-border-secondary hover:border-accent-primary hover:bg-border-primary/20'
              }`}
            >
              <span className="text-2xl mb-2 opacity-50">📁</span>
              <span className="text-xs text-text-muted font-medium">Drag & Drop or Click to Add</span>
              <input type="file" multiple className="hidden" onChange={handleFileUpload} />
            </label>
          )}

          {inputMode === 'files' && files.length > 0 && (
            <label className="mb-3 text-center py-1.5 text-xs font-semibold text-text-muted hover:text-text-primary border border-dashed border-border-secondary rounded-lg cursor-pointer">
              + Add more files
              <input type="file" multiple className="hidden" onChange={handleFileUpload} />
            </label>
          )}

          <textarea
            placeholder="What should the LLM do with these files?"
            className="w-full bg-input text-text-primary text-sm p-3 rounded-lg border border-border-secondary focus:border-accent-primary focus:outline-none resize-none transition-colors placeholder:text-placeholder"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />

          <div className="flex items-center justify-between mt-3">
            <button
              disabled
              title="Coming soon"
              className="text-xs font-medium text-accent-secondary px-2 py-1 rounded bg-accent-secondary/10 opacity-50 cursor-not-allowed"
            >
              + Memory
            </button>
            <button
              onClick={handleGenerate}
              disabled={isGenerating || (files.length === 0 && !prompt)}
              className="px-4 py-1.5 bg-btn-primary-bg text-btn-primary-text font-bold text-xs rounded-lg uppercase tracking-wider hover:bg-accent-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isGenerating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </div>

        <div className="shrink-0">
          <h3 className="section-label mb-2">Target LLM (Shapes Output Format)</h3>
          <LLMSelector selected={llm} onSelect={setLlm} />
        </div>

        {output && (
          <div className="mt-2 shrink-0">
            <OutputCard
              filename={output.filename}
              timestamp={output.timestamp}
              tokenCount={output.tokenCount}
              maxTokens={TOKEN_LIMITS[effectiveLlm] ?? TOKEN_LIMITS.other}
              onCopy={() => {
                navigator.clipboard.writeText(output.json);
                setStatusMessage('Copied to clipboard.');
              }}
              onSave={handleSave}
              onInject={handleInject}
            />
          </div>
        )}

        {statusMessage && (
          <p className="text-xs text-text-secondary bg-border-primary/40 border border-border-secondary rounded-lg px-3 py-2 shrink-0">
            {statusMessage}
          </p>
        )}
      </div>
    </div>
  );
};
