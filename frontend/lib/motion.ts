'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';

let pluginsRegistered = false;

export function registerMotionPlugins() {
  if (typeof window === 'undefined' || pluginsRegistered) return;
  gsap.registerPlugin(ScrollTrigger, Flip);
  ScrollTrigger.config({
    ignoreMobileResize: true,
  });
  pluginsRegistered = true;
}

export const MOTION_BREAKPOINTS = {
  desktop: '(min-width: 1024px)',
  tablet: '(min-width: 768px) and (max-width: 1023px)',
  mobile: '(max-width: 767px)',
  reducedMotion: '(prefers-reduced-motion: reduce)',
  noReducedMotion: '(prefers-reduced-motion: no-preference)',
} as const;

export const MOTION_TOKENS = {
  duration: {
    micro: 0.24,
    fast: 0.42,
    base: 0.72,
    slow: 1.05,
    editorial: 1.25,
  },
  ease: {
    editorial: 'power3.out',
    cinematic: 'power4.out',
    smooth: 'power2.inOut',
    snap: 'expo.out',
    linear: 'none',
  },
  scrub: {
    tight: 0.35,
    cinematic: 0.75,
    silky: 1.1,
  },
  stagger: {
    tight: 0.05,
    normal: 0.09,
    editorial: 0.14,
  },
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(MOTION_BREAKPOINTS.reducedMotion).matches;
}

export { gsap, ScrollTrigger, Flip };
