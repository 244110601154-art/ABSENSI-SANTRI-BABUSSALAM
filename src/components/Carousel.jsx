import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Slider modern: auto-play, swipe, panah, indikator titik memanjang.
 * `slides` = array of ReactNode.
 */
export default function Carousel({
  slides,
  interval = 4500,
  autoPlay = true,
  arrows = false,
  dotsClass = 'bg-[#FFFFFF]',
  className = '',
}) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState('next');
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const n = slides.length;

  const go = useCallback(
    (to, d) => {
      setDir(d ?? (to > index ? 'next' : 'prev'));
      setIndex((to + n) % n);
    },
    [index, n]
  );

  useEffect(() => {
    if (!autoPlay || paused || n < 2) return undefined;
    const t = setTimeout(() => go(index + 1, 'next'), interval);
    return () => clearTimeout(t);
  }, [index, autoPlay, paused, interval, go, n]);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; setPaused(true); };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev');
    touchX.current = null;
    setPaused(false);
  };

  return (
    <div
      className={`relative ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div key={index} className={dir === 'next' ? 'animate-slideNext' : 'animate-slidePrev'}>
        {slides[index]}
      </div>

      {arrows && n > 1 && (
        <>
          <button type="button" aria-label="Sebelumnya" onClick={() => go(index - 1, 'prev')}
            className="absolute left-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 text-[#0B6E99] shadow flex items-center justify-center">
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Berikutnya" onClick={() => go(index + 1, 'next')}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 text-[#0B6E99] shadow flex items-center justify-center">
            <ChevronRight size={18} />
          </button>
        </>
      )}

      <div className="flex justify-center gap-1.5 mt-3">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Slide ${i + 1}`}
            onClick={() => go(i)}
            className={`h-1.5 rounded-full transition-all duration-500 ${dotsClass} ${i === index ? 'w-6 opacity-100' : 'w-1.5 opacity-40'}`}
          />
        ))}
      </div>
    </div>
  );
}
