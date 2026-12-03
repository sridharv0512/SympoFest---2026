import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type AppRoute =
  | { page: 'home' }
  | { page: 'events' }
  | { page: 'event-detail'; slug: string }
  | { page: 'register'; eventId?: number }
  | { page: 'lookup'; code?: string }
  | { page: 'admin' };

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; page: AppRoute['page']; route: AppRoute }> = [
    { label: 'Home', page: 'home', route: { page: 'home' } },
    { label: 'Events', page: 'events', route: { page: 'events' } },
    { label: 'Pass Lookup', page: 'lookup', route: { page: 'lookup' } },
    { label: 'Admin', page: 'admin', route: { page: 'admin' } },
  ];

  const isNavActive = (page: AppRoute['page']) => {
    if (page === 'events' && currentRoute.page === 'event-detail') return true;
    return currentRoute.page === page;
  };

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B1F3A] border-b border-white/10 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element clean Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ page: 'home' })}
          className="font-display text-xl font-bold tracking-tight text-white hover:text-[#FFC857] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5A623]"
        >
          SympoFest
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = isNavActive(item.page);
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5A623] ${
                  active
                    ? 'text-[#FFC857] border-[#F5A623]'
                    : 'text-slate-200 border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav({ page: 'register' })}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC857]"
          >
            Register Now
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-200 hover:text-white hover:bg-[#142D4E] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-[#142D4E] border-t border-white/10 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const active = isNavActive(item.page);
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B1F3A] text-[#FFC857]'
                    : 'text-slate-100 hover:bg-[#0B1F3A]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleNav({ page: 'register' })}
              className="w-full py-2.5 px-4 text-sm font-semibold text-[#0B1F3A] bg-[#F5A623] hover:bg-[#FFC857] rounded-lg transition-colors cursor-pointer"
            >
              Register Now
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
