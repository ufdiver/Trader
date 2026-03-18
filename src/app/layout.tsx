import type { Metadata } from 'next';
import './globals.css';
import { Navigation } from '@/components/Navigation';

export const metadata: Metadata = {
  title: 'TraderPro - Smart Portfolio & Strategy',
  description: 'Real-time portfolio management with AI-powered trading strategy',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 min-h-screen" style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 pt-20 pb-8">
          {children}
        </main>
      </body>
    </html>
  );
}
