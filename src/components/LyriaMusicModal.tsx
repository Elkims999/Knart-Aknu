import React, { useState } from 'react';
import { Disc3, ImagePlus, Loader2, Music, Send, Sparkles, X } from 'lucide-react';
import type { AttachmentPayload } from '../types/chat';

interface LyriaMusicModalProps {
  isOpen: boolean;
  currentUid: string;
  activeConversationTitle: string;
  onClose: () => void;
  onSendMusicToChat: (attachment: AttachmentPayload, caption: string) => Promise<void>;
  onSavedToSpace: () => Promise<void>;
}

const PRESET_PROMPTS = [
  'Warm lo-fi Rhodes chords with soft vinyl crackle and mellow bass, 84 BPM',
  'Uplifting cinematic acoustic guitar and soft synth pads for morning focus',
  'Crisp electronic ambient groove with glass marimba textures, 110 BPM',
  'Smooth sunset neo-soul beat with gentle percussion and warm brass',
];

export const LyriaMusicModal: React.FC<LyriaMusicModalProps> = ({
  isOpen,
  currentUid,
  activeConversationTitle,
  onClose,
  onSendMusicToChat,
  onSavedToSpace,
}) => {
  const [model, setModel] = useState<'lyria-3-clip-preview' | 'lyria-3-pro-preview'>('lyria-3-clip-preview');
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [refImage, setRefImage] = useState<{ base64: string; mime: string; name: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedTrack, setGeneratedTrack] = useState<AttachmentPayload | null>(null);
  const [isSending, setIsSending] = useState(false);

  if (!isOpen) return null;

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const [, base64] = result.split(',');
      if (base64) {
        setRefImage({ base64, mime: file.type || 'image/jpeg', name: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (saveToSpace = false) => {
    setErrorMsg(null);
    if (!prompt.trim()) {
      setErrorMsg('Describe the mood, instruments, or tempo for your track.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch('/api/music/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': currentUid,
        },
        body: JSON.stringify({
          model,
          title: title.trim() || undefined,
          prompt: prompt.trim(),
          referenceImageBase64: refImage?.base64,
          referenceImageMime: refImage?.mime,
          saveToSpace,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Music generation failed.');
        return;
      }
      setGeneratedTrack(data.attachment);
      if (saveToSpace) {
        await onSavedToSpace();
      }
    } catch {
      setErrorMsg('Network error reaching Lyria music service.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSend = async () => {
    if (!generatedTrack) return;
    setIsSending(true);
    try {
      await onSendMusicToChat(generatedTrack, generatedTrack.prompt || 'Generated with Lyria');
      setGeneratedTrack(null);
      setPrompt('');
      setTitle('');
      setRefImage(null);
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Lyria Music Studio"
    >
      <div className="w-full max-w-lg liquid-shell rounded-[26px] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bubble-outgoing flex items-center justify-center text-white">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Lyria Music Studio</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compose audio for {activeConversationTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music studio"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {/* Model Toggle */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Generation Model
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setModel('lyria-3-clip-preview')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all text-left ${
                  model === 'lyria-3-clip-preview'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <div>Lyria 3 Clip</div>
                <div className="text-[11px] font-normal opacity-75">Short clip (up to 30s)</div>
              </button>
              <button
                type="button"
                onClick={() => setModel('lyria-3-pro-preview')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all text-left ${
                  model === 'lyria-3-pro-preview'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <div>Lyria 3 Pro</div>
                <div className="text-[11px] font-normal opacity-75">Full-length track</div>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Track Title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Glass Horizon Loop"
              className="w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Musical Direction
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe genre, instruments, mood, vocals, or BPM..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_PROMPTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrompt(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-white/75 dark:bg-slate-800/75 hover:bg-white dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-colors text-left"
                >
                  {preset.slice(0, 38)}...
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-white">
              <ImagePlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{refImage ? refImage.name : 'Add mood image (optional)'}</span>
              <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            </label>
            {refImage && (
              <button
                type="button"
                onClick={() => setRefImage(null)}
                className="text-xs text-slate-500 hover:text-rose-500"
              >
                Remove
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => handleGenerate(false)}
            className="w-full py-2.5 px-4 rounded-xl bubble-outgoing text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Composing with {model === 'lyria-3-pro-preview' ? 'Lyria Pro' : 'Lyria Clip'}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Music</span>
              </>
            )}
          </button>

          {generatedTrack && (
            <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-800/90 border border-blue-200/80 dark:border-blue-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Disc3 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {generatedTrack.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-code">
                      {generatedTrack.modelUsed} · MP3
                    </div>
                  </div>
                </div>
              </div>

              <audio controls src={generatedTrack.dataUrl} className="w-full h-10" />

              {generatedTrack.lyrics && (
                <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-900/60 rounded-xl p-2.5 max-h-24 overflow-y-auto whitespace-pre-wrap">
                  {generatedTrack.lyrics}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSending}
                  onClick={handleSend}
                  className="flex-1 py-2 px-3 rounded-xl bubble-outgoing text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to {activeConversationTitle}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
