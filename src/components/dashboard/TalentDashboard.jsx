import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { base44 } from '@/api/base44Client';
import {
  Star, Calendar, MessageSquare, Eye, TrendingUp,
  CheckCircle2, ChevronRight, Settings, Shield, Pencil, Mail,
  XCircle, Loader2, Zap
} from 'lucide-react';
import TalentCalendar from './TalentCalendar';
import ProfileVisibilityToggle from '@/components/talent/ProfileVisibilityToggle';
import JunkFolderReminder from '@/components/talent/JunkFolderReminder';
import { money } from '@/lib/currency';

export default function TalentDashboard({ user, talentProfile, recentBookings }) {
  const [decided, setDecided] = useState({});
  const [actingId, setActingId] = useState(null);
  const pendingBookings = recentBookings.filter(b => b.status === 'pending' && !decided[b.id]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [coverCount, setCoverCount] = useState(0);

  // Open gigs on the last-minute cover board — a count is enough to point talent there
  useEffect(() => {
    base44.entities.CoverRequest.count({ status: 'open' }).then(setCoverCount).catch(() => {});
  }, []);

  // Accepting or declining is validated server-side; a decline also messages the
  // client with an apology from the backend.
  const handlePendingAction = async (bookingId, status) => {
    setActingId(bookingId);
    try {
      await base44.functions.invoke('updateBookingStatus', { booking_id: bookingId, status });
      setDecided(prev => ({ ...prev, [bookingId]: status }));
    } finally {
      setActingId(null);
    }
  };

  useEffect(() => {
    if (!user) return;
    base44.entities.Message.filter({ receiver_id: user.id, is_read: false }).then(msgs => setUnreadCount(msgs.length));
    const unsub = base44.entities.Message.subscribe((event) => {
      if (event.type === 'create' && event.data?.receiver_id === user.id) setUnreadCount(prev => prev + 1);
      if (event.type === 'update' && event.data?.is_read && event.data?.receiver_id === user.id) setUnreadCount(prev => Math.max(0, prev - 1));
    });
    return () => unsub();
  }, [user]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Create Profile Banner — first thing talent without a profile see */}
      {!talentProfile && (
        <Link to="/TalentSetup" className="block mb-8 group">
          <div className="rounded-3xl border-2 border-orange-500/60 bg-gradient-to-br from-orange-600/20 via-zinc-900 to-zinc-950 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <span className="text-4xl">🎤</span>
            <div className="flex-1">
              <h2 className="text-xl sm:text-2xl font-bold mb-1">Welcome! First step: create your profile</h2>
              <p className="text-zinc-400 text-sm sm:text-base">You're not discoverable yet — set up your profile so event organizers can find and book you.</p>
            </div>
            <Button className="bg-orange-600 hover:bg-orange-500 text-white h-12 px-6 text-base font-semibold shrink-0 w-full sm:w-auto">
              <Star className="w-5 h-5 mr-2" />
              Create Profile
            </Button>
          </div>
        </Link>
      )}

      {/* Bookings and reminders arrive by email — keep them out of the junk folder */}
      <JunkFolderReminder className="mb-8" />

      {/* Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden mb-8 bg-zinc-900 border border-zinc-700 p-8">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <p className="text-zinc-400 font-medium mb-2">Welcome back, {user?.full_name?.split(' ')[0]} 🎭</p>
            <h1 className="text-3xl font-bold mb-3">Your Talent Dashboard</h1>
            <p className="text-zinc-500 max-w-md">Manage bookings, showcase your talent, and grow your audience.</p>
          </div>
          {!talentProfile ? (
            <Link to={createPageUrl('TalentSetup')}>
              <Button className="bg-white text-black hover:bg-zinc-100 h-12 px-6 text-base font-semibold shrink-0">
                <Star className="w-5 h-5 mr-2" />
                Create Profile
              </Button>
            </Link>
          ) : (
            pendingBookings.length > 0 && (
              <div className="bg-zinc-800 border border-zinc-600 rounded-2xl px-5 py-4 shrink-0 text-center">
                <p className="text-2xl font-bold text-white">{pendingBookings.length}</p>
                <p className="text-zinc-400 text-sm">Pending {pendingBookings.length === 1 ? 'Request' : 'Requests'}</p>
              </div>
            )
          )}
        </div>
      </div>

      {talentProfile && (
        <div className="mb-8 rounded-2xl border border-amber-600/40 bg-amber-950/30 p-4 flex items-start gap-3">
          <Mail className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-200">Booking emails may land in your junk folder</p>
            <p className="text-xs text-amber-200/70 mt-1 leading-relaxed">
              Booking requests and gig confirmations are emailed to <span className="text-amber-100">{user?.email}</span>. If they don't appear in your inbox, open your spam or junk folder and mark them as <span className="text-amber-100">"Not junk"</span> so you never miss a booking.
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {talentProfile && <ProfileVisibilityToggle profile={talentProfile} onUpdated={() => {}} />}

          {/* Quick Actions */}
          <div>
            <h2 className="font-semibold text-lg mb-4">Manage</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <Link to={`/TalentSetup?edit=true`}>
                <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 cursor-pointer h-full transition-colors">
                  <Pencil className="w-8 h-8 text-white mb-3" />
                  <h3 className="font-semibold mb-1">Edit Profile</h3>
                  <p className="text-sm text-zinc-500">Bio, photos, videos</p>
                </motion.div>
              </Link>
              {talentProfile?.id ? (
                <Link to={`/TalentProfile?id=${talentProfile.id}`}>
                  <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 cursor-pointer h-full transition-colors">
                    <Eye className="w-8 h-8 text-white mb-3" />
                    <h3 className="font-semibold mb-1">My Profile</h3>
                    <p className="text-sm text-zinc-500">How others see you</p>
                  </motion.div>
                </Link>
              ) : (
                <Link to="/TalentSetup">
                  <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 cursor-pointer h-full transition-colors">
                    <Eye className="w-8 h-8 text-white mb-3" />
                    <h3 className="font-semibold mb-1">My Profile</h3>
                    <p className="text-sm text-zinc-500">Set up your profile first</p>
                  </motion.div>
                </Link>
              )}
              <Link to={createPageUrl('Messages')}>
                <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 cursor-pointer h-full transition-colors">
                  <MessageSquare className="w-8 h-8 text-white mb-3" />
                  <h3 className="font-semibold mb-1">Messages</h3>
                  <p className="text-sm text-zinc-500">Chat with clients</p>
                </motion.div>
              </Link>
              <Link to="/TalentAvailability">
                <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-purple-900/40 border border-purple-700/60 hover:border-purple-500 cursor-pointer h-full transition-colors">
                  <Calendar className="w-8 h-8 text-purple-400 mb-3" />
                  <h3 className="font-semibold mb-1">Availability</h3>
                  <p className="text-sm text-zinc-500">Block / open dates</p>
                </motion.div>
              </Link>
              <Link to="/Cover">
                <motion.div whileHover={{ scale: 1.02 }} className="p-5 rounded-2xl bg-orange-900/30 border border-orange-700/60 hover:border-orange-500 cursor-pointer h-full transition-colors">
                  <Zap className="w-8 h-8 text-orange-400 mb-3" />
                  <h3 className="font-semibold mb-1">Last-minute cover</h3>
                  <p className="text-sm text-zinc-500">
                    {coverCount > 0 ? `${coverCount} ${coverCount === 1 ? 'gig needs' : 'gigs need'} cover` : 'Gigs needing cover'}
                  </p>
                </motion.div>
              </Link>
            </div>
          </div>

          {/* Pending Requests */}
          {pendingBookings.length > 0 && (
            <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-white">
                <Calendar className="w-5 h-5" />
                Pending Requests ({pendingBookings.length})
              </h2>
              <div className="space-y-3">
                {pendingBookings.map((booking) => (
                  <div key={booking.id} className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/50">
                    <Link
                      to={createPageUrl('BookingDetails') + `?id=${booking.id}`}
                      className="flex items-center gap-4 mb-4"
                    >
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate">{booking.event_name || 'Event'}</h4>
                        <p className="text-sm text-zinc-500">By {booking.seeker_name} • {booking.event_date}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-zinc-500">{booking.duration_hours}h</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-600" />
                    </Link>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button
                        onClick={() => handlePendingAction(booking.id, 'accepted')}
                        disabled={actingId === booking.id}
                        className="flex-1 h-12 text-base font-bold bg-green-600 hover:bg-green-500 text-white"
                      >
                        {actingId === booking.id
                          ? <Loader2 className="w-5 h-5 animate-spin" />
                          : <><CheckCircle2 className="w-5 h-5 mr-2" />Accept booking</>}
                      </Button>
                      <Button
                        onClick={() => handlePendingAction(booking.id, 'declined')}
                        disabled={actingId === booking.id}
                        variant="outline"
                        className="flex-1 h-12 text-base font-bold border-2 border-red-500 text-red-400 hover:bg-red-500/20 hover:text-red-300"
                      >
                        <XCircle className="w-5 h-5 mr-2" />
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Calendar */}
          <TalentCalendar bookings={recentBookings} />

          {/* Recent Bookings List */}
          <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold">All Recent Bookings</h2>
              <Link to={createPageUrl('Bookings')}>
                <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-white">
                  View all <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
            {recentBookings.length === 0 ? (
              <div className="text-center py-10">
                <Calendar className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
                <p className="text-zinc-500">No bookings yet</p>
                <p className="text-sm text-zinc-600 mt-1">Complete your profile to start getting booked</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentBookings.map((booking) => (
                  <Link key={booking.id} to={createPageUrl('BookingDetails') + `?id=${booking.id}`}>
                    <motion.div whileHover={{ backgroundColor: 'rgba(255,255,255,0.04)' }} className="flex items-center gap-4 p-4 rounded-xl border border-zinc-800 cursor-pointer">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate">{booking.event_name || 'Event'}</h4>
                        <p className="text-sm text-zinc-500">{booking.seeker_name} • {booking.event_date}</p>
                      </div>
                      <Badge className={
                        booking.status === 'confirmed' ? 'bg-white/20 text-white' :
                        booking.status === 'pending' ? 'bg-zinc-700 text-zinc-300' :
                        booking.status === 'completed' ? 'bg-white/10 text-zinc-300' :
                        'bg-zinc-800 text-zinc-500'
                      }>{booking.status}</Badge>
                    </motion.div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Profile Stats */}
          {talentProfile && (
            <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-zinc-400" />
                My Stats
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500">Rating</span>
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 text-white fill-white" />
                    <span className="font-semibold">{talentProfile.average_rating?.toFixed(1) || 'N/A'}</span>
                    <span className="text-zinc-600 text-xs">({talentProfile.total_reviews || 0})</span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500">Total Bookings</span>
                  <span className="font-semibold">{talentProfile.total_bookings || 0}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500">Rate</span>
                  <span className="font-semibold text-white">{money(talentProfile.hourly_rate, talentProfile.currency)}/hr</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500">Verified</span>
                  {talentProfile.is_verified ? (
                    <Badge className="bg-white/20 text-white">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> Yes
                    </Badge>
                  ) : (
                    <Link to={createPageUrl('Verification')}>
                      <Badge className="bg-zinc-700 text-zinc-300 cursor-pointer hover:bg-zinc-600">
                        Get Verified
                      </Badge>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}


          {/* Quick Links */}
          <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-6">
            <h3 className="font-semibold mb-4">Quick Links</h3>
            <div className="space-y-1">
              {[
                { to: '/TalentSetup?edit=true', icon: Pencil, label: 'Edit Profile' },
                { to: talentProfile?.id ? `/TalentProfile?id=${talentProfile.id}` : '/TalentSetup', icon: Eye, label: 'View My Profile' },
                { to: '/TalentAvailability', icon: Calendar, label: 'Manage Availability' },
                { to: '/Cover', icon: Zap, label: 'Last-minute cover', badge: coverCount },
                { to: '/Verification', icon: Shield, label: 'Verification' },
                { to: '/Bookings', icon: Calendar, label: 'All Bookings' },
                { to: '/Messages', icon: MessageSquare, label: 'Messages', badge: unreadCount },
                { to: '/Settings', icon: Settings, label: 'Settings' },
              ].map(({ to, icon: Icon, label, badge }) => (
                <Link key={to} to={to}>
                  <Button variant="ghost" className="w-full justify-start text-zinc-400 hover:text-white hover:bg-zinc-800">
                    <Icon className="w-4 h-4 mr-3" />
                    <span className="flex-1 text-left">{label}</span>
                    {badge > 0 && <span className="ml-auto bg-white text-black text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">{badge}</span>}
                  </Button>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}