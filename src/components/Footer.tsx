import type { SymposiumConfig } from '../types/symposium.ts';
import type { AppRoute } from './Navbar.tsx';

interface FooterProps {
  config: SymposiumConfig | null;
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ config, onNavigate }: FooterProps) {
  const collegeName = config?.collegeName || 'Silverton Institute of Technology';
  const location = config?.location || 'Anna Nagar, Chennai';
  const email = config?.email || 'info@silverton.edu.in';
  const phone = config?.phone || '+91 9893540326';
  const website = config?.website || 'www.silverton.edu.in';

  return (
    <footer className="bg-[#0B1F3A] text-slate-200 border-t-4 border-[#F5A623] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-xl font-bold text-white tracking-tight">
              SympoFest
            </p>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md text-justify hyphens-auto">
              Annual technical symposium hosted by {collegeName}, bringing together student engineers, security researchers, and builders across South India.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#FFC857]">
              Portal Links
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'home' })}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Symposium Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'events' })}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  All Technical Events
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'register' })}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Participant Registration
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'lookup' })}
                  className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  Registration ID Lookup
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <h3 className="font-display text-sm font-semibold text-[#FFC857]">
              Institution Contact
            </h3>
            <p className="font-semibold text-white">{collegeName}</p>
            <p className="text-slate-300">{location}</p>
            <p className="text-slate-300">
              Email:{' '}
              <a
                href={`mailto:${email}`}
                className="text-white hover:text-[#FFC857] underline underline-offset-4"
              >
                {email}
              </a>
            </p>
            <p className="text-slate-300 tabular-nums">
              Phone:{' '}
              <a
                href={`tel:${phone.replace(/\s+/g, '')}`}
                className="text-white hover:text-[#FFC857]"
              >
                {phone}
              </a>
            </p>
            <p className="text-slate-300">
              Website:{' '}
              <a
                href={`https://${website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white hover:text-[#FFC857] underline underline-offset-4"
              >
                {website}
              </a>
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            © 2026 {collegeName} · SympoFest Event Management Portal
          </p>
          <p>{location}</p>
        </div>
      </div>
    </footer>
  );
}
