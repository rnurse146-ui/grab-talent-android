import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

// Pages where the floating button would be redundant or intrusive
const HIDDEN_PATHS = ['/Discover', '/Messages', '/login', '/register', '/forgot-password', '/reset-password', '/Onboarding', '/TalentSetup'];

// Always-visible floating shortcut to the Discover deck, on mobile and desktop
export default function FloatingDiscoverButton() {
  const { isAuthenticated, isLoadingAuth, isGuest } = useAuth();
  const location = useLocation();

  if (isLoadingAuth) return null;
  if (!isAuthenticated && !isGuest) return null; // plain login screen needs no shortcut
  // A profile opened from a swiping deck shows its own "Back to ..." button instead
  if (location.state?.fromDeck || location.state?.fromNetwork) return null;
  if (HIDDEN_PATHS.some((p) => location.pathname === p || location.pathname.startsWith(p + '/'))) return null;

  return (
    <Link
      to="/Discover"
      aria-label="Go to Discover"
      className="fab-bottom fixed right-4 md:right-6 z-50 flex h-14 items-center justify-center gap-2 rounded-full bg-purple-600 px-5 text-white shadow-lg shadow-purple-600/40 hover:bg-purple-500 active:scale-95 transition-transform"
    >
      <Compass className="w-6 h-6" />
      <span className="text-sm font-semibold">Discover</span>
    </Link>
  );
}