'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Menu, X } from 'lucide-react';
import { STORY_CHAPTERS } from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';

const NAV_LINKS = [
  { label: 'Problem', href: '#chapter-problem', code: '02' },
  { label: 'Live Demo', href: '#chapter-walkthrough', code: '04' },
  { label: 'Handoffs', href: '#chapter-roles', code: '06' },
  { label: 'AI Team', href: '#chapter-intelligence', code: '07' },
  { label: 'Architecture', href: '#chapter-ecosystem', code: '09' },
];

export default function LandingNav() {
  const { scrollTo, activeChapterId, totalProgress } = useLandingMotion();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const updateScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  const currentChapter =
    STORY_CHAPTERS.find((c) => c.id === activeChapterId) || STORY_CHAPTERS[0];

  const handleAnchor = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    setMobileOpen(false);
    scrollTo(href);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-white/10 bg-[#070B14]/90 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.32)]'
          : 'border-b border-transparent bg-[#070B14]/60 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-5 sm:px-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            onClick={(e) => {
              e.preventDefault();
              scrollTo(0);
            }}
            className="group flex items-center gap-3 text-white focus-visible:outline-white"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/10 transition-colors group-hover:border-indigo-400/50 group-hover:bg-indigo-500/20">
              <Image
                src="/logo.png"
                alt="CapstoneX"
                width={20}
                height={20}
                className="h-5 w-5 object-contain brightness-0 invert"
              />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-lg leading-none tracking-tight text-white">
                CapstoneX
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.22em] text-slate-400">
                Governance OS
              </span>
            </span>
          </Link>

          {/* Documentary Telemetry Readout */}
          <div
            aria-live="polite"
            className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[10px] text-slate-300 xl:inline-flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-indigo-300">CH {currentChapter.code}</span>
            <span className="text-white/30">/</span>
            <span>{currentChapter.stageTag}</span>
          </div>
        </div>

        <nav aria-label="Story chapters" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const isCurrent = `#${activeChapterId}` === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchor(e, item.href)}
                className={`group flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isCurrent
                    ? 'bg-white/10 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px] text-indigo-400 group-hover:text-indigo-300">
                  {item.code}
                </span>
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_20px_rgba(79,70,229,0.35)] transition-all hover:bg-indigo-500"
          >
            Try Interactive Demo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/5 text-white md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Scroll progress hairline */}
      <div className="h-[1.5px] w-full bg-white/[0.06]" aria-hidden="true">
        <div
          className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400 transition-[width] duration-75"
          style={{ width: `${Math.round(totalProgress * 1000) / 10}%` }}
        />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-b border-white/10 bg-[#0B101D]/95 px-5 py-5 backdrop-blur-xl md:hidden">
          <nav aria-label="Mobile chapters" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleAnchor(e, item.href)}
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
              >
                <span>{item.label}</span>
                <span className="font-mono text-xs text-indigo-400">{item.code}</span>
              </a>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center rounded-xl border border-white/15 px-3 py-2.5 text-xs font-semibold text-white"
            >
              Create account
            </Link>
            <Link
              href="/demo"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white"
            >
              Try Interactive Demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
