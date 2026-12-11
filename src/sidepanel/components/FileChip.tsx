import React, { useState } from 'react';
import { SourceUnit } from '../../lib/extractor/router';

interface FileChipProps {
  file: SourceUnit;
  onRemove: () => void;
}

export const FileChip: React.FC<FileChipProps> = ({ file, onRemove }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isImage = file.metadata.isImage;
  const warning = file.metadata.warning;
  const children = file.children;
  const hasChildren = Boolean(children && children.length > 0);
  const icon = isImage ? '🖼️' : file.type === 'repo' || file.type === 'archive' ? '📦' : '📄';

  return (
    <div className="group flex flex-col gap-1 w-full animate-fade-in-up">
      <div className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-300
        ${warning ? 'bg-card border-accent-secondary/30 hover:border-accent-secondary/50' : 'bg-card border-border-primary hover:border-border-active'}
        shadow-card hover:shadow-lg`}>
        
        <div className="flex items-center gap-3 overflow-hidden">
          <div className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0
            ${isImage ? 'bg-accent-secondary/20 text-accent-secondary' : 'bg-border-active text-text-primary'}`}>
            {icon}
          </div>
          
          <div className="flex flex-col truncate">
            <span className="text-sm font-semibold text-text-primary truncate">{file.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-text-muted uppercase tracking-wider">
                {file.type} • {(file.metadata.originalSize / 1024).toFixed(1)} KB • {file.metadata.extractedTokens.toLocaleString()} tokens
              </span>
              {hasChildren && (
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="text-[10px] font-semibold text-accent-primary hover:underline"
                >
                  {children!.length} files {isExpanded ? '▴' : '▾'}
                </button>
              )}
            </div>
          </div>
        </div>

        <button 
          onClick={onRemove}
          className="w-7 h-7 flex items-center justify-center rounded-full text-text-muted hover:text-danger hover:bg-danger/10 transition-colors shrink-0"
          title="Remove"
        >
          ✕
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className="flex flex-col gap-1 px-3 py-2 rounded-lg bg-input border border-border-secondary max-h-28 overflow-y-auto">
          {children!.map((child) => (
            <div key={child.id} className="flex items-center justify-between text-[11px] text-text-secondary">
              <span className="truncate pr-2">{child.name}</span>
              <span className="text-[10px] text-text-muted shrink-0">
                {child.metadata.extractedTokens.toLocaleString()} tok
              </span>
            </div>
          ))}
        </div>
      )}

      {warning && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-accent-secondary/10 border border-accent-secondary/20">
          <span className="text-accent-secondary text-sm">⚠️</span>
          <p className="text-xs text-text-secondary leading-tight">{warning}</p>
        </div>
      )}
    </div>
  );
};
