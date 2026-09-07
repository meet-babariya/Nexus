import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';

export const HistoryTab = () => {
  const outputs = useLiveQuery(
    () =>
      db.outputs
        .toArray()
        .then((rows) => rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))),
    []
  );

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <h2 className="section-label mb-4">History</h2>

      {!outputs?.length ? (
        <div className="flex-1 flex flex-col items-center justify-center text-text-muted">
          <p className="text-sm">No generated context yet.</p>
          <p className="text-xs mt-1">Saved outputs will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 overflow-y-auto">
          {outputs.map((item) => (
            <div
              key={item.id}
              className="bg-card border border-border-primary rounded-xl p-3 shadow-card"
            >
              <div className="flex justify-between items-start mb-1">
                <span className="text-sm font-semibold text-text-primary truncate">{item.name}</span>
                <span className="text-[10px] text-text-muted shrink-0 ml-2">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-text-secondary">
                {item.targetLLM.toUpperCase()} · {item.tokenEstimate.toLocaleString()} tokens
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
