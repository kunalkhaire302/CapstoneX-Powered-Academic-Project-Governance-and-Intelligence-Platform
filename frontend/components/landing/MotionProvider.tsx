'use client';

import { useEffect, useRef, createContext, useContext, ReactNode } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, registerMotionPlugins, prefersReducedMotion } from '@/lib/motion';

interface MotionContextValue {
  scrollTo: (target: string | number | HTMLElement) => void;
}

const MotionContext = createContext<MotionContextValue>({
  scrollTo: () => {},
});

export function useLandingMotion() {
  return useContext(MotionContext);
}

export default function MotionProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    registerMotionPlugins();

    const reduced = prefersReducedMotion();
    if (reduced) {
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.15,
    });
    lenisRef.current = lenis;

    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);

    const tickerCallback = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tickerCallback);
    gsap.ticker.lagSmoothing(0);

    let rafRefresh = 0;
    const handleRefresh = () => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    };

    const refreshTimeout = window.setTimeout(handleRefresh, 160);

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
      gsap.ticker.remove(tickerCallback);
      lenis.off('scroll', onScroll);
      lenis.destroy();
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
      duration: 1.1,
    });
  };

  return (
    <MotionContext.Provider value={{ scrollTo }}>
      {children}
    </MotionContext.Provider>
  );
}
