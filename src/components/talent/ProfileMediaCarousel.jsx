import React, { useRef, useState } from 'react';
import { Play, Music, ChevronLeft, ChevronRight } from 'lucide-react';
import { isVideoUrl, isAudioUrl } from '@/lib/mediaType';

// Everything a performer has to show, right at the top of their profile:
// swipe (or use the arrows) between the main picture, their video and every
// gallery photo. Tapping a gallery item opens the full-screen viewer.
export default function ProfileMediaCarousel({ profile, onOpen }) {
  const gallery = profile.media_gallery || [];
  const hero = profile.profile_video || profile.profile_photo;
  const slides = [
    ...(hero ? [{ src: hero, hero: true }] : []),
    ...gallery.map(src => ({ src, hero: false })),
  ];

  const trackRef = useRef(null);
  const [active, setActive] = useState(0);

  const scrollTo = (index) => {
    const track = trackRef.current;
    if (!track) return;
    const slide = track.children[index];
    if (slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const width = track.clientWidth || 1;
    setActive(Math.round(track.scrollLeft / width));
  };

  if (!slides.length) {
    return (
      <div className="rounded-3xl overflow-hidden bg-slate-800">
        <div className="aspect-square bg-gradient-to-br from-purple-900 to-orange-900 flex items-center justify-center"><span className="text-6xl">🎭</span></div>
      </div>
    );
  }

  const heroIsVideo = slides[0]?.hero && isVideoUrl(slides[0].src);
  const heroIsAudio = slides[0]?.hero && isAudioUrl(slides[0].src);

  return (
    <div className="rounded-3xl overflow-hidden bg-slate-800 relative">
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => {
          const clickable = !slide.hero || (!heroIsVideo && !heroIsAudio);
          const galleryIndex = slide.hero ? -1 : i - (hero ? 1 : 0);
          return (
            <div
              key={i}
              className={`w-full shrink-0 snap-center aspect-square bg-slate-900 ${clickable ? 'cursor-pointer' : ''}`}
              onClick={() => clickable && galleryIndex >= 0 && onOpen(galleryIndex)}
            >
              {slide.hero && heroIsVideo ? (
                <video src={slide.src} controls autoPlay muted loop playsInline className="w-full h-full object-cover" poster={profile.profile_photo || undefined} />
              ) : slide.hero && heroIsAudio ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-purple-900 to-orange-900 p-6">
                  {profile.profile_photo && <img src={profile.profile_photo} alt={profile.stage_name} className="w-24 h-24 rounded-full object-cover border-4 border-white/20" />}
                  <audio src={slide.src} controls className="w-full" />
                  <p className="text-sm text-slate-300 text-center">🎵 Music Sample</p>
                </div>
              ) : isVideoUrl(slide.src) ? (
                <div className="relative w-full h-full">
                  <video src={slide.src} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30"><Play className="w-10 h-10 text-white fill-white" /></div>
                </div>
              ) : isAudioUrl(slide.src) ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-purple-900/60 to-slate-800">
                  <Music className="w-9 h-9 text-purple-300" />
                  <span className="text-xs text-slate-400">Audio clip</span>
                </div>
              ) : (
                <img src={slide.src} alt={profile.stage_name} className="w-full h-full object-cover" />
              )}
            </div>
          );
        })}
      </div>

      {slides.length > 1 && (
        <>
          <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
            {active + 1} / {slides.length}
          </span>
          <div className="hidden md:flex absolute inset-y-0 left-0 right-0 items-center justify-between px-2 pointer-events-none">
            <button type="button" onClick={() => scrollTo(Math.max(active - 1, 0))} className="pointer-events-auto w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center" aria-label="Previous photo"><ChevronLeft className="w-5 h-5" /></button>
            <button type="button" onClick={() => scrollTo(Math.min(active + 1, slides.length - 1))} className="pointer-events-auto w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center" aria-label="Next photo"><ChevronRight className="w-5 h-5" /></button>
          </div>
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
            {slides.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === active ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}