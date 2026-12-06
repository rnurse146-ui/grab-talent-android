import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, Music } from 'lucide-react';
import { isVideoUrl, isAudioUrl } from '@/lib/mediaType';

// Full-screen media viewer: swipe (or use the arrows / keyboard) to move
// between photos, videos and audio clips without leaving the profile.
export default function MediaViewer({ items = [], index = 0, onIndexChange, onClose }) {
  const total = items.length;
  const current = items[index];

  const go = (step) => {
    if (total < 2) return;
    onIndexChange((index + step + total) % total);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, total]);

  // Keep the profile behind the viewer from scrolling while it's open
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  if (!current) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] shrink-0">
        <span className="text-sm font-semibold text-white/90 tabular-nums">{index + 1} / {total}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 flex items-center justify-center text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 pb-4">
        {total > 1 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous"
            className="hidden md:flex absolute left-4 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 items-center justify-center text-white transition-colors"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
        )}

        <motion.div
          key={index}
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          drag={total > 1 ? 'x' : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            if (info.offset.x < -70) go(1);
            else if (info.offset.x > 70) go(-1);
          }}
          className="max-w-full max-h-full flex items-center justify-center touch-pan-y"
        >
          {isVideoUrl(current) ? (
            <video src={current} controls autoPlay playsInline className="max-w-full max-h-[75vh] rounded-xl bg-black" />
          ) : isAudioUrl(current) ? (
            <div className="w-full max-w-sm p-6 bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col items-center gap-4">
              <Music className="w-10 h-10 text-purple-400" />
              <audio src={current} controls autoPlay className="w-full" />
            </div>
          ) : (
            <img src={current} alt="" className="max-w-full max-h-[75vh] object-contain rounded-xl" draggable={false} />
          )}
        </motion.div>

        {total > 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next"
            className="hidden md:flex absolute right-4 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 items-center justify-center text-white transition-colors"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        )}
      </div>

      <div className="shrink-0 flex items-center justify-center gap-2 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        {total > 1 && items.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onIndexChange(i)}
            aria-label={`Go to item ${i + 1}`}
            className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-2 bg-white/35 hover:bg-white/60'}`}
          />
        ))}
        {total > 1 && <span className="md:hidden text-xs text-white/70 ml-2">Swipe to browse</span>}
      </div>
    </div>
  );
}