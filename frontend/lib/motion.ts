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
    micro: 0.22,
    fast: 0.38,
    base: 0.65,
    slow: 0.95,
    editorial: 1.15,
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
    silky: 1.05,
  },
  stagger: {
    tight: 0.04,
    normal: 0.07,
    editorial: 0.12,
  },
} as const;

export const CAMERA_PRESETS = {
  heroEnter: { rotateX: 14, scale: 0.9, y: 24 },
  heroLevel: { rotateX: 0, scale: 1, y: -18 },
  closeupFocus: { scale: 1.03, y: -8 },
  explodedSpread: { y: 42, scale: 0.96 },
} as const;

export interface StoryChapterMeta {
  id: string;
  code: string;
  label: string;
  stageTag: string;
  surface: 'dark' | 'light';
}

export const STORY_CHAPTERS: StoryChapterMeta[] = [
  { id: 'chapter-opening', code: '01', label: 'Opening', stageTag: 'Control Room', surface: 'dark' },
  { id: 'chapter-problem', code: '02', label: 'Problem', stageTag: 'Fragmentation', surface: 'dark' },
  { id: 'chapter-transformation', code: '03', label: 'Consolidation', stageTag: 'Flip Assembly', surface: 'light' },
  { id: 'chapter-walkthrough', code: '04', label: 'Live Demo', stageTag: 'Team Atlas Run', surface: 'light' },
  { id: 'chapter-workflow', code: '05', label: 'Lifecycle', stageTag: 'Data Flow', surface: 'light' },
  { id: 'chapter-roles', code: '06', label: 'Role Handoff', stageTag: 'Student → Mentor → Admin', surface: 'light' },
  { id: 'chapter-intelligence', code: '07', label: 'AI Team', stageTag: 'Quality Gate 0.84', surface: 'dark' },
  { id: 'chapter-features', code: '08', label: 'Capabilities', stageTag: 'Live Mechanics', surface: 'light' },
  { id: 'chapter-ecosystem', code: '09', label: 'Exploded View', stageTag: 'Architecture', surface: 'light' },
  { id: 'chapter-outcome', code: '10', label: 'Outcomes', stageTag: 'Accountability', surface: 'light' },
  { id: 'chapter-closing', code: '11', label: 'Enter Platform', stageTag: 'Demo Access', surface: 'dark' },
];

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(MOTION_BREAKPOINTS.reducedMotion).matches;
}

export { gsap, ScrollTrigger, Flip };
