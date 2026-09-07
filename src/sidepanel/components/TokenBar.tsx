import React from 'react';

interface TokenBarProps {
  currentTokens: number;
  maxTokens: number;
  label?: string;
}

export const TokenBar: React.FC<TokenBarProps> = ({ currentTokens, maxTokens, label }) => {
  const percentage = Math.min(100, Math.max(0, (currentTokens / maxTokens) * 100));
  const isWarning = percentage > 85;
  const isDanger = percentage >= 100;

  return (
    <div className="w-full flex flex-col gap-1 mt-2">
      <div className="flex justify-between items-center text-xs">
        <span className="text-text-secondary font-medium">{label || 'Tokens'}</span>
        <span className={`${isDanger ? 'text-danger' : isWarning ? 'text-accent-secondary' : 'text-accent-primary'} font-semibold tracking-wide`}>
          {currentTokens.toLocaleString()} <span className="text-text-muted font-normal">/ {maxTokens.toLocaleString()}</span>
        </span>
      </div>
      <div className="h-1.5 w-full bg-border-primary rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ease-out shadow-[0_0_10px_rgba(200,241,53,0.3)] ${isDanger ? 'bg-danger' : isWarning ? 'bg-accent-secondary' : 'bg-accent-primary'}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="flex justify-end mt-0.5">
        <span className="text-[9px] text-accent-primary font-bold tracking-wider">{percentage.toFixed(0)}% USED</span>
      </div>
    </div>
  );
};
