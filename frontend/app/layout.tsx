import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CapstoneX — Academic Project Governance & Intelligence",
  description: "CapstoneX is an AI-powered platform for managing capstone projects, team formation, topic approvals, weekly logbook tracking, evaluations, risk prediction, and governed AI reviews.",
  keywords: ["capstone", "academic governance", "project management", "AI team", "evaluation", "logbook", "risk prediction"],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0B101D',
};

import { Toaster } from 'react-hot-toast';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-body antialiased">
        {/* Skip-to-content link for keyboard navigation — a11y */}
        <a href="#main-content" className="skip-to-content">
          Skip to main content
        </a>
        <Toaster position="top-right" toastOptions={{ duration: 4000, style: { background: '#1E293B', color: '#fff', fontSize: '14px', borderRadius: '8px' } }} />
        {children}
      </body>
    </html>
  );
}
