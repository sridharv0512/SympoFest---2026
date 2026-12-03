import { useCallback, useEffect, useState } from 'react';
import { AdminView } from './components/AdminView.tsx';
import { EventDetailView, EventsListView } from './components/EventsView.tsx';
import { Footer } from './components/Footer.tsx';
import { HomeView } from './components/HomeView.tsx';
import { LookupView } from './components/LookupView.tsx';
import { Navbar, type AppRoute } from './components/Navbar.tsx';
import { RegistrationView } from './components/RegistrationView.tsx';
import { fetchConfig, fetchEvents } from './lib/api.ts';
import type { SymposiumConfig, SymposiumEvent } from './types/symposium.ts';

const FALLBACK_CONFIG: SymposiumConfig = {
  collegeName: 'Silverton Institute of Technology',
  symposiumName: 'SympoFest',
  location: 'Anna Nagar, Chennai',
  email: 'info@silverton.edu.in',
  phone: '+91 9893540326',
  website: 'www.silverton.edu.in',
  targetDateIso: '2026-12-18T09:00:00+05:30',
  eventDatesLabel: 'December 18–19, 2026 (Configurable)',
  announcementText:
    'Registrations are open for SympoFest 2026 at Silverton Institute of Technology, Anna Nagar, Chennai.',
  symposiumVenue: 'Silverton Main Campus, Anna Nagar, Chennai',
};

function parseHashRoute(): AppRoute {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === '/') return { page: 'home' };
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');

  if (pathPart === '/events') return { page: 'events' };
  if (pathPart.startsWith('/events/')) {
    return { page: 'event-detail', slug: pathPart.slice('/events/'.length) };
  }
  if (pathPart === '/register') {
    const eventIdParam = params.get('eventId');
    return {
      page: 'register',
      eventId: eventIdParam && /^\d+$/.test(eventIdParam) ? Number(eventIdParam) : undefined,
    };
  }
  if (pathPart === '/lookup') {
    const codeParam = params.get('code') || undefined;
    return { page: 'lookup', code: codeParam };
  }
  if (pathPart === '/admin') return { page: 'admin' };
  return { page: 'home' };
}

function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'events':
      return '#/events';
    case 'event-detail':
      return `#/events/${route.slug}`;
    case 'register':
      return route.eventId ? `#/register?eventId=${route.eventId}` : '#/register';
    case 'lookup':
      return route.code ? `#/lookup?code=${encodeURIComponent(route.code)}` : '#/lookup';
    case 'admin':
      return '#/admin';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [config, setConfig] = useState<SymposiumConfig>(FALLBACK_CONFIG);
  const [events, setEvents] = useState<SymposiumEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPublicData = useCallback(async () => {
    try {
      const [cfgRes, evRes] = await Promise.all([fetchConfig(), fetchEvents()]);
      setConfig(cfgRes);
      setEvents(evRes.events);
    } catch (err) {
      console.error('Failed to load symposium data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    const targetHash = routeToHash(nextRoute);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const detailEvent =
    route.page === 'event-detail'
      ? events.find((e) => e.slug === route.slug) || null
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#1E293B]">
      <Navbar currentRoute={route} onNavigate={navigate} />

      <main className="flex-1 flex flex-col">
        {route.page === 'home' && (
          <HomeView
            config={config}
            events={events}
            loading={loading}
            onNavigate={navigate}
          />
        )}

        {route.page === 'events' && (
          <EventsListView
            events={events}
            loading={loading}
            onNavigate={navigate}
          />
        )}

        {route.page === 'event-detail' && (
          <EventDetailView
            event={detailEvent}
            loading={loading}
            onNavigate={navigate}
          />
        )}

        {route.page === 'register' && (
          <RegistrationView
            events={events}
            config={config}
            initialEventId={route.eventId}
            onRegistrationCreated={loadPublicData}
            onNavigate={navigate}
          />
        )}

        {route.page === 'lookup' && (
          <LookupView config={config} initialCode={route.code} />
        )}

        {route.page === 'admin' && (
          <AdminView
            events={events}
            config={config}
            onDataUpdated={loadPublicData}
          />
        )}
      </main>

      <Footer config={config} onNavigate={navigate} />
    </div>
  );
}
