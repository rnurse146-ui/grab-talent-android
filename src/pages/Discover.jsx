import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { categoryLabel } from '@/lib/categoryLabel';
import { isImageUrl } from '@/lib/mediaType';
import { TALENT_CATEGORIES } from '@/lib/talentCategories';
import { MUSIC_GENRES } from '@/lib/musicGenres';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  X, Heart, Star, MapPin, Banknote, CheckCircle2,
  Filter, ChevronRight, Loader2, List, Calendar, User, Zap, Undo2, Car, ArrowLeft
} from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import Logo from '@/components/Logo';
import { SettingsGear, LogoutButton } from '@/components/HeaderActions';
import DeckVideo from '@/components/DeckVideo';
import GuestLoginPrompt from '@/components/GuestLoginPrompt';
import { useAuth } from '@/lib/AuthContext';
import PullToRefresh from '@/components/PullToRefresh';
import MobileSheetSelect from '@/components/MobileSheetSelect';
import { toast } from '@/components/ui/use-toast';
import { effectiveHourlyRate, typicalTotalRate, rateSummary } from '@/lib/talentPricing';
import { normalizeCity, cityMatches, geocodeCityCached } from '@/lib/cityMatch';
import { getGuestMaybes, addGuestMaybe, mergeGuestMaybes } from '@/lib/guestMaybeList';
import { rankTalents } from '@/lib/discoveryRanking';
import { getHiddenUserIds } from '@/lib/safety';

// Categories live in @/lib/talentCategories so Discover and Talent Network stay in step.

const EMPTY_FILTERS = {
  categories: [],
  genres: [],
  maxPrice: '',
  minPrice: '',
  budgetBasis: 'hourly',
  city: '',
  minRating: '',
  verifiedOnly: false,
  lastMinuteOnly: false,
  equipment: [],
  maxDistance: 'any'
};

