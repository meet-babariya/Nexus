import React from 'react';
import { useTheme } from '../hooks/useTheme';

export const ControlTab = () => {
  const { theme, storedTheme, setThemeOverride } = useTheme();

  const options = [
    { id: null, label: 'System', description: 'Match OS appearance' },
    { id: 'dark' as const, label: 'Dark', description: 'Always use dark theme' },
    { id: 'light' as const, label: 'Light', description: 'Always use light theme' },
  ];

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <h2 className="section-label mb-4">Control</h2>

      <div className="flex flex-col gap-3">
        <div className="bg-card border border-border-primary rounded-xl p-3 shadow-card">
          <h3 className="text-sm font-semibold text-text-primary mb-1">Appearance</h3>
          <p className="text-xs text-text-muted mb-3">
            Current theme: <span className="text-text-secondary">{theme}</span>
            {storedTheme ? ` (${storedTheme} override)` : ' (system)'}
          </p>

          <div className="flex flex-col gap-2">
            {options.map((option) => {
              const isActive = storedTheme === option.id;
              return (
                <button
                  key={option.label}
                  onClick={() => setThemeOverride(option.id)}
                  className={`flex flex-col items-start p-3 rounded-lg border text-left transition-colors ${
                    isActive
                      ? 'border-accent-primary bg-accent-primary/10'
                      : 'border-border-secondary hover:border-border-active hover:bg-border-primary/30'
                  }`}
                >
                  <span className="text-sm font-semibold text-text-primary">{option.label}</span>
                  <span className="text-xs text-text-muted">{option.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-card border border-border-primary rounded-xl p-3 shadow-card">
          <h3 className="text-sm font-semibold text-text-primary mb-1">Privacy</h3>
          <p className="text-xs text-text-muted">
            All context and memory data is stored locally in your browser. Nothing is sent to Nexus servers.
          </p>
        </div>

        <div className="bg-card border border-border-primary rounded-xl p-3 shadow-card opacity-60">
          <h3 className="text-sm font-semibold text-text-primary mb-1">LLM Configuration</h3>
          <p className="text-xs text-text-muted">API keys, Ollama, and Pro features — coming soon.</p>
        </div>
      </div>
    </div>
  );
};
