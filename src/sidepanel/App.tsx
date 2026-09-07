import { useEffect, useState } from 'react';
import { useTheme } from './hooks/useTheme';
import { ContextTab } from './tabs/Context';
import { HistoryTab } from './tabs/History';
import { MemoryTab } from './tabs/Memory';
import { ControlTab } from './tabs/Control';
import { BottomNav } from './components/BottomNav';

export default function App() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<'context' | 'history' | 'memory' | 'control'>('context');

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const renderTab = () => {
    switch (activeTab) {
      case 'context': return <ContextTab />;
      case 'history': return <HistoryTab />;
      case 'memory': return <MemoryTab />;
      case 'control': return <ControlTab />;
      default: return <ContextTab />;
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-panel">
      {/* Header/Greeting (Can be specific to tabs, but Context has it) */}
      <main className="flex-1 overflow-y-auto w-full p-4 relative">
        {renderTab()}
      </main>
      
      {/* Bottom Navigation */}
      <footer className="border-t border-primary bg-panel p-2 z-10 shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
        <BottomNav activeTab={activeTab} onChange={setActiveTab} />
      </footer>
    </div>
  );
}
