import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import GuestLoginPrompt from '@/components/GuestLoginPrompt';
import { categoryLabel } from '@/lib/categoryLabel';
import { money } from '@/lib/currency';
import { socialHref } from '@/lib/socialLinks';
import { equipmentOption } from '@/lib/equipment';
import { useAuth } from '@/lib/AuthContext';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, MapPin, Banknote, CheckCircle2, Clock, Calendar, ChevronLeft, ChevronRight, MessageSquare, Image, Loader2, Award, Eye, Pencil, Instagram, Facebook, Youtube, Globe, Music, Play, Compass, Handshake, Zap, Settings as SettingsIcon } from 'lucide-react';
import TikTokIcon from '@/components/TikTokIcon';
import { isVideoUrl, isAudioUrl, isImageUrl } from '@/lib/mediaType';
import AvailabilityMiniCalendar from '@/components/talent/AvailabilityMiniCalendar';
import AvailabilityManager from '@/components/talent/AvailabilityManager';
import ShareProfile from '@/components/talent/ShareProfile';
import ProfileBookings from '@/components/talent/ProfileBookings';
import ProfileVisibilityToggle from '@/components/talent/ProfileVisibilityToggle';
import JunkFolderReminder from '@/components/talent/JunkFolderReminder';
import MediaViewer from '@/components/talent/MediaViewer';
import Logo from '@/components/Logo';
import SafetyMenu from '@/components/safety/SafetyMenu';
import { SettingsGear, LogoutButton } from '@/components/HeaderActions';
import { getHiddenUserIds } from '@/lib/safety';
import { getBrowseOrigin } from '@/lib/browseOrigin';
import { Ban } from 'lucide-react';

