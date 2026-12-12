'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { track } from '@/lib/analytics/track';

/**
 * Counts an ad as seen once half of it has been on screen, and every tap on it.
 * Pass ad = null for content that is not an ad: nothing is counted.
 */
export function useAdTracking<T extends HTMLElement>(ad: string | null | undefined, farm: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!ad || !el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          track('ad.seen', { ad, farm });
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ad, farm]);
  const onClickCapture = useCallback(() => {
    if (ad) track('ad.tapped', { ad, farm });
  }, [ad, farm]);
  return { ref, onClickCapture };
}

export function AdTracker({ ad, farm, children, className }: { ad: string; farm: string; children: ReactNode; className?: string }) {
  const { ref, onClickCapture } = useAdTracking<HTMLDivElement>(ad, farm);
  return (
    <div ref={ref} className={className} onClickCapture={onClickCapture}>
      {children}
    </div>
  );
}
