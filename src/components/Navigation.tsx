'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Briefcase,
  MessageSquare,
  Settings,
  TrendingUp,
} from 'lucide-react';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { href: '/chat', label: 'Strategy Chat', icon: MessageSquare },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-gray-950 border-b border-gray-800">
      <div className="max-w-7xl mx-auto px-4 flex items-center h-14">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 mr-8">
          <TrendingUp className="w-6 h-6 text-blue-500" />
          <span className="font-bold text-white text-lg">TraderPro</span>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-1 flex-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-600/20 text-blue-400'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Market status indicator */}
        <MarketStatusBadge />
      </div>
    </nav>
  );
}

function MarketStatusBadge() {
  // Client-side market hours check
  const now = new Date();
  const et = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = et.getDay();
  const hour = et.getHours();
  const min = et.getMinutes();
  const time = hour * 60 + min;
  const isOpen = day !== 0 && day !== 6 && time >= 570 && time < 960;

  return (
    <div className="flex items-center gap-2 text-xs">
      <div className={cn('w-2 h-2 rounded-full', isOpen ? 'bg-green-400 animate-pulse' : 'bg-red-500')} />
      <span className={cn(isOpen ? 'text-green-400' : 'text-red-400')}>
        {isOpen ? 'Market Open' : 'Market Closed'}
      </span>
    </div>
  );
}
