import React from 'react';

interface BottomNavProps {
  activeTab: 'context' | 'history' | 'memory' | 'control';
  onChange: (tab: 'context' | 'history' | 'memory' | 'control') => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  const tabs = [
    { id: 'context', label: 'Context', icon: '📝' },
    { id: 'history', label: 'History', icon: '🕒' },
    { id: 'memory', label: 'Memory', icon: '🧠' },
    { id: 'control', label: 'Control', icon: '⚙️' }
  ] as const;

  return (
    <div className="flex justify-between items-center bg-panel px-2 h-14">
      {tabs.map(tab => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all duration-300 ease-out group 
              ${isActive ? 'text-accent-primary' : 'text-inactive-color hover:text-text-primary'}`}
          >
            <div className={`text-xl mb-1 transition-transform duration-300 ${isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(200,241,53,0.4)]' : 'scale-100 group-hover:scale-110'}`}>
              {tab.icon}
            </div>
            <span className={`text-[9px] font-semibold tracking-wider uppercase transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}>
              {tab.label}
            </span>
            {/* Active indicator dot */}
            <div className={`h-1 w-1 rounded-full mt-1 transition-all duration-300 ${isActive ? 'bg-accent-primary scale-100' : 'bg-transparent scale-0'}`}></div>
          </button>
        );
      })}
    </div>
  );
};
