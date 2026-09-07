import React, { useState, useCallback } from 'react';
import { LLMSelector } from '../components/LLMSelector';
import { FileChip } from '../components/FileChip';
import { OutputCard } from '../components/OutputCard';
import { processFile, extractFromHtml, SourceUnit } from '../../lib/extractor/router';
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

type InputMode = 'files' | 'url';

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

  const handleInject = () => {
    if (!output) return;
    setStatusMessage(null);

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab?.id) {
        setStatusMessage('No active tab found.');
        return;
      }

      chrome.tabs.sendMessage(
        activeTab.id,
        { type: 'INJECT_CONTEXT', context: output.json },
        (response) => {
          if (chrome.runtime.lastError) {
            setStatusMessage(
              'Inject failed. Open a supported LLM page (Claude, ChatGPT, Gemini, or Grok) and try again.'
            );
            return;
          }
          if (response?.error) {
            setStatusMessage(response.error);
            return;
          }
          setStatusMessage('Context injected successfully.');
        }
      );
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
              disabled
              title="Coming soon"
              className="flex-1 text-center py-1.5 text-xs font-semibold text-text-muted opacity-50 cursor-not-allowed rounded-lg"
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

        {statusMessage && (
          <p className="text-xs text-text-secondary bg-border-primary/40 border border-border-secondary rounded-lg px-3 py-2">
            {statusMessage}
          </p>
        )}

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
      </div>
    </div>
  );
};
