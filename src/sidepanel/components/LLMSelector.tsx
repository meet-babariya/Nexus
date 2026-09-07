import React from 'react';
import type { LLMId } from '../../lib/llm';

interface LLMSelectorProps {
  selected: LLMId;
  onSelect: (llm: LLMId) => void;
}

export const LLMSelector: React.FC<LLMSelectorProps> = ({ selected, onSelect }) => {
  const llms: Array<{ id: LLMId; label: string; color: string }> = [
    { id: 'claude', label: 'Claude', color: 'bg-[#c8f135]' },
    { id: 'chatgpt', label: 'ChatGPT', color: 'bg-[#19c37d]' },
    { id: 'gemini', label: 'Gemini', color: 'bg-[#4285f4]' },
    { id: 'grok', label: 'Grok', color: 'bg-[#f5a623]' },
    { id: 'auto', label: 'Auto', color: 'bg-text-secondary' },
  ];

  return (
    <div className="flex w-full gap-1 p-1 bg-input rounded-xl border border-border-primary">
      {llms.map((llm) => {
        const isActive = selected === llm.id;
        return (
          <button
            key={llm.id}
            onClick={() => onSelect(llm.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300
              ${isActive ? 'bg-border-active text-text-primary shadow-sm' : 'text-text-muted hover:text-text-secondary hover:bg-border-primary'}`}
          >
            <div className={`w-2 h-2 rounded-full ${llm.color} ${isActive ? 'shadow-[0_0_8px_currentColor] scale-110' : 'opacity-50 scale-100'}`} />
            {llm.label}
          </button>
        );
      })}
    </div>
  );
};
