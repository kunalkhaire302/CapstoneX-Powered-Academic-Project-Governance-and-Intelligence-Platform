'use client';

import { STORY_CHAPTERS } from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';

export default function ChapterRail() {
  const { activeChapterId, totalProgress, scrollTo } = useLandingMotion();

  return (
    <aside
      aria-label="Documentary chapter progress"
      className="pointer-events-none fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 xl:block"
    >
      <nav
        aria-label="Chapter quick jump"
        className="pointer-events-auto relative flex w-7 flex-col items-center gap-2 rounded-full border border-white/15 bg-[#070B14]/85 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl"
      >
        {/* Vertical progress track centered behind pips */}
        <div
          aria-hidden="true"
          className="absolute bottom-4 left-1/2 top-4 w-[1.5px] -translate-x-1/2 bg-white/15"
        >
          <div
            className="w-full bg-gradient-to-b from-indigo-400 to-emerald-400 transition-[height] duration-150"
            style={{ height: `${Math.round(totalProgress * 100)}%` }}
          />
        </div>

        {STORY_CHAPTERS.map((chapter) => {
          const isActive = activeChapterId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => scrollTo(`#${chapter.id}`)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Jump to Chapter ${chapter.code}: ${chapter.label}`}
              className="group relative flex h-3.5 w-3.5 items-center justify-center focus-visible:outline-white"
            >
              <span
                className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-md border border-white/10 bg-[#0B101D] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-white opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
              >
                {chapter.code} · {chapter.label}
              </span>
              <span
                className={`relative z-10 h-2.5 w-2.5 rounded-full border transition-all duration-200 ${
                  isActive
                    ? 'scale-110 border-indigo-300 bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.9)]'
                    : 'border-white/35 bg-[#070B14] group-hover:border-white/80 group-hover:bg-white/30'
                }`}
              />
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
