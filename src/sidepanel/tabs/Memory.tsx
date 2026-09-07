import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';

export const MemoryTab = () => {
  const snapshots = useLiveQuery(
    () =>
      db.memory
        .where('type')
        .equals('snapshot')
        .toArray()
        .then((rows) => rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))),
    []
  );

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <h2 className="section-label mb-4">Memory</h2>

      {!snapshots?.length ? (
        <div className="flex-1 flex flex-col items-center justify-center text-text-muted">
          <p className="text-sm">No saved context snapshots yet.</p>
          <p className="text-xs mt-1">Generate context and tap Save Memory.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 overflow-y-auto">
          {snapshots.map((snap) => (
            <div
              key={snap.id}
              className="bg-card border border-border-primary rounded-xl p-3 shadow-card"
            >
              <div className="flex justify-between items-start mb-1">
                <span className="text-sm font-semibold text-text-primary">
                  {snap.snapshotMeta?.targetLLM ?? 'context'} snapshot
                </span>
                <span className="text-[10px] text-text-muted">
                  {snap.createdAt ? new Date(snap.createdAt).toLocaleString() : ''}
                </span>
              </div>
              <p className="text-xs text-text-secondary line-clamp-3">
                {snap.snapshotMeta?.sourceFileNames?.join(', ') || snap.content.slice(0, 120)}
              </p>
              <p className="text-[10px] text-text-muted mt-1">
                {snap.snapshotMeta?.tokenCount?.toLocaleString() ?? '?'} tokens
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
