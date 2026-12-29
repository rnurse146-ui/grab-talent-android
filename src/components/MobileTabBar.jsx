import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Compass, Users, MessageSquare, LayoutDashboard, LogIn, User } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { trackLocation, getTabLocation } from '@/lib/tabNavigation';

const TABS = [
  { to: '/Dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/Discover', label: 'Discover', Icon: Compass },
  // Profile: talent land on their own performer profile, everyone else on their profile & settings.
  // Sits in the middle as the hub, with talent connect and messages either side.
  { to: '/Profile', label: 'Profile', Icon: User },
  { to: '/TalentNetwork', label: 'Connect', Icon: Users },
  { to: '/Messages', label: 'Messages', Icon: MessageSquare },
];

export default function MobileTabBar() {
  const { isAuthenticated, isLoadingAuth, isGuest } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // Per-tab scroll memory — preserves each tab's scroll height/state across switches
  const scrollMemory = useRef({});
  // The signed-in performer's own profile, so the Profile tab can open it directly
  const [talentProfileId, setTalentProfileId] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await base44.auth.me();
        const mine = await base44.entities.TalentProfile.filter({ user_id: me.id });
        if (!cancelled) setTalentProfileId(mine[0]?.id || null);
      } catch {
        if (!cancelled) setTalentProfileId(null);
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  // Track every location so each tab remembers the sub-page it was left on
  const activeTab = trackLocation(location.pathname, location.search);

  // Restore the remembered scroll position when a tab is revisited
  useEffect(() => {
    const saved = scrollMemory.current[location.pathname];
    if (!saved) return;
    const restore = () => {
      const container = document.querySelector('.ptr-scroll');
      if (container) container.scrollTop = saved.containerY || 0;
      window.scrollTo(0, saved.windowY || 0);
    };
    requestAnimationFrame(restore);
    // re-apply once the page content has settled (data loads, layouts settle)
    const t = setTimeout(restore, 350);
    return () => clearTimeout(t);
  }, [location.pathname]);

  if (isLoadingAuth) return null;

  // Guest browsing: slim bar offering Discover and sign-in only
  if (!isAuthenticated && isGuest) {
    return (
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-black border-t border-zinc-800" style={{ transform: 'translateZ(0)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-stretch justify-around px-2 h-16">
          <button
            type="button"
            onClick={() => navigate('/Discover', { replace: true, state: { fromBottomTab: true } })}
            className={`flex flex-col items-center justify-center gap-1 flex-1 text-[11px] font-medium ${activeTab === '/Discover' ? 'text-white' : 'text-zinc-500'}`}
          >
            <Compass className="w-5 h-5" />
            <span>Discover</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/login?returnTo=%2FDiscover')}
            className="flex flex-col items-center justify-center gap-1 flex-1 text-[11px] font-medium text-zinc-500"
          >
            <LogIn className="w-5 h-5" />
            <span>Sign In</span>
          </button>
        </div>
      </nav>
    );
  }

  if (!isAuthenticated) return null;

  const handleTabTap = (e, to) => {
    e.preventDefault();
    // remember the current tab's scroll state before switching away
    const container = document.querySelector('.ptr-scroll');
    scrollMemory.current[location.pathname] = {
      windowY: window.scrollY,
      containerY: container ? container.scrollTop : 0,
    };

    if (to === '/Profile') {
      if (talentProfileId) {
        navigate(`/TalentProfile?id=${talentProfileId}`, { state: { backTo: '/Dashboard' } });
      } else if (location.pathname !== '/Settings' || location.search) {
        navigate('/Settings');
      }
      return;
    }

    if (to === activeTab) {
      // Re-tapping the active tab resets it to its clean base view
      if (location.pathname !== to || location.search || location.hash) {
        navigate(to, { replace: true, state: to === '/Discover' ? { fromBottomTab: true } : undefined });
      }
      return;
    }

    // Switching tabs: resume the sub-page this tab was last on.
    // Discover marks itself as a root tab view so it hides its back button.
    const target = getTabLocation(to);
    navigate(
      target.pathname + target.search,
      to === '/Discover' ? { state: { fromBottomTab: true } } : undefined
    );
  };

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-black border-t border-zinc-800" style={{ transform: 'translateZ(0)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex items-stretch justify-around px-2 h-16">
        {TABS.map(({ to, label, Icon }) => {
          const onOwnProfile = !!talentProfileId
            && location.pathname === '/TalentProfile'
            && new URLSearchParams(location.search).get('id') === talentProfileId;
          const isActive = to === '/Profile' ? (activeTab === '/Settings' || onOwnProfile) : to === activeTab;

          // The profile tab is the hub: a white circle in the middle of the bar
          if (to === '/Profile') {
            return (
              <button
                key={to}
                type="button"
                onClick={(e) => handleTabTap(e, to)}
                className="flex flex-col items-center justify-end flex-1 pb-1.5"
              >
                <span
                  className={`flex items-center justify-center w-14 h-14 -mt-5 rounded-full bg-white shadow-lg transition-transform ${isActive ? 'ring-2 ring-purple-400 scale-105' : ''}`}
                >
                  <Icon className="w-6 h-6 text-black" strokeWidth={2.2} />
                </span>
                <span className={`text-[11px] font-medium ${isActive ? 'text-white' : 'text-zinc-500'}`}>{label}</span>
              </button>
            );
          }

          return (
            <button
              key={to}
              type="button"
              onClick={(e) => handleTabTap(e, to)}
              className={`flex flex-col items-center justify-center gap-1 flex-1 text-[11px] font-medium transition-colors ${isActive ? 'text-white' : 'text-zinc-500'}`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-purple-400' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}