export default function TalentProfile() {
  const urlParams = new URLSearchParams(window.location.search);
  const profileId = urlParams.get('id');
  const eventDate = urlParams.get('event_date');
  const eventName = urlParams.get('event_name');

  const navigate = useNavigate();
  const location = useLocation();
  // Opened from a swiping deck — offer a one-tap way straight back to it
  const fromDeck = Boolean(location.state?.fromDeck);
  const fromNetwork = Boolean(location.state?.fromNetwork);
  const deckBack = fromDeck ? 'Back to deck' : fromNetwork ? 'Back to network' : null;
  const { isGuest } = useAuth();
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  const [profile, setProfile] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [user, setUser] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);

  // Back returns to the page the visitor was browsing talent on (Maybe List,
  // Discover, the A–Z list) — not to a chat they hopped through on the way.
  const browseBack = location.state?.backTo || getBrowseOrigin();
  const goBack = () => {
    if (browseBack && !isOwner) navigate(browseBack, { replace: true });
    else navigate(-1);
  };
  const [viewerIndex, setViewerIndex] = useState(null);
  // Hidden because of a block in either direction — the profile is unavailable
  const [blocked, setBlocked] = useState(false);

  useEffect(() => { loadData(); }, [profileId]);

  const loadData = async () => {
    if (!profileId) { setLoading(false); return; }
    try {
      const profileData = await base44.entities.TalentProfile.get(profileId);
      setProfile(profileData);
      let currentUser = null;
      try { currentUser = await base44.auth.me(); setUser(currentUser); } catch {}
      setIsOwner(currentUser ? profileData.user_id === currentUser.id : false);
      if (currentUser && profileData.user_id !== currentUser.id) {
        const hidden = await getHiddenUserIds();
        setBlocked(hidden.includes(profileData.user_id));
      }
      const profileReviews = await base44.entities.Review.filter({ talent_profile_id: profileId }, '-created_date', 10);
      setReviews(profileReviews);
    } catch (e) {
      console.error('Failed to load profile', e);
    }
    setLoading(false);
  };

  if (loading) return (<div className="min-h-screen bg-black flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-white" /></div>);
  if (!profile) return (<div className="min-h-screen bg-black text-white flex items-center justify-center"><div className="text-center"><h1 className="text-2xl font-bold mb-4">Profile not found</h1><Link to={createPageUrl('Dashboard')}><Button>Go to Dashboard</Button></Link></div></div>);

  if (blocked) return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="text-center max-w-sm">
        <Ban className="w-10 h-10 text-zinc-600 mx-auto mb-4" />
        <h1 className="text-xl font-bold mb-2">This profile isn't available</h1>
        <p className="text-zinc-400 mb-6">You can't view or book this performer.</p>
        <Button onClick={() => navigate(-1)} className="bg-white text-black hover:bg-zinc-200">Go back</Button>
      </div>
    </div>
  );

  const socialLinks = [
    { key: 'instagram', url: profile.social_links?.instagram, Icon: Instagram },
    { key: 'tiktok', url: profile.social_links?.tiktok, Icon: TikTokIcon },
    { key: 'facebook', url: profile.social_links?.facebook, Icon: Facebook },
    { key: 'youtube', url: profile.social_links?.youtube, Icon: Youtube },
    { key: 'website', url: profile.social_links?.website, Icon: Globe },
  ].map(s => ({ ...s, href: socialHref(s.key, s.url) }));
  const hasSocial = socialLinks.some(s => s.href);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] border-b border-zinc-800 bg-black sticky top-0 md:top-14 z-10">
        <div className="flex items-center gap-1">
          <LogoutButton />
          <Button variant="outline" onClick={goBack} className="bg-white/10 border-white/30 text-white hover:bg-white/20 font-semibold px-2"><ChevronLeft className="w-4 h-4 mr-1" />{deckBack || 'Back'}</Button>
        </div>
        <Link to={isGuest ? '/' : createPageUrl('Dashboard')}><Logo className="h-12 w-auto" variant="light" /></Link>
        <div className="flex items-center gap-1">
          <SettingsGear />
          {isOwner && (<Link to={createPageUrl('TalentSetup') + '?edit=true'}><Button size="sm" className="bg-white text-black hover:bg-zinc-100">Edit</Button></Link>)}
        </div>
      </div>

      {isOwner && (
        <div className="bg-purple-900/30 border-b border-purple-700/40 px-6 py-3">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-purple-300 text-sm">
              <Eye className="w-4 h-4" />
              <span>You're viewing your public profile — this is exactly how others see you</span>
            </div>
            <Link to={createPageUrl('TalentSetup') + '?edit=true'}>
              <Button size="sm" className="bg-white text-black hover:bg-zinc-100 shrink-0">
                <Pencil className="w-3.5 h-3.5 mr-1.5" />
                Edit Profile
              </Button>
            </Link>
          </div>
        </div>
      )}

      {isOwner && (
        <div className="max-w-4xl mx-auto px-6 pt-6">
          <JunkFolderReminder />
        </div>
      )}

      {!isOwner && eventDate && (
        <div className="bg-amber-950/40 border-b border-amber-700/40 px-6 py-3">
          <div className="max-w-4xl mx-auto flex items-center gap-3 text-sm">
            <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-amber-200">
              Booking for{eventName ? <strong className="text-white"> {eventName}</strong> : ''} on{' '}
              <strong className="text-white">{new Date(eventDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
            </span>
          </div>
        </div>
      )}

      <div className={`max-w-4xl mx-auto px-6 py-8 ${deckBack && !isOwner ? 'pb-28' : ''}`}>
        <div className="flex flex-col md:flex-row gap-8 mb-10">
          <div className="md:w-1/3">
            <div className="rounded-3xl overflow-hidden bg-slate-800">
              {profile.profile_video ? (
                profile.profile_video.match(/\.(mp4|mov|webm)/i) ? (
                  <video src={profile.profile_video} controls autoPlay muted loop playsInline className="w-full aspect-square object-cover" poster={profile.profile_photo || undefined} />
                ) : isImageUrl(profile.profile_video) ? (
                  <img src={profile.profile_video} alt={`${profile.stage_name} — best work`} className="w-full aspect-square object-cover" />
                ) : (
                  <div className="aspect-square flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-purple-900 to-orange-900 p-6">
                    {profile.profile_photo && <img src={profile.profile_photo} alt={profile.stage_name} className="w-24 h-24 rounded-full object-cover border-4 border-white/20" />}
                    <audio src={profile.profile_video} controls className="w-full" />
                    <p className="text-sm text-slate-300 text-center">🎵 Music Sample</p>
                  </div>
                )
              ) : profile.profile_photo ? (
                <img src={profile.profile_photo} alt={profile.stage_name} className="w-full aspect-square object-cover" />
              ) : (
                <div className="aspect-square bg-gradient-to-br from-purple-900 to-orange-900 flex items-center justify-center"><span className="text-6xl">🎭</span></div>
              )}
            </div>
          </div>
          <div className="md:w-2/3">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-3xl font-bold">{profile.stage_name}</h1>
                  {profile.is_verified && (<Badge className="bg-green-500 text-white"><CheckCircle2 className="w-3 h-3 mr-1" />Verified</Badge>)}
                  {profile.last_minute_available && (<Badge className="bg-orange-500/20 text-orange-300 border border-orange-500/40"><Zap className="w-3 h-3 mr-1" />Last-minute cover</Badge>)}
                </div>
                <p className="text-zinc-400 text-lg capitalize">{(profile.talent_categories?.length ? profile.talent_categories : [profile.talent_category]).map(c => categoryLabel(c)).join(' • ')}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 mb-6">
              <div className="flex items-center gap-2 text-slate-300"><MapPin className="w-4 h-4 text-slate-500" />{profile.location_city}<span className="text-slate-500">{profile.location_radius >= 25000 ? '(Available worldwide)' : `(${profile.location_radius} mile radius)`}</span></div>
              {profile.hourly_rate != null && (<div className="flex items-center gap-2 text-slate-300"><Banknote className="w-4 h-4 text-slate-500" />{money(profile.hourly_rate, profile.currency)}/hour</div>)}
              {profile.evening_rate != null && (<div className="flex items-center gap-2 text-slate-300"><Clock className="w-4 h-4 text-slate-500" />{money(profile.evening_rate, profile.currency)} evening rate</div>)}
              {profile.day_rate != null && (<div className="flex items-center gap-2 text-slate-300"><Calendar className="w-4 h-4 text-slate-500" />{money(profile.day_rate, profile.currency)} day rate</div>)}
              <div className="flex items-center gap-2 text-slate-300"><Clock className="w-4 h-4 text-slate-500" />Min {profile.minimum_hours}h</div>
            </div>
            <div className="flex gap-6 mb-6">
              {profile.average_rating && (
                <div className="flex items-center gap-2">
                  <div className="flex">{[1,2,3,4,5].map(i => (<Star key={i} className={`w-5 h-5 ${i <= profile.average_rating ? 'text-yellow-500 fill-yellow-500' : 'text-slate-600'}`} />))}</div>
                  <span className="font-semibold">{profile.average_rating.toFixed(1)}</span>
                  <span className="text-slate-500">({profile.total_reviews} reviews)</span>
                </div>
              )}
              {profile.total_bookings > 0 && (<div className="flex items-center gap-2 text-slate-400"><Calendar className="w-4 h-4" />{profile.total_bookings} bookings</div>)}
            </div>
            {(profile.experience_years || profile.specialties?.length > 0 || profile.genres?.length > 0) && (
              <div className="flex flex-wrap gap-2 mb-6">
                {profile.experience_years && (<Badge className="bg-purple-500/20 text-purple-300"><Award className="w-3 h-3 mr-1" />{profile.experience_years} years experience</Badge>)}
                {profile.specialties?.map((spec, i) => (<Badge key={i} variant="secondary" className="bg-slate-800 text-slate-300">{spec}</Badge>))}
                {profile.genres?.map((genre, i) => (<Badge key={`g-${i}`} variant="secondary" className="bg-purple-500/20 text-purple-200"><Music className="w-3 h-3 mr-1" />{genre}</Badge>))}
              </div>
            )}

            {hasSocial && (
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="text-sm text-slate-500">Find me on:</span>
                {socialLinks.filter(s => s.href).map(s => (
                  <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition-colors">
                    <s.Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            )}
            {!isOwner && (
              <div className="flex gap-3">
                {!user ? (
                  <>
                    <Button size="lg" onClick={() => setShowLoginPrompt(true)} className="bg-white text-black hover:bg-zinc-100"><Calendar className="w-5 h-5 mr-2" />Book Now</Button>
                    <Button size="lg" variant="outline" onClick={() => setShowLoginPrompt(true)} className="border-zinc-700 bg-transparent"><MessageSquare className="w-5 h-5 mr-2" />Message</Button>
                  </>
                ) : (
                  <>
                    <Link to={createPageUrl('BookTalent') + `?talent_id=${profile.id}${eventDate ? '&event_date=' + eventDate : ''}${eventName ? '&event_name=' + encodeURIComponent(eventName) : ''}`}><Button size="lg" className="bg-white text-black hover:bg-zinc-100"><Calendar className="w-5 h-5 mr-2" />Book Now</Button></Link>
                    <Link to={createPageUrl('Messages') + `?to=${profile.user_id}`}><Button size="lg" variant="outline" className="border-zinc-700 bg-transparent"><MessageSquare className="w-5 h-5 mr-2" />Message</Button></Link>
                    <SafetyMenu
                      userId={profile.user_id}
                      currentUserId={user?.id}
                      name={profile.stage_name}
                      profileId={profile.id}
                      context="profile"
                      className="border border-zinc-700 h-10 w-10"
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {isOwner && (<ShareProfile profile={profile} />)}

        {/* Owner only: whether they're visible to seekers (toggle on/off) and their bookings */}
        {isOwner && (
          <div className="mb-10 space-y-6">
            <ProfileVisibilityToggle profile={profile} onUpdated={setProfile} />
            <ProfileBookings profile={profile} />
          </div>
        )}

        {/* Straight through to the settings page from the profile */}
        {user && (
          <Link
            to={createPageUrl('Settings')}
            className="flex items-center gap-3 mb-10 bg-zinc-900 border border-zinc-700 rounded-2xl p-4 hover:bg-zinc-800/70 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center shrink-0">
              <SettingsIcon className="w-5 h-5 text-zinc-300" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Settings</p>
              <p className="text-sm text-zinc-400">Account, notifications, privacy and sign out</p>
            </div>
            <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
          </Link>
        )}

        {profile.bio && (<div className="mb-10"><h2 className="text-xl font-semibold mb-4">About</h2><p className="text-slate-300 whitespace-pre-line selectable-text">{profile.bio}</p></div>)}

        {profile.equipment_provided?.length > 0 && (
          <div className="mb-10">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Zap className="w-5 h-5 text-orange-400" />What they bring</h2>
            <div className="flex flex-wrap gap-2">
              {profile.equipment_provided.map((item) => {
                const eq = equipmentOption(item);
                return (<Badge key={item} variant="secondary" className="bg-slate-800 text-slate-200">{eq.icon} {eq.label}</Badge>);
              })}
            </div>
          </div>
        )}

        <div className="mb-10">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Calendar className="w-5 h-5 text-purple-400" />Availability</h2>
          {isOwner ? (
            <AvailabilityManager talentProfileId={profile.id} talentUserId={profile.user_id} />
          ) : (
            <AvailabilityMiniCalendar talentProfileId={profile.id} />
          )}
        </div>

        {profile.media_gallery?.length > 0 && (
          <div className="mb-10">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Image className="w-5 h-5 text-purple-400" />Gallery</h2>
            <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
              {profile.media_gallery.map((url, i) => (
                <motion.div key={i} whileHover={{ scale: 1.02 }} className="relative aspect-square rounded-xl overflow-hidden cursor-pointer bg-slate-800" onClick={() => setViewerIndex(i)}>
                  {isVideoUrl(url) ? (
                    <>
                      <video src={url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30"><Play className="w-8 h-8 text-white fill-white" /></div>
                    </>
                  ) : isAudioUrl(url) ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-purple-900/60 to-slate-800">
                      <Music className="w-7 h-7 text-purple-300" />
                      <span className="text-[10px] text-slate-400">Audio clip</span>
                    </div>
                  ) : (
                    <img src={url} alt="" className="w-full h-full object-cover" />
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Star className="w-5 h-5 text-yellow-500" />Reviews</h2>
          {reviews.length === 0 ? (
            <div className="text-center py-10 bg-slate-900/50 rounded-2xl border border-slate-800"><Star className="w-10 h-10 text-slate-700 mx-auto mb-3" /><p className="text-slate-400">No reviews yet</p></div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review.id} className="p-5 bg-zinc-900 rounded-2xl border border-zinc-800">
                  <div className="flex items-start justify-between mb-3">
                    <div><p className="font-medium">{review.reviewer_name || 'Anonymous'}</p><p className="text-sm text-slate-500">{review.event_type} • {review.event_date}</p></div>
                    <div className="flex">{[1,2,3,4,5].map(i => (<Star key={i} className={`w-4 h-4 ${i <= review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-slate-600'}`} />))}</div>
                  </div>
                  {review.review_text && (<p className="text-slate-300">{review.review_text}</p>)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {viewerIndex !== null && profile.media_gallery?.length > 0 && (
        <MediaViewer
          items={profile.media_gallery}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {deckBack && !isOwner && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={`fab-bottom fixed right-4 md:right-6 z-50 flex h-12 items-center justify-center gap-2 rounded-full px-5 text-white font-semibold shadow-lg active:scale-95 transition-transform ${
            fromNetwork
              ? 'bg-green-500 hover:bg-green-400 shadow-green-500/40'
              : 'bg-purple-600 hover:bg-purple-500 shadow-purple-600/40'
          }`}
        >
          {fromNetwork ? <Handshake className="w-5 h-5" /> : <Compass className="w-5 h-5" />}
          {deckBack}
        </button>
      )}

      <GuestLoginPrompt open={showLoginPrompt} onOpenChange={setShowLoginPrompt} />
    </div>
  );
}