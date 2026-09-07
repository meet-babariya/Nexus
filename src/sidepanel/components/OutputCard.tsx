import React from 'react';
import { TokenBar } from './TokenBar';

interface OutputCardProps {
  filename: string;
  timestamp: string;
  tokenCount: number;
  maxTokens: number;
  onCopy: () => void;
  onSave: () => void;
  onInject: () => void;
}

export const OutputCard: React.FC<OutputCardProps> = ({
  filename, timestamp, tokenCount, maxTokens, onCopy, onSave, onInject
}) => {
  return (
    <div className="w-full flex flex-col gap-3 p-3 rounded-xl bg-card border border-accent-primary/50 shadow-[0_0_15px_rgba(200,241,53,0.1)] animate-fade-in-up">
      <div className="flex justify-between items-start">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-text-primary">{filename}</span>
          <span className="text-[10px] text-text-muted mt-0.5">{timestamp}</span>
        </div>
        <div className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent-primary text-accent-primary-text tracking-wider uppercase">
          Ready
        </div>
      </div>

      <TokenBar currentTokens={tokenCount} maxTokens={maxTokens} label="Context Size" />

      <div className="flex gap-2 mt-2">
        <button 
          onClick={onCopy}
          className="flex-1 py-2 rounded-lg bg-btn-secondary-bg text-btn-secondary-text border border-btn-secondary-border text-xs font-semibold hover:bg-border-active transition-colors"
        >
          Copy
        </button>
        <button 
          onClick={onSave}
          className="flex-1 py-2 rounded-lg bg-btn-secondary-bg text-btn-secondary-text border border-btn-secondary-border text-xs font-semibold hover:bg-border-active transition-colors"
        >
          Save Memory
        </button>
        <button 
          onClick={onInject}
          className="flex-[2] py-2 rounded-lg bg-btn-primary-bg text-btn-primary-text text-xs font-bold hover:bg-accent-primary-hover transition-colors shadow-[0_0_10px_rgba(200,241,53,0.3)]"
        >
          Inject
        </button>
      </div>
    </div>
  );
};
