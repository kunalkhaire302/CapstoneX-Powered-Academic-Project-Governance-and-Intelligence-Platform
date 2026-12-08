'use client';

import MotionProvider from './MotionProvider';
import LandingNav from './LandingNav';
import ChapterRail from './ChapterRail';
import Chapter01Hero from './Chapter01Hero';
import Chapter02Problem from './Chapter02Problem';
import Chapter03Transformation from './Chapter03Transformation';
import Chapter04Walkthrough from './Chapter04Walkthrough';
import Chapter05Workflow from './Chapter05Workflow';
import Chapter06Roles from './Chapter06Roles';
import Chapter07Intelligence from './Chapter07Intelligence';
import Chapter08Features from './Chapter08Features';
import Chapter09Ecosystem from './Chapter09Ecosystem';
import Chapter10Outcome from './Chapter10Outcome';
import Chapter11Closing from './Chapter11Closing';

export default function CapstoneLandingPage() {
  return (
    <MotionProvider>
      <div className="min-h-screen bg-[#070B14] text-slate-900">
        <LandingNav />
        <ChapterRail />
        <main id="main-content" className="overflow-x-clip">
          <Chapter01Hero />
          <Chapter02Problem />
          <Chapter03Transformation />
          <Chapter04Walkthrough />
          <Chapter05Workflow />
          <Chapter06Roles />
          <Chapter07Intelligence />
          <Chapter08Features />
          <Chapter09Ecosystem />
          <Chapter10Outcome />
        </main>
        <Chapter11Closing />
      </div>
    </MotionProvider>
  );
}
