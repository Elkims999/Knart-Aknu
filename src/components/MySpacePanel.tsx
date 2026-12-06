import React, { useState } from 'react';
import { Download, FileText, Link2, Music, Pin, Search, Trash2, X } from 'lucide-react';
import type { SavedSpaceItem } from '../types/chat';

interface MySpacePanelProps {
  isOpen: boolean;
  items: SavedSpaceItem[];
  currentUid: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

export const MySpacePanel: React.FC<MySpacePanelProps> = ({
  isOpen,
  items,
  currentUid,
  onClose,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.text.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await fetch(`/api/saved-items/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-knts-uid': currentUid },
      });
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knts-my-space-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="My Space Saved Vault"
    >
      <div className="w-full max-w-xl liquid-shell rounded-[26px] overflow-hidden flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">My Space Vault</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Private saved notes, links, files, and Lyria music ({items.length})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close My Space Vault"
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 pt-4 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved notes, links, or tracks..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="p-6 pt-3 overflow-y-auto space-y-3">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No saved items match your search. Send messages or tracks inside <strong>My Space</strong> to archive them here.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white/85 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700 shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.type === 'music' ? (
                      <Music className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : item.type === 'link' ? (
                      <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </h3>
                    {item.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {item.text}
                </p>
                {item.attachment?.mimeType.startsWith('audio/') && (
                  <audio controls src={item.attachment.dataUrl} className="w-full h-9 mt-1" />
                )}
                <div className="text-[11px] text-slate-400">
                  {item.type} · {new Date(item.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
