import React from 'react';
import { Link } from 'react-router-dom';
import { Settings as SettingsIcon, LogOut } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { useAuth } from '@/lib/AuthContext';

const baseClass = 'w-10 h-10 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors shrink-0';

// Settings gear — sits in the top-right of every page header for signed-in users
export function SettingsGear({ className = '' }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return null;
  return (
    <Link
      to={createPageUrl('Settings')}
      aria-label="Settings"
      title="Settings"
      className={`${baseClass} ${className}`}
    >
      <SettingsIcon className="w-5 h-5" />
    </Link>
  );
}

// Log out — sits in the top-left of every page header for signed-in users
export function LogoutButton({ className = '' }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return null;
  return (
    <button
      type="button"
      onClick={() => base44.auth.logout('/')}
      aria-label="Log out"
      title="Log out"
      className={`${baseClass} ${className}`}
    >
      <LogOut className="w-5 h-5" />
    </button>
  );
}