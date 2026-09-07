import React from 'react';
import { SourceUnit } from '../../lib/extractor/router';

interface FileChipProps {
  file: SourceUnit;
  onRemove: () => void;
}

export const FileChip: React.FC<FileChipProps> = ({ file, onRemove }) => {
  const isImage = file.metadata.isImage;
  const warning = file.metadata.warning;

  return (
    <div className="group flex flex-col gap-1 w-full animate-fade-in-up">
      <div className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-300
        ${warning ? 'bg-card border-accent-secondary/30 hover:border-accent-secondary/50' : 'bg-card border-border-primary hover:border-border-active'}
        shadow-card hover:shadow-lg`}>
        
        <div className="flex items-center gap-3 overflow-hidden">
          <div className={`flex items-center justify-center w-8 h-8 rounded-lg 
            ${isImage ? 'bg-accent-secondary/20 text-accent-secondary' : 'bg-border-active text-text-primary'}`}>
            {isImage ? '🖼️' : '📄'}
          </div>
          
          <div className="flex flex-col truncate">
            <span className="text-sm font-semibold text-text-primary truncate">{file.name}</span>
            <span className="text-[10px] font-medium text-text-muted uppercase tracking-wider">
              {file.type} • {(file.metadata.originalSize / 1024).toFixed(1)} KB • {file.metadata.extractedTokens.toLocaleString()} tokens
            </span>
          </div>
        </div>

        <button 
          onClick={onRemove}
          className="w-7 h-7 flex items-center justify-center rounded-full text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
          title="Remove"
        >
          ✕
        </button>
      </div>

      {warning && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-accent-secondary/10 border border-accent-secondary/20">
          <span className="text-accent-secondary text-sm">⚠️</span>
          <p className="text-xs text-text-secondary leading-tight">{warning}</p>
        </div>
      )}
    </div>
  );
};
