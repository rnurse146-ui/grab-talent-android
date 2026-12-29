import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Calendar, ChevronRight, Loader2 } from 'lucide-react';

const statusClass = (status) =>
  status === 'pending'
    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
    : status === 'accepted' || status === 'confirmed'
    ? 'bg-green-500/20 text-green-300 border border-green-500/40'
    : status === 'completed'
    ? 'bg-white/10 text-white border border-white/20'
    : 'bg-zinc-800 text-zinc-400 border border-zinc-700';

// The performer's own bookings, shown on their profile page so requests are
// visible without leaving the profile.
export default function ProfileBookings({ profile }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!profile?.user_id) { setLoading(false); return; }
    (async () => {
      try {
        const items = await base44.entities.Booking.filter({ talent_user_id: profile.user_id }, '-created_date', 6);
        if (!cancelled) setBookings(items);
      } catch {
        if (!cancelled) setBookings([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [profile?.user_id]);

  const pending = bookings.filter((b) => b.status === 'pending').length;

  return (
    <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Calendar className="w-4 h-4 text-purple-400" />
          Your Bookings
          {pending > 0 && (
            <span className="bg-purple-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">{pending} new</span>
          )}
        </h3>
        <Link to={createPageUrl('Bookings')} className="text-sm text-zinc-400 hover:text-white flex items-center gap-1">
          View all <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {loading ? (
        <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-500" /></div>
      ) : bookings.length === 0 ? (
        <p className="text-sm text-zinc-400 py-2">No booking requests yet. When a client books you, it appears here.</p>
      ) : (
        <div className="space-y-2">
          {bookings.map((booking) => (
            <Link
              key={booking.id}
              to={createPageUrl('BookingDetails') + `?id=${booking.id}`}
              className="flex items-center gap-3 p-3 rounded-xl border border-zinc-800 hover:bg-zinc-800/60 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{booking.event_name || 'Event'}</p>
                <p className="text-sm text-zinc-400 truncate">{booking.seeker_name || 'Client'} • {booking.event_date}</p>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full capitalize shrink-0 ${statusClass(booking.status)}`}>
                {booking.status}
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}