'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Video,
  Images,
  ExternalLink,
} from 'lucide-react';
import { SmartImage } from './Shared';

function getEmbedVideoUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      const shortsMatch = u.pathname.match(/\/shorts\/([a-zA-Z0-9_-]+)/);
      if (shortsMatch) return `https://www.youtube.com/embed/${shortsMatch[1]}`;
      const embedMatch = u.pathname.match(/\/embed\/([a-zA-Z0-9_-]+)/);
      if (embedMatch) return `https://www.youtube.com/embed/${embedMatch[1]}`;
    }
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (u.hostname.includes('vimeo.com')) {
      const match = u.pathname.match(/\/(\d+)/);
      if (match) return `https://player.vimeo.com/video/${match[1]}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function PropertyGallery({
  propertyId,
  title,
  mainPhotoUrl,
  photos,
  videoLink,
  aspectClass = 'aspect-video',
}: {
  propertyId: string;
  title: string;
  mainPhotoUrl?: string;
  photos?: string[];
  videoLink?: string;
  aspectClass?: string;
}) {
  const allPhotos = useMemo(() => {
    const list: string[] = [];
    if (mainPhotoUrl && mainPhotoUrl.trim()) {
      list.push(mainPhotoUrl.trim());
    }
    if (Array.isArray(photos)) {
      for (const p of photos) {
        if (p && p.trim() && !list.includes(p.trim())) {
          list.push(p.trim());
        }
      }
    }
    if (list.length === 0) {
      list.push(`https://picsum.photos/seed/${propertyId}/900/600`);
    }
    return list;
  }, [mainPhotoUrl, photos, propertyId]);

  const embedVideoUrl = useMemo(() => getEmbedVideoUrl(videoLink), [videoLink]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const safeIndex = activeIndex < allPhotos.length ? activeIndex : 0;

  const goPrev = () => {
    setShowVideo(false);
    setActiveIndex(prev => (prev - 1 + allPhotos.length) % allPhotos.length);
  };

  const goNext = () => {
    setShowVideo(false);
    setActiveIndex(prev => (prev + 1) % allPhotos.length);
  };

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      if (e.key === 'ArrowLeft')
        setActiveIndex(prev => (prev - 1 + allPhotos.length) % allPhotos.length);
      if (e.key === 'ArrowRight')
        setActiveIndex(prev => (prev + 1) % allPhotos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, allPhotos.length]);

  return (
    <div className="space-y-3">
      <div className={`relative ${aspectClass} rounded-2xl overflow-hidden bg-surface2 group`}>
        {showVideo && embedVideoUrl ? (
          <iframe
            src={embedVideoUrl}
            title={`Vídeo - ${title}`}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <>
            <SmartImage
              src={allPhotos[safeIndex]}
              fallbackSrc={`https://picsum.photos/seed/${propertyId}/900/600`}
              alt={`${title} - Foto ${safeIndex + 1}`}
              fill
              sizes="(max-width: 768px) 100vw, 900px"
              className="object-cover"
              referrerPolicy="no-referrer"
            />

            {allPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md transition-all"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md transition-all"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}

            <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-bold">
              {safeIndex + 1} / {allPhotos.length}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              aria-label="Ver em tela cheia"
              className="absolute bottom-3 right-3 p-2 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white transition-all"
            >
              <Maximize2 size={16} />
            </button>
          </>
        )}

        {(embedVideoUrl || videoLink) && (
          <div className="absolute top-3 right-3 flex gap-2">
            {embedVideoUrl ? (
              <button
                type="button"
                onClick={() => setShowVideo(v => !v)}
                className="px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1.5 border border-white/15 transition-all"
              >
                {showVideo ? (
                  <>
                    <Images size={14} /> Ver Fotos
                  </>
                ) : (
                  <>
                    <Video size={14} className="text-danger" /> Assistir Vídeo
                  </>
                )}
              </button>
            ) : (
              <a
                href={videoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-danger/90 hover:bg-danger backdrop-blur-md text-white text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <ExternalLink size={13} /> Abrir Vídeo
              </a>
            )}
          </div>
        )}
      </div>

      {allPhotos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
          {allPhotos.map((photo, idx) => (
            <button
              key={`${photo}-${idx}`}
              type="button"
              onClick={() => {
                setShowVideo(false);
                setActiveIndex(idx);
              }}
              className={`relative w-20 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                !showVideo && safeIndex === idx
                  ? 'border-primary ring-2 ring-primary/30'
                  : 'border-transparent opacity-65 hover:opacity-100'
              }`}
            >
              <SmartImage
                src={photo}
                alt={`Miniatura ${idx + 1}`}
                fill
                sizes="80px"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </button>
          ))}
        </div>
      )}

      {isFullscreen && (
        <div
          className="fixed inset-0 z-[250] bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setIsFullscreen(false)}
        >
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            aria-label="Fechar tela cheia"
            className="absolute top-5 right-5 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X size={22} />
          </button>

          <div
            className="relative w-full max-w-5xl h-[78vh]"
            onClick={e => e.stopPropagation()}
          >
            <SmartImage
              src={allPhotos[safeIndex]}
              alt={`${title} - Foto ${safeIndex + 1}`}
              fill
              sizes="100vw"
              className="object-contain"
              referrerPolicy="no-referrer"
            />
            {allPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center"
                >
                  <ChevronLeft size={26} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center"
                >
                  <ChevronRight size={26} />
                </button>
              </>
            )}
          </div>
          <div className="mt-3 text-white/80 text-xs font-bold">
            Foto {safeIndex + 1} de {allPhotos.length}
          </div>
        </div>
      )}
    </div>
  );
}
