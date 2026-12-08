'use client';

import { useEffect, useRef, createContext, useContext, ReactNode, useState } from 'react';
import Lenis from 'lenis';
import {
  gsap,
  ScrollTrigger,
  registerMotionPlugins,
  prefersReducedMotion,
  STORY_CHAPTERS,
} from '@/lib/motion';

interface MotionContextValue {
  scrollTo: (target: string | number | HTMLElement) => void;
  activeChapterId: string;
  totalProgress: number;
}

const MotionContext = createContext<MotionContextValue>({
  scrollTo: () => {},
  activeChapterId: STORY_CHAPTERS[0].id,
  totalProgress: 0,
});

export function useLandingMotion() {
  return useContext(MotionContext);
}

export default function MotionProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>(STORY_CHAPTERS[0].id);
  const [totalProgress, setTotalProgress] = useState<number>(0);

  useEffect(() => {
    registerMotionPlugins();

    const reduced = prefersReducedMotion();
    let lenis: Lenis | null = null;
    let tickerCallback: ((time: number) => void) | null = null;
    let onScroll: (() => void) | null = null;

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.02,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.15,
      });
      lenisRef.current = lenis;

      onScroll = () => ScrollTrigger.update();
      lenis.on('scroll', onScroll);

      tickerCallback = (time: number) => {
        lenis?.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);
    }

    const chapterTriggers: ScrollTrigger[] = [];

    const docTrigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        setTotalProgress(self.progress);
      },
    });
    chapterTriggers.push(docTrigger);

    STORY_CHAPTERS.forEach((chapter) => {
      const el = document.getElementById(chapter.id);
      if (!el) return;
      const st = ScrollTrigger.create({
        trigger: el,
        start: 'top 52%',
        end: 'bottom 48%',
        onEnter: () => setActiveChapterId(chapter.id),
        onEnterBack: () => setActiveChapterId(chapter.id),
      });
      chapterTriggers.push(st);
    });

    let rafRefresh = 0;
    const handleRefresh = () => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    };

    const refreshTimeout = window.setTimeout(handleRefresh, 180);

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        rafRefresh = window.requestAnimationFrame(handleRefresh);
      });
    } else {
      rafRefresh = window.requestAnimationFrame(handleRefresh);
    }

    return () => {
      window.clearTimeout(refreshTimeout);
      window.cancelAnimationFrame(rafRefresh);
      chapterTriggers.forEach((st) => st.kill());
      if (tickerCallback) gsap.ticker.remove(tickerCallback);
      if (lenis && onScroll) lenis.off('scroll', onScroll);
      if (lenis) lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollTo = (target: string | number | HTMLElement) => {
    if (prefersReducedMotion() || !lenisRef.current) {
      if (typeof target === 'string') {
        const el = document.querySelector(target);
        if (el) el.scrollIntoView({ behavior: 'auto' });
      } else if (typeof target === 'number') {
        window.scrollTo(0, target);
      } else {
        target.scrollIntoView({ behavior: 'auto' });
      }
      return;
    }

    lenisRef.current.scrollTo(target, {
      offset: -68,
      duration: 1.05,
    });
  };

  return (
    <MotionContext.Provider value={{ scrollTo, activeChapterId, totalProgress }}>
      {children}
    </MotionContext.Provider>
  );
}