export default function Discover() {
  // Session deck memory: coming back to Discover from a talent profile (or any
  // other detour) resumes the deck on the very same card, instead of restarting
  // the "what are you looking for" wizard. Read once per mount so the deck's own
  // saving can't overwrite it before the deck is rebuilt.
  const savedDeckRef = useRef(undefined);
  if (savedDeckRef.current === undefined) {
    try { savedDeckRef.current = JSON.parse(sessionStorage.getItem('gt_discover_state') || 'null'); }
    catch { savedDeckRef.current = null; }
  }
  const savedDeck = savedDeckRef.current;
  const resume = savedDeck?.done ? savedDeck : null;
  const resumeTalentIdRef = useRef(resume?.currentTalentId || null);
  // Members hidden by a block in either direction never reach the deck
  const hiddenIdsRef = useRef(new Set());
  const [user, setUser] = useState(null);
  const [talents, setTalents] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [swiping, setSwiping] = useState(null);
  const [swipedIds, setSwipedIds] = useState(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [maybeCount, setMaybeCount] = useState(0);
  const [eventDate, setEventDate] = useState(savedDeck?.eventDate || '');
  const [lastPass, setLastPass] = useState(null);
  const [passedCount, setPassedCount] = useState(0);
  const [showWelcome, setShowWelcome] = useState(!resume);
  const [welcomeStep, setWelcomeStep] = useState(1);
  const WELCOME_STEPS = 3;
  const dragX = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  // Discover opened from the bottom tab bar is a root view — no back button,
  // since there is no parent screen to return to. Any other entry (a link or
  // an in-app push) keeps its back button.
  const isTabRootView = Boolean(location.state?.fromBottomTab);
  const { isGuest } = useAuth();
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [travelIds, setTravelIds] = useState(new Set());
  // Talent on the Maybe List stays out of every deck load, city search included
  const maybeIdsRef = useRef(new Set());
  const [travelInfo, setTravelInfo] = useState(null);

  const [filtersState, setFilters] = useState({
    categories: [],
    genres: [],
    maxPrice: '',
    minPrice: '',
    budgetBasis: 'hourly',
    city: '',
    minRating: '',
    verifiedOnly: false,
    lastMinuteOnly: false,
    equipment: [],
    maxDistance: 'any',
    ...(resume?.filters || {})
  });
  // Read-only alias — the screen keeps reading `filters`, while a reset can hand
  // loadTalents the fresh values immediately (state updates a tick later)
  const filters = filtersState;
  // How many filters differ from the default — shown as a badge on the Filters button
  const activeFilterCount =
    (filters.categories.length > 0 ? 1 : 0) +
    (filters.genres.length > 0 ? 1 : 0) +
    (filters.city ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0) +
    (filters.minRating ? 1 : 0) +
    (filters.verifiedOnly ? 1 : 0) +
    (filters.lastMinuteOnly ? 1 : 0) +
    (filters.equipment.length > 0 ? 1 : 0) +
    (filters.maxDistance !== 'any' ? 1 : 0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    // Guests browse the deck without an account — swipe history and Maybe List are skipped
    const authed = await base44.auth.isAuthenticated();
    let currentUser = null;
    let swipedSet = new Set();
    if (authed) {
      currentUser = await base44.auth.me();
      // Anything saved on this device while browsing as a guest belongs to the account
      await mergeGuestMaybes(currentUser.id);
      hiddenIdsRef.current = new Set(await getHiddenUserIds());
      const [history, maybe] = await Promise.all([
        base44.entities.SwipeHistory.filter({ seeker_id: currentUser.id }),
        base44.entities.MaybeList.filter({ seeker_id: currentUser.id })
      ]);
      // Passes and talent on the Maybe List both stay out of the deck
      swipedSet = new Set([
        ...history.filter(h => h.action === 'pass').map(h => h.talent_profile_id),
        ...maybe.map(m => m.talent_profile_id)
      ]);
      maybeIdsRef.current = new Set(maybe.map(m => m.talent_profile_id));
      setMaybeCount(maybe.length);
      setPassedCount(history.filter(h => h.action === 'pass').length);
    } else {
      // Guests: talent they've saved to the on-device Maybe List stays out too
      swipedSet = new Set(getGuestMaybes().map(m => m.talent_profile_id));
      maybeIdsRef.current = new Set(swipedSet);
      setMaybeCount(getGuestMaybes().length);
    }
    setUser(currentUser);
    setSwipedIds(swipedSet);
    const deck = await loadTalents(swipedSet, undefined, currentUser?.preferred_city || '');
    // Resume the deck exactly where the user left off (e.g. back from a talent
    // profile): same order of performers, same card on screen. Any performer
    // added since the deck was saved joins the end.
    if (Array.isArray(deck)) {
      const savedIds = resume?.deckIds || [];
      let finalDeck = deck;
      if (savedIds.length > 0) {
        const byId = new Map(deck.map(t => [t.id, t]));
        const seen = new Set(savedIds);
        finalDeck = [
          ...savedIds.map(id => byId.get(id)).filter(Boolean),
          ...deck.filter(t => !seen.has(t.id))
        ];
        setTalents(finalDeck);
      }
      const idx = finalDeck.findIndex(t => t.id === resumeTalentIdRef.current);
      if (idx > 0) setCurrentIndex(idx);
      resumeTalentIdRef.current = null;
    }
  };

  const loadTalents = async (alreadySwiped = swipedIds, dateOverride = undefined, seekerCityOverride = '', filtersOverride = null) => {
    // A reset passes its fresh filters straight in, so the new search runs now
    const filters = filtersOverride || filtersState;
    setLoading(true);
    const activeDate = dateOverride !== undefined ? dateOverride : eventDate;
    
    let query = { is_available: true };
    
    const allTalents = await base44.entities.TalentProfile.filter(query, '-average_rating', 200);
    
    // Saved to the Maybe List: never shown again, whatever the search
    const visibleTalents = allTalents.filter(t => !hiddenIdsRef.current.has(t.user_id));

    let localIds = new Set();
    let filtered = visibleTalents.filter(t => !maybeIdsRef.current.has(t.id));

    if (filters.categories.length > 0) {
      filtered = filtered.filter(t => {
        const cats = t.talent_categories?.length ? t.talent_categories : [t.talent_category];
        return filters.categories.some(c => cats.includes(c));
      });
    }

    // Genres: a band or DJ that plays any of the chosen styles
    if (filters.genres?.length > 0) {
      filtered = filtered.filter(t => {
        const talentGenres = (t.genres || []).map(g => g.toLowerCase());
        return filters.genres.some(g => talentGenres.includes(g.toLowerCase()));
      });
    }

    // Filter by availability date
    if (activeDate) {
      const availabilityRecords = await base44.entities.TalentAvailability.filter({});
      const unavailableIds = new Set();
      availabilityRecords.forEach(rec => {
        const blocked = [...(rec.blocked_dates || []), ...(rec.booking_dates || [])];
        if (blocked.includes(activeDate)) {
          unavailableIds.add(rec.talent_profile_id);
        }
      });
      filtered = filtered.filter(t => !unavailableIds.has(t.id));
    }

    if (filters.minPrice || filters.maxPrice) {
      const min = filters.minPrice ? parseFloat(filters.minPrice) : null;
      const max = filters.maxPrice ? parseFloat(filters.maxPrice) : null;
      filtered = filtered.filter(t => {
        const value = filters.budgetBasis === 'total' ? typicalTotalRate(t) : effectiveHourlyRate(t);
        return value != null && (!min || value >= min) && (!max || value <= max);
      });
    }
    // Smart city matching: London boroughs count as London, and talent within
    // their travel radius of the event city joins the deck after locals —
    // with a fallback banner when nobody is based in the searched city
    if (filters.city) {
      const raw = filters.city.trim();
      const geo = await geocodeCityCached(raw);
      const maxDist = filters.maxDistance !== 'any' ? parseFloat(filters.maxDistance) : null;
      // Talent coordinates are private, so the area and distance maths run on
      // the server and only match flags come back to the browser.
      let areaMatches = {};
      if (geo && filtered.length > 0) {
        try {
          const areaRes = await base44.functions.invoke('matchTalentByArea', {
            profile_ids: filtered.map(t => t.id),
            city: raw,
            max_distance: maxDist
          });
          (areaRes.data?.results || []).forEach(r => { areaMatches[r.id] = r; });
        } catch {
          areaMatches = {};
        }
      }
      // Local = text match (city/town) or home inside the searched area
      // (county/region); everyone else within their travel radius follows
      const cityMatchesTalent = (t) => cityMatches(t, normalizeCity(raw), raw) || areaMatches[t.id]?.in_area === true;
      const local = filtered.filter(cityMatchesTalent);
      const travelers = filtered.filter(t => {
        if (local.includes(t)) return false;
        // No area resolved: keep the generous radius fallback
        if (!geo) return (t.location_radius || 0) >= 30;
        const match = areaMatches[t.id];
        if (!match || match.travels_to !== true) return false;
        // Distance filter: only talent whose home is within the chosen distance
        return maxDist == null || match.within_max_distance === true;
      });
      filtered = [...local, ...travelers];
      localIds = new Set(local.map(t => t.id));
      setTravelIds(new Set(travelers.map(t => t.id)));
      setTravelInfo(travelers.length > 0 ? { city: raw, count: travelers.length, fallback: local.length === 0 } : null);
    } else {
      setTravelIds(new Set());
      setTravelInfo(null);
      // No city filter: talent passed on earlier stays out of the deck
      filtered = filtered.filter(t => !alreadySwiped.has(t.id));
    }
    if (filters.minRating) filtered = filtered.filter(t => (t.average_rating || 0) >= parseFloat(filters.minRating));
    if (filters.verifiedOnly) filtered = filtered.filter(t => t.is_verified === true);
    if (filters.equipment.length > 0) {
      filtered = filtered.filter(t =>
        filters.equipment.every(eq => (t.equipment_provided || []).includes(eq))
      );
    }

    // Rank the deck: quality score (rating, reviews, verification, profile
    // video, completeness), local talent first when no city filter is set,
    // last-minute boost for urgent events, plus a light per-session shuffle
    const eventCity = filters.city || seekerCityOverride || user?.preferred_city || '';
    const daysUntil = activeDate
      ? Math.ceil((new Date(activeDate + 'T12:00:00') - new Date(new Date().toDateString())) / (1000 * 60 * 60 * 24))
      : null;
    filtered = rankTalents(filtered, { eventCity, daysUntilEvent: daysUntil, topIds: [...localIds] });

    // Ticked "last minute": only performers open to short-notice bookings are shown
    if (filters.lastMinuteOnly) {
      filtered = filtered.filter(t => t.last_minute_available === true);
    }

    setTalents(filtered);
    setCurrentIndex(0);
    setLoading(false);
    return filtered;
  };

  const handleUndo = async () => {
    if (!lastPass?.historyId) return;
    await base44.entities.SwipeHistory.delete(lastPass.historyId);
    if (lastPass.maybeId) {
      await base44.entities.MaybeList.delete(lastPass.maybeId);
      setMaybeCount(prev => Math.max(0, prev - 1));
    }
    setSwipedIds(prev => { const next = new Set(prev); next.delete(lastPass.talent.id); return next; });
    if (lastPass.wasPass) setPassedCount(prev => Math.max(0, prev - 1));
    setCurrentIndex(prev => prev - 1);
    setLastPass(null);
  };

  // Bring all previously rejected talent back into the deck so they can be seen again
  const handleRestorePassed = async () => {
    const passed = await base44.entities.SwipeHistory.filter({ seeker_id: user.id, action: 'pass' });
    if (passed.length > 0) {
      await base44.entities.SwipeHistory.deleteMany({ seeker_id: user.id, action: 'pass' });
    }
    const passedTalentIds = new Set(passed.map(h => h.talent_profile_id));
    const nextSwiped = new Set(swipedIds);
    passedTalentIds.forEach(id => nextSwiped.delete(id));
    setSwipedIds(nextSwiped);
    setPassedCount(0);
    setLastPass(null);
    await loadTalents(nextSwiped);
  };

  // Rewind the deck by up to 3 performers to review them again — every press
  // goes back another 3, unlimited times
  const rewindThree = () => {
    if (talents.length === 0) return;
    setLastPass(null);
    setSwiping(null);
    setCurrentIndex(prev => Math.max(0, prev - 3));
  };

  // Go back one performer — if they were passed, undo the pass so they can be
  // swiped again instead of staying blocked from the deck
  const rewindOne = async () => {
    if (currentIndex === 0 || !talents[currentIndex - 1]) return;
    const prevTalent = talents[currentIndex - 1];
    setLastPass(null);
    setSwiping(null);
    setCurrentIndex(prev => prev - 1);
    if (!user) return;
    const passRecords = await base44.entities.SwipeHistory.filter({ seeker_id: user.id, talent_profile_id: prevTalent.id, action: 'pass' });
    if (passRecords.length > 0) {
      await base44.entities.SwipeHistory.deleteMany({ seeker_id: user.id, talent_profile_id: prevTalent.id, action: 'pass' });
      setSwipedIds(prev => { const next = new Set(prev); next.delete(prevTalent.id); return next; });
      setPassedCount(prev => Math.max(0, prev - 1));
    }
  };

  const handleDragEnd = (event, info) => {
    const threshold = 80;
    if (info.offset.x > threshold) {
      handleSwipe('right');
    } else if (info.offset.x < -threshold) {
      handleSwipe('left');
    }
  };

  const handleSwipe = async (direction) => {
    if (!talents[currentIndex]) return;
    const talent = talents[currentIndex];
    // Guests (and anyone not signed in) build their Maybe List on this device —
    // booking still needs an account
    if (!user) {
      if (direction === 'right') {
        addGuestMaybe(talent);
        setMaybeCount(getGuestMaybes().length);
        // Show the signup reminder only once per session — the Maybe List
        // itself keeps saving silently on every swipe
        if (!sessionStorage.getItem('gt_maybe_toast_shown')) {
          sessionStorage.setItem('gt_maybe_toast_shown', '1');
          const reminderToast = toast({ title: 'Saved to your Maybe List', description: 'Create a free account to book them.', action: { altText: 'Close', onClick: () => reminderToast.dismiss() } });
        }
      }
      setSwiping(direction);
      setTimeout(() => {
        setSwiping(null);
        setCurrentIndex(prev => prev + 1);
      }, 300);
      return;
    }
    setSwiping(direction);
    // Move the deck on straight away: if saving the swipe is slow or fails, the
    // card must never stay stuck off-screen with the deck frozen
    setTimeout(() => {
      setSwiping(null);
      setCurrentIndex(prev => prev + 1);
    }, 300);

    // Already saved from an earlier swipe (rewound back to them): don't double-save
    const alreadyMaybe = direction === 'right' &&
      (await base44.entities.MaybeList.filter({ seeker_id: user.id, talent_profile_id: talent.id })).length > 0;

    let historyRecord = null;
    let maybeId = null;
    if (!alreadyMaybe) {
      historyRecord = await base44.entities.SwipeHistory.create({
        seeker_id: user.id,
        talent_profile_id: talent.id,
        action: direction === 'right' ? 'maybe' : 'pass'
      });

      if (direction === 'right') {
        const maybeRecord = await base44.entities.MaybeList.create({
          seeker_id: user.id,
          talent_profile_id: talent.id,
          talent_stage_name: talent.stage_name,
          talent_category: talent.talent_category,
          talent_photo: talent.profile_photo,
          talent_hourly_rate: effectiveHourlyRate(talent),
          talent_currency: talent.currency || 'GBP',
          talent_rating: talent.average_rating,
          talent_city: talent.location_city
        });
        maybeId = maybeRecord.id;
        setMaybeCount(prev => prev + 1);
      }
    }

    if (direction === 'left') setPassedCount(prev => prev + 1);
    setLastPass({ talent, historyId: historyRecord?.id || null, maybeId, wasPass: direction === 'left' });
    setSwipedIds(prev => new Set([...prev, talent.id]));
  };

  const currentTalent = talents[currentIndex];

  // Keep deck progress in this tab's session so returning from a profile picks
  // up on the same card, in the same order, instead of restarting the intro
  // wizard or re-ranking the deck
  const persistDeck = (talentId) => {
    sessionStorage.setItem('gt_discover_state', JSON.stringify({
      done: !showWelcome,
      filters,
      eventDate,
      currentTalentId: talentId || talents[currentIndex]?.id || null,
      deckIds: talents.map(t => t.id)
    }));
  };

  useEffect(() => {
    persistDeck();
  }, [showWelcome, filters, eventDate, currentIndex, talents]);

  const applyFilters = () => {
    loadTalents();
    setShowFilters(false);
  };

  // Wipe every filter and refilter the deck in place — same screen, same scroll
  // position, nothing restarts.
  const resetFiltersAndRefilter = () => {
    setFilters(EMPTY_FILTERS);
    setShowFilters(false);
    loadTalents(swipedIds, undefined, '', EMPTY_FILTERS);
  };

  // The deck ran out: open the filters at the top of this screen so the search
  // can be changed and re-run right here.
  const lookForSomethingDifferent = () => {
    setShowFilters(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleWelcomeStart = () => {
    setShowWelcome(false);
    loadTalents();
  };

  if (showWelcome) return (
    <div className="h-[100dvh] bg-black text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] border-b border-zinc-800 bg-black">
        <div className="flex items-center gap-2">
          {!isTabRootView && (
            <button
              onClick={() => navigate(-1)}
              aria-label="Back to dashboard"
              className="p-3 min-h-[44px] min-w-[44px] -ml-2 rounded-full bg-white text-black active:scale-90 transition-transform"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
          )}
          <Link to={isGuest ? '/' : createPageUrl('Dashboard')}>
            <Logo className="h-12 w-auto" variant="light" />
          </Link>
        </div>
        <span className="text-zinc-500 text-sm">{welcomeStep} / {WELCOME_STEPS}</span>
      </div>

      {/* Progress bar */}
      <div className="flex gap-1 px-6 pt-4">
        {[1,2,3].map(s => (
          <div key={s} className={`h-1 flex-1 rounded-full transition-all duration-300 ${s <= welcomeStep ? 'bg-white' : 'bg-zinc-800'}`} />
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-lg mx-auto px-6 pt-8 pb-32 md:pb-8">

          <AnimatePresence mode="wait">

            {/* Step 1 — Performer Type */}
            {welcomeStep === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
                <div className="text-center mb-8">
                  <div className="text-5xl mb-4">🎭</div>
                  <h1 className="text-2xl font-bold mb-2">What type of performer are you looking for?</h1>
                  <p className="text-zinc-400 text-sm">Select as many as you like, or leave blank to see all.</p>
                </div>
                {filters.categories.length > 0 && (
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs text-zinc-400">{filters.categories.length} selected</span>
                    <button onClick={() => setFilters(f => ({ ...f, categories: [] }))} className="text-xs text-white underline">Clear all</button>
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TALENT_CATEGORIES.filter(c => c.value !== 'all').map(cat => {
                    const active = filters.categories.includes(cat.value);
                    return (
                      <button
                        key={cat.value}
                        onClick={() => setFilters(f => ({
                          ...f,
                          categories: active
                            ? f.categories.filter(c => c !== cat.value)
                            : [...f.categories, cat.value]
                        }))}
                        className={`px-3 py-3 rounded-xl text-sm font-medium border transition-all text-left flex items-center justify-between gap-1 ${
                          active ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        <span>{cat.label}</span>
                        {active && <span className="text-black text-xs font-bold">✓</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Genres — for a band or DJ that plays a particular style */}
                <div className="mt-6">
                  <label className="text-sm font-semibold text-white mb-1 block">🎵 Music genre <span className="text-zinc-500 font-normal">(optional)</span></label>
                  <p className="text-xs text-zinc-400 mb-3">Looking for a band or DJ that plays a particular style? Pick as many as you like.</p>
                  {filters.genres.length > 0 && (
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-zinc-400">{filters.genres.length} selected</span>
                      <button onClick={() => setFilters(f => ({ ...f, genres: [] }))} className="text-xs text-white underline">Clear all</button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto">
                    {MUSIC_GENRES.map(genre => {
                      const active = filters.genres.includes(genre);
                      return (
                        <button
                          key={genre}
                          onClick={() => setFilters(f => ({
                            ...f,
                            genres: active ? f.genres.filter(g => g !== genre) : [...f.genres, genre]
                          }))}
                          className={`px-3 py-2 rounded-full text-sm font-medium border transition-all ${
                            active ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                          }`}
                        >
                          {genre}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 2 — Location & Budget */}
            {welcomeStep === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
                <div className="text-center mb-8">
                  <div className="text-5xl mb-4">📍</div>
                  <h1 className="text-2xl font-bold mb-2">Where & What's Your Budget?</h1>
                  <p className="text-zinc-400 text-sm">All fields are optional — leave blank to see all.</p>
                </div>
                <div className="space-y-6">
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 block">📅 Event Date <span className="text-red-400">*</span></label>
                    <input
                      type="date"
                      value={eventDate}
                      onChange={e => setEventDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className={`w-full bg-zinc-900 rounded-xl px-4 py-3 text-white text-base focus:outline-none h-12 border-2 transition-colors ${eventDate ? 'border-green-500' : 'border-red-500/60 focus:border-red-400'}`}
                    />
                    {eventDate ? (
                      <p className="text-xs text-green-400 mt-1">✓ Only showing performers available on this date</p>
                    ) : (
                      <p className="text-xs text-red-400 mt-1">Required — we need your event date to check talent availability</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 block">📍 Event City</label>
                    <Input
                      value={filters.city}
                      onChange={e => setFilters(f => ({ ...f, city: e.target.value }))}
                      placeholder="e.g. London, Manchester"
                      className="bg-zinc-900 border-zinc-700 text-white h-12 text-base"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 block">💷 Budget (£)</label>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[{ value: 'hourly', label: 'Per hour' }, { value: 'total', label: 'Total spend' }].map(b => (
                        <button
                          key={b.value}
                          onClick={() => setFilters(f => ({ ...f, budgetBasis: b.value }))}
                          className={`py-2.5 rounded-xl text-sm font-medium border transition-all ${
                            filters.budgetBasis === b.value ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-zinc-500 mb-2">Are you budgeting per hour, or what you'll spend overall?</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-zinc-500 mb-1">Min</p>
                        <Input type="number" value={filters.minPrice} onChange={e => setFilters(f => ({ ...f, minPrice: e.target.value }))} placeholder="£0" className="bg-zinc-900 border-zinc-700 text-white h-12" />
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500 mb-1">Max</p>
                        <Input type="number" value={filters.maxPrice} onChange={e => setFilters(f => ({ ...f, maxPrice: e.target.value }))} placeholder="Any" className="bg-zinc-900 border-zinc-700 text-white h-12" />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 block">⭐ Minimum Rating</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[{ value: '', label: 'Any' }, { value: '3', label: '3+' }, { value: '4', label: '4+' }, { value: '4.5', label: '4.5+' }].map(r => (
                        <button
                          key={r.value}
                          onClick={() => setFilters(f => ({ ...f, minRating: r.value }))}
                          className={`py-2.5 rounded-xl text-sm font-medium border transition-all ${
                            filters.minRating === r.value ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 3 — Equipment & Verification */}
            {welcomeStep === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
                <div className="text-center mb-8">
                  <div className="text-5xl mb-4">🔧</div>
                  <h1 className="text-2xl font-bold mb-2">Equipment & Trust</h1>
                  <p className="text-zinc-400 text-sm">Filter by what the performer brings and verification status.</p>
                </div>
                <div className="space-y-6">
                  <div>
                    <label className="text-sm font-semibold text-white mb-3 block">Performer must provide</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: 'sound_system', label: '🔊 Sound System' },
                        { value: 'lighting', label: '💡 Lighting' },
                        { value: 'microphones', label: '🎤 Microphones' },
                        { value: 'back_lights', label: '🔦 Back Lights' },
                        { value: 'fog_machine', label: '🌫️ Fog Machine' },
                        { value: 'stage', label: '🎪 Stage' },
                      ].map(eq => {
                        const active = filters.equipment.includes(eq.value);
                        return (
                          <button
                            key={eq.value}
                            onClick={() => setFilters(prev => ({
                              ...prev,
                              equipment: active ? prev.equipment.filter(e => e !== eq.value) : [...prev.equipment, eq.value]
                            }))}
                            className={`px-3 py-3 rounded-xl text-sm font-medium border transition-all ${
                              active ? 'bg-white text-black border-white' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                            }`}
                          >
                            {eq.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    onClick={() => setFilters(f => ({ ...f, verifiedOnly: !f.verifiedOnly }))}
                    className={`flex items-center justify-between p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                      filters.verifiedOnly ? 'border-green-500 bg-green-500/10' : 'border-zinc-700 bg-zinc-900 hover:border-zinc-500'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-white">✅ Verified Performers Only</p>
                      <p className="text-sm text-zinc-400 mt-1">Only show ID-verified talent for extra peace of mind</p>
                    </div>
                    <div className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ml-4 ${
                      filters.verifiedOnly ? 'bg-green-500' : 'bg-zinc-700'
                    }`}>
                      <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                        filters.verifiedOnly ? 'translate-x-6' : 'translate-x-0.5'
                      }`} />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>

          {/* Last-minute cover — ticked on the final step, right before the deck starts */}
          {welcomeStep === WELCOME_STEPS && (
            <button
              onClick={() => setFilters(f => ({ ...f, lastMinuteOnly: !f.lastMinuteOnly }))}
              className={`w-full flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all mt-8 ${
                filters.lastMinuteOnly ? 'border-orange-500 bg-orange-500/10' : 'border-zinc-700 bg-zinc-900 hover:border-zinc-500'
              }`}
            >
              <span className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                filters.lastMinuteOnly ? 'bg-orange-500 border-orange-500' : 'border-zinc-600'
              }`}>
                {filters.lastMinuteOnly && <span className="text-black text-sm font-bold leading-none">✓</span>}
              </span>
              <span>
                <span className="block font-bold text-white">Do you need last-minute cover?</span>
                <span className="block text-sm text-zinc-400 mt-1">Only shows performers available at short notice</span>
              </span>
            </button>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-10">
            {welcomeStep > 1 && (
              <button
                onClick={() => setWelcomeStep(s => s - 1)}
                className="flex-1 py-3.5 rounded-2xl border border-zinc-700 text-zinc-300 font-semibold hover:border-white hover:text-white transition-colors"
              >
                ← Back
              </button>
            )}
            {welcomeStep < WELCOME_STEPS ? (
              <button
                onClick={() => {
                  if (welcomeStep === 2 && !eventDate) return;
                  setWelcomeStep(s => s + 1);
                }}
                disabled={welcomeStep === 2 && !eventDate}
                className="flex-1 py-3.5 rounded-2xl bg-white text-black font-bold text-base hover:bg-zinc-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={handleWelcomeStart}
                className="flex-1 py-3.5 rounded-2xl bg-white text-black font-bold text-base hover:bg-zinc-100 transition-colors"
              >
                Find Talent 🎉
              </button>
            )}
          </div>
          <p className="text-center text-zinc-600 text-xs mt-3">All filters are optional — skip to see everyone</p>
        </div>
      </div>
    </div>
  );

  return (
    <PullToRefresh onRefresh={loadData} className="h-[100dvh] md:h-[calc(100dvh-3.5rem)] bg-black text-white">
      <div className="min-h-[100dvh] pb-28 text-white">
      <div className="flex items-center justify-between px-6 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] border-b border-zinc-800 bg-black sticky top-0 md:top-14 z-10">
        <div className="flex items-center gap-2">
          <LogoutButton />
          {!isTabRootView && (
            <button
              onClick={() => navigate(-1)}
              aria-label="Back to dashboard"
              className="p-3 min-h-[44px] min-w-[44px] -ml-2 rounded-full bg-white text-black active:scale-90 transition-transform"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
          )}
          <Link to={isGuest ? '/' : createPageUrl('Dashboard')}>
            <Logo className="h-12 w-auto" variant="light" />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <Link to={createPageUrl('MaybeList')}>
            <Button size="sm" className="bg-green-500 hover:bg-green-400 text-black font-bold relative">
              <Heart className="w-4 h-4 sm:mr-1 fill-black" /><span className="hidden sm:inline">Maybe List</span>
              {maybeCount > 0 && (
                <span className="ml-1 bg-black text-green-400 text-xs font-bold px-1.5 py-0.5 rounded-full min-w-5">{maybeCount}</span>
              )}
            </Button>
          </Link>
          {!user && (
            <Button variant="outline" size="sm" onClick={() => setShowLoginPrompt(true)} className="border-zinc-700 bg-transparent">
              Sign In
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className={`relative bg-transparent ${activeFilterCount > 0 ? 'border-purple-500' : 'border-zinc-700'}`}>
            <Filter className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-purple-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">{activeFilterCount}</span>
            )}
          </Button>
          <SettingsGear />
        </div>
      </div>

      {/* Event Date Bar */}
      <div className={`flex items-center gap-3 px-6 py-3 border-b ${eventDate ? 'border-zinc-800 bg-zinc-950' : 'border-red-900/50 bg-red-950/30'}`}>
        <Calendar className={`w-4 h-4 shrink-0 ${eventDate ? 'text-zinc-400' : 'text-red-400'}`} />
        <span className={`text-xs shrink-0 ${eventDate ? 'text-zinc-400' : 'text-red-400 font-medium'}`}>Event date:</span>
        <input
          type="date"
          value={eventDate}
          onChange={e => { const d = e.target.value; setEventDate(d); loadTalents(swipedIds, d); }}
          className={`bg-transparent rounded-lg px-3 py-1 text-sm text-white focus:outline-none border ${eventDate ? 'border-zinc-700 focus:border-white' : 'border-red-500 focus:border-red-400'}`}
          min={new Date().toISOString().split('T')[0]}
        />
        {eventDate
          ? <span className="text-xs text-green-400">✓ Showing available talent only</span>
          : <span className="text-xs text-red-400 animate-pulse">↑ Set a date to discover talent</span>
        }
      </div>

      <div className="flex items-center justify-between px-6 py-2 border-b border-zinc-800 bg-black">
        <span className="text-xs text-zinc-400">Prefer browsing to swiping?</span>
        <Link to={createPageUrl('TalentList')} className="text-xs font-semibold text-purple-400 hover:text-purple-300">
          See every talent A–Z →
        </Link>
      </div>

      {filters.lastMinuteOnly && (
        <div className="flex items-center gap-2 mx-6 mt-2 rounded-xl border border-orange-500/40 bg-orange-500/10 px-4 py-2.5 text-xs text-orange-200">
          <Zap className="w-4 h-4 shrink-0 fill-orange-300" />
          <span className="font-medium">You need last-minute cover — only performers available at short notice are shown.</span>
        </div>
      )}

      {travelInfo && (
        <div className="flex items-center gap-2 mx-6 my-2 rounded-xl border border-purple-500/40 bg-purple-500/10 px-4 py-2.5 text-xs text-purple-200">
          <Car className="w-4 h-4 shrink-0" />
          <span>
            {travelInfo.fallback
              ? `No talent based in ${travelInfo.city} right now — showing ${travelInfo.count} performer${travelInfo.count === 1 ? '' : 's'} who travel there.`
              : `Also showing ${travelInfo.count} performer${travelInfo.count === 1 ? '' : 's'} who travel to ${travelInfo.city}.`}
          </span>
        </div>
      )}

      <AnimatePresence>
        {showFilters && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-b border-zinc-800 overflow-hidden">
            <div className="p-5 space-y-5">
              {/* Row 1: Categories (multi-select) + City */}
              <div className="grid sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">Categories — select as many as you like</label>
                  <div className="flex flex-wrap gap-2">
                    {TALENT_CATEGORIES.filter(c => c.value !== 'all').map(cat => {
                      const active = filters.categories.includes(cat.value);
                      return (
                        <button
                          key={cat.value}
                          onClick={() => setFilters(prev => ({
                            ...prev,
                            categories: active
                              ? prev.categories.filter(c => c !== cat.value)
                              : [...prev.categories, cat.value]
                          }))}
                          className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                            active
                              ? 'bg-purple-600 border-purple-500 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">City</label>

                  <Input value={filters.city} onChange={(e) => setFilters({...filters, city: e.target.value})} placeholder="Any location" className="bg-slate-900 border-slate-700" />
                  <label className="text-xs text-slate-400 mb-1 mt-3 block">Distance from event city</label>
                  <MobileSheetSelect
                    value={filters.maxDistance}
                    onChange={(v) => setFilters({...filters, maxDistance: v})}
                    options={[
                      { value: 'any', label: 'Any distance' },
                      { value: '10', label: 'Within 10 miles' },
                      { value: '25', label: 'Within 25 miles' },
                      { value: '50', label: 'Within 50 miles' },
                      { value: '100', label: 'Within 100 miles' },
                    ]}
                    placeholder="Any distance"
                    title="Travel Distance"
                    triggerClassName="bg-slate-900 border-slate-700"
                    contentClassName="bg-slate-900 border-slate-700"
                  />
                  <p className="text-xs text-slate-500 mt-1">Talent based in the event city always shows first</p>
                </div>
              </div>

              {/* Genres — bands, DJs and other music acts by style */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs text-slate-400 block">Music genre — select as many as you like</label>
                  {filters.genres.length > 0 && (
                    <button onClick={() => setFilters(f => ({ ...f, genres: [] }))} className="text-xs text-slate-300 underline">Clear</button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {MUSIC_GENRES.map(genre => {
                    const active = filters.genres.includes(genre);
                    return (
                      <button
                        key={genre}
                        onClick={() => setFilters(prev => ({
                          ...prev,
                          genres: active ? prev.genres.filter(g => g !== genre) : [...prev.genres, genre]
                        }))}
                        className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                          active
                            ? 'bg-purple-600 border-purple-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Budget basis + price range + Rating */}
              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Budget Basis</label>
                  <MobileSheetSelect
                    value={filters.budgetBasis}
                    onChange={(v) => setFilters({...filters, budgetBasis: v})}
                    options={[{ value: 'hourly', label: 'Per hour' }, { value: 'total', label: 'Total spend' }]}
                    placeholder="Per hour"
                    title="Budget Basis"
                    triggerClassName="bg-slate-900 border-slate-700"
                    contentClassName="bg-slate-900 border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Min Price ({filters.budgetBasis === 'total' ? '£ total' : '£/hr'})</label>
                  <Input type="number" value={filters.minPrice} onChange={(e) => setFilters({...filters, minPrice: e.target.value})} placeholder="0" className="bg-slate-900 border-slate-700" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Max Price ({filters.budgetBasis === 'total' ? '£ total' : '£/hr'})</label>
                  <Input type="number" value={filters.maxPrice} onChange={(e) => setFilters({...filters, maxPrice: e.target.value})} placeholder="Any" className="bg-slate-900 border-slate-700" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Min Rating ⭐</label>
                  <MobileSheetSelect
                    value={filters.minRating}
                    onChange={(v) => setFilters({...filters, minRating: v})}
                    options={[{ value: '0', label: 'Any' }, { value: '3', label: '3+ ⭐' }, { value: '4', label: '4+ ⭐' }, { value: '4.5', label: '4.5+ ⭐' }]}
                    placeholder="Any"
                    title="Minimum Rating"
                    triggerClassName="bg-slate-900 border-slate-700"
                    contentClassName="bg-slate-900 border-slate-700"
                  />
                </div>
              </div>

              {/* Verified toggle */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setFilters({...filters, verifiedOnly: !filters.verifiedOnly})}
                  className={`w-11 h-6 rounded-full transition-colors ${
                    filters.verifiedOnly ? 'bg-green-500' : 'bg-slate-700'
                  } relative`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    filters.verifiedOnly ? 'translate-x-5' : 'translate-x-0.5'
                  }`} />
                </button>
                <label className="text-sm text-slate-300">Verified performers only</label>
              </div>

              {/* Last-minute toggle */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setFilters({...filters, lastMinuteOnly: !filters.lastMinuteOnly})}
                  className={`w-11 h-6 rounded-full transition-colors ${
                    filters.lastMinuteOnly ? 'bg-orange-500' : 'bg-slate-700'
                  } relative`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    filters.lastMinuteOnly ? 'translate-x-5' : 'translate-x-0.5'
                  }`} />
                </button>
                <label className="text-sm text-slate-300">Do you need last-minute cover?</label>
              </div>

              {/* Equipment */}
              <div>
                <label className="text-xs text-slate-400 mb-2 block">Performer must provide equipment</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: 'sound_system', label: '🔊 Sound System' },
                    { value: 'lighting', label: '💡 Lighting' },
                    { value: 'microphones', label: '🎤 Microphones' },
                    { value: 'back_lights', label: '🔦 Back Lights' },
                    { value: 'fog_machine', label: '🌫️ Fog Machine' },
                    { value: 'stage', label: '🎪 Stage' },
                  ].map(eq => {
                    const active = filters.equipment.includes(eq.value);
                    return (
                      <button
                        key={eq.value}
                        onClick={() => setFilters(prev => ({
                          ...prev,
                          equipment: active
                            ? prev.equipment.filter(e => e !== eq.value)
                            : [...prev.equipment, eq.value]
                        }))}
                        className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${
                          active
                            ? 'bg-purple-600 border-purple-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        {eq.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3">
                <Button onClick={applyFilters} className="flex-1 bg-purple-600 hover:bg-purple-500">Apply Filters</Button>
                <Button
                  onClick={resetFiltersAndRefilter}
                  variant="outline"
                  className="border-slate-700 text-slate-400"
                >
                  Reset
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col items-center justify-center p-6">
        {!eventDate ? (
          <div className="text-center max-w-xs">
            <div className="w-24 h-24 rounded-full bg-red-900/30 border-2 border-red-700/50 flex items-center justify-center mx-auto mb-5">
              <Calendar className="w-10 h-10 text-red-400" />
            </div>
            <h2 className="text-xl font-bold mb-2">Set Your Event Date First</h2>
            <p className="text-zinc-400 text-sm mb-6">We need your event date to only show you talent that's actually available on that day — no nasty double-bookings.</p>
            <p className="text-xs text-zinc-500">👆 Pick a date in the bar above to start discovering talent</p>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            <p className="text-slate-400">Finding talent...</p>
          </div>
        ) : !currentTalent ? (
          <div className="text-center max-w-sm">
            <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4">
              <Star className="w-10 h-10 text-slate-600" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Sorry — that's all we have for now</h2>
            <p className="text-slate-400 mb-6">
              More talent is being added all the time. Try looking for something different and we'll refilter this deck right here — no need to start again.
            </p>
            <Button onClick={lookForSomethingDifferent} className="w-full bg-purple-600 hover:bg-purple-500">
              <Filter className="w-4 h-4 mr-2" />
              Look for something different
            </Button>
            <div className="flex gap-3 justify-center mt-3">
              <Button onClick={resetFiltersAndRefilter} variant="outline" className="border-slate-700 bg-transparent text-white hover:bg-zinc-800">
                Show me everyone
              </Button>
              <Link to={createPageUrl('MaybeList')}>
                <Button className="bg-green-500 hover:bg-green-400 text-black font-bold">Maybe List</Button>
              </Link>
            </div>
            <div className="flex flex-col items-center gap-2 mt-4">
              {talents.length > 0 && (
                <Button
                  onClick={() => setCurrentIndex(Math.max(0, talents.length - 3))}
                  variant="outline"
                  className="border-zinc-700 bg-transparent text-white hover:bg-zinc-800"
                >
                  <Undo2 className="w-4 h-4 mr-2" />
                  Go back and review last 3
                </Button>
              )}
              {passedCount > 0 && (
                <Button
                  onClick={handleRestorePassed}
                  variant="outline"
                  className="border-zinc-700 bg-transparent text-white hover:bg-zinc-800"
                >
                  <Undo2 className="w-4 h-4 mr-2" />
                  Bring back rejected talent ({passedCount})
                </Button>
              )}
              {isGuest && talents.length > 0 && (
                <Button
                  onClick={() => setCurrentIndex(0)}
                  variant="outline"
                  className="border-zinc-700 bg-transparent text-white hover:bg-zinc-800"
                >
                  Start Over
                </Button>
              )}
            </div>
          </div>
        ) : (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentTalent.id}
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ 
                  scale: 1, opacity: 1,
                  x: swiping === 'left' ? -400 : swiping === 'right' ? 400 : 0,
                  rotate: swiping === 'left' ? -15 : swiping === 'right' ? 15 : 0
                }}
                exit={{ scale: 0.95, opacity: 0 }}
                drag={swiping ? false : 'x'}
                dragConstraints={{ left: -20, right: 20 }}
                dragElastic={0.8}
                onDragEnd={handleDragEnd}
                transition={{ duration: 0.3 }}
                className="w-full max-w-sm cursor-grab active:cursor-grabbing select-none"
                style={{ touchAction: 'pan-y' }}
              >
                <div className="bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl">
                  <div className="relative aspect-[3/4]">
                    {currentTalent.profile_video && currentTalent.profile_video.match(/\.(mp4|mov|webm)/i) ? (
                      <DeckVideo src={currentTalent.profile_video} poster={currentTalent.profile_photo} />
                    ) : currentTalent.profile_video && isImageUrl(currentTalent.profile_video) ? (
                      <img src={currentTalent.profile_video} alt={currentTalent.stage_name} className="w-full h-full object-cover" />
                    ) : currentTalent.profile_photo ? (
                      <img src={currentTalent.profile_photo} alt={currentTalent.stage_name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-purple-900 to-orange-900 flex items-center justify-center">
                        <span className="text-6xl">🎭</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    {currentTalent.is_verified && (
                      <div className="absolute top-4 right-4">
                        <Badge className="bg-green-500 text-white"><CheckCircle2 className="w-3 h-3 mr-1" />Verified</Badge>
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 p-5">
                      <h2 className="text-2xl font-bold mb-1">{currentTalent.stage_name}</h2>
                      <p className="text-purple-300 text-sm font-medium capitalize mb-3">
                        {categoryLabel(currentTalent.talent_categories?.[0] || currentTalent.talent_category)}
                        {currentTalent.talent_categories?.length > 1 && <span className="text-zinc-400"> +{currentTalent.talent_categories.length - 1} more</span>}
                      </p>
                      {currentTalent.genres?.length > 0 && (
                        <p className="text-zinc-200 text-sm mb-3">
                          🎵 {currentTalent.genres.slice(0, 4).join(' · ')}
                          {currentTalent.genres.length > 4 && <span className="text-zinc-400"> +{currentTalent.genres.length - 4}</span>}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 mb-3">
                        <Badge variant="secondary" className="bg-white/20 text-white"><MapPin className="w-3 h-3 mr-1" />{currentTalent.location_city}</Badge>
                        {travelIds.has(currentTalent.id) && travelInfo && (
                          <Badge variant="secondary" className="bg-purple-500/30 text-purple-200"><Car className="w-3 h-3 mr-1" />Travels to {travelInfo.city}</Badge>
                        )}
                        <Badge variant="secondary" className="bg-white/20 text-white"><Banknote className="w-3 h-3 mr-1" />{rateSummary(currentTalent) || 'POA'}</Badge>
                        {currentTalent.average_rating && (
                          <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-300"><Star className="w-3 h-3 mr-1 fill-yellow-300" />{currentTalent.average_rating.toFixed(1)}</Badge>
                        )}
                        {currentTalent.last_minute_available && (
                          <Badge variant="secondary" className="bg-orange-500/30 text-orange-200"><Zap className="w-3 h-3 mr-1 fill-orange-300" />Last-minute</Badge>
                        )}
                        {currentTalent.location_radius >= 25000 && (
                          <Badge variant="secondary" className="bg-blue-500/30 text-blue-200"><Car className="w-3 h-3 mr-1" />Travels anywhere</Badge>
                        )}
                      </div>
                      {currentTalent.bio && (<p className="text-sm text-slate-300 line-clamp-2">{currentTalent.bio}</p>)}
                      <Link
                        to={`/TalentProfile?id=${currentTalent.id}${eventDate ? '&event_date=' + eventDate : ''}`}
                        state={{ fromDeck: true }}
                        onClick={e => { e.stopPropagation(); persistDeck(currentTalent.id); }}
                        className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-black bg-white hover:bg-zinc-200 rounded-full px-5 py-2.5 shadow-lg transition-colors"
                      >
                        <User className="w-4 h-4" /> View full profile
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center gap-5 mt-8">
              <div className="flex flex-col items-center gap-1.5">
                <motion.button whileTap={{ scale: 0.9 }} onClick={rewindThree} disabled={currentIndex === 0} className="w-12 h-12 rounded-full bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center hover:border-purple-500 hover:bg-purple-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Undo2 className="w-5 h-5 text-purple-400" />
                </motion.button>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Back 3</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <motion.button whileTap={{ scale: 0.9 }} onClick={rewindOne} disabled={currentIndex === 0} className="w-12 h-12 rounded-full bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center hover:border-purple-500 hover:bg-purple-500/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Undo2 className="w-5 h-5 text-purple-300" />
                </motion.button>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Back 1</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <motion.button whileTap={{ scale: 0.9 }} onClick={() => handleSwipe('left')} className="w-14 h-14 rounded-full bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center hover:border-red-500 hover:bg-red-500/20 transition-colors">
                  <X className="w-7 h-7 text-red-400" />
                </motion.button>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Nope</span>
              </div>
              <Link
                to={createPageUrl('BookTalent') + `?talent_id=${currentTalent.id}${eventDate ? '&event_date=' + eventDate : ''}`}
                onClick={e => { if (!user) { e.preventDefault(); setShowLoginPrompt(true); } }}
                className="flex flex-col items-center gap-1.5"
              >
                <motion.button whileTap={{ scale: 0.9 }} className="w-12 h-12 rounded-full bg-zinc-900 border-2 border-zinc-700 flex items-center justify-center hover:border-white transition-colors">
                  <ChevronRight className="w-6 h-6 text-white" />
                </motion.button>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Hire</span>
              </Link>
              <div className="flex flex-col items-center gap-1.5">
                <motion.button whileTap={{ scale: 0.9 }} onClick={() => handleSwipe('right')} className="w-20 h-20 rounded-full bg-green-500 border-4 border-green-400 shadow-[0_0_30px_rgba(34,197,94,0.5)] flex items-center justify-center hover:bg-green-400 transition-colors">
                  <Heart className="w-10 h-10 text-black fill-black" />
                </motion.button>
                <span className="text-[11px] font-bold uppercase tracking-wide text-green-400">Maybe</span>
              </div>
            </div>
            {/* Undo button */}
            {lastPass?.historyId && (
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={handleUndo}
                className="mt-4 flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300 hover:border-white hover:text-white text-sm transition-colors"
              >
                ↩ Undo last swipe
              </motion.button>
            )}
            {!lastPass?.historyId && <div className="h-10 mt-4" />}
            <p className="text-zinc-500 text-sm mt-2">{currentIndex + 1} of {talents.length} talents</p>
          </>
        )}
      </div>
      </div>
      <GuestLoginPrompt open={showLoginPrompt} onOpenChange={setShowLoginPrompt} />
    </PullToRefresh>
  );
}