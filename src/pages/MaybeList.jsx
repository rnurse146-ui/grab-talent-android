import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { categoryLabel } from '@/lib/categoryLabel';
import { money } from '@/lib/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Heart, Star, MapPin, Banknote, Trash2, Calendar, Loader2, Scale, Share2 } from 'lucide-react';
import CompareView from '@/components/maybe/CompareView';
import PageHeader from '@/components/PageHeader';
import GuestLoginPrompt from '@/components/GuestLoginPrompt';
import { toast } from '@/components/ui/use-toast';
import { getGuestMaybes, removeGuestMaybe, mergeGuestMaybes } from '@/lib/guestMaybeList';
import { shareProfileLink, profileLink } from '@/lib/shareProfileLink';

// Where the list was scrolled — coming back from a profile lands right there
// instead of at the top of a long list
const SCROLL_KEY = 'gt_maybe_scroll';

export default function MaybeList() {
  const [isGuest, setIsGuest] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [maybeList, setMaybeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [compareMode, setCompareMode] = useState(false);

  const selectedItems = maybeList.filter(item => selectedIds.includes(item.id));

  const toggleSelect = (item) => {
    setSelectedIds(prev => {
      if (prev.includes(item.id)) return prev.filter(id => id !== item.id);
      if (prev.length >= 3) {
        toast({ title: 'Compare up to 3', description: 'Deselect one talent before adding another.' });
        return prev;
      }
      return [...prev, item.id];
    });
  };

  useEffect(() => { loadData(); }, []);

  // Remember the scroll position while browsing the list…
  useEffect(() => {
    const remember = () => sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  // …and put the list back exactly there on the way back
  useEffect(() => {
    if (loading) return;
    const saved = Number(sessionStorage.getItem(SCROLL_KEY) || 0);
    if (saved <= 0) return;
    const frame = requestAnimationFrame(() => window.scrollTo(0, saved));
    return () => cancelAnimationFrame(frame);
  }, [loading]);

  const loadData = async () => {
    let currentUser = null;
    try {
      if (await base44.auth.isAuthenticated()) currentUser = await base44.auth.me();
    } catch {
      currentUser = null;
    }
    if (currentUser) {
      setCurrentUser(currentUser);
      await mergeGuestMaybes(currentUser.id);
      const page = await base44.entities.MaybeList.filter({ seeker_id: currentUser.id }, { sort: '-created_date' });
      setMaybeList(page.items);
    } else {
      setIsGuest(true);
      setMaybeList(getGuestMaybes());
    }
    setLoading(false);
  };

  const shareProfile = async (item) => {
    const result = await shareProfileLink({ id: item.talent_profile_id, stage_name: item.talent_stage_name });
    if (result === 'copied') {
      toast({ title: 'Link copied', description: `Paste it anywhere to share ${item.talent_stage_name}'s profile.` });
    } else if (result === 'failed') {
      toast({ title: 'Could not copy the link', description: profileLink(item.talent_profile_id), variant: 'destructive' });
    }
  };

  const removeFromList = async (id) => {
    const snapshot = maybeList;
    setMaybeList(prev => prev.filter(item => item.id !== id));
    try {
      if (isGuest) {
        removeGuestMaybe(id);
      } else {
        await base44.entities.MaybeList.delete(id);
        // Recycle: clear the swipe record so the talent reappears in the Discover deck
        await base44.entities.SwipeHistory.deleteMany({
          seeker_id: currentUser.id,
          talent_profile_id: maybeList.find(item => item.id === id)?.talent_profile_id
        });
      }
    } catch (e) {
      setMaybeList(snapshot);
      toast({ title: 'Could not remove', description: e.message || 'Please try again.', variant: 'destructive' });
    }
    setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <PageHeader backTo={isGuest ? createPageUrl('Discover') : createPageUrl('Dashboard')} />

      <div className="max-w-4xl mx-auto px-6 pt-8 pb-24 md:pb-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-700 flex items-center justify-center">
            <Heart className="w-6 h-6 text-pink-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Maybe List</h1>
            <p className="text-slate-400 text-sm">{maybeList.length} saved talents</p>
          </div>
          {!loading && maybeList.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompareMode(true)}
              disabled={selectedIds.length < 2}
              className="ml-auto shrink-0 border-zinc-700 bg-transparent hover:bg-zinc-800 disabled:opacity-50"
              title={selectedIds.length < 2 ? 'Select 2–3 talents to compare' : undefined}
            >
              <Scale className="w-4 h-4 mr-1" />Compare{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </Button>
          )}
        </div>
        {selectedIds.length > 0 && !compareMode && (
          <p className="text-xs text-zinc-500 -mt-6 mb-6">Tap the scales on {selectedIds.length < 2 ? 'one more talent' : 'more talents to compare up to 3'}, then hit Compare.</p>
        )}

        {isGuest && maybeList.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-zinc-900 border border-zinc-700 rounded-2xl p-4 mb-6">
            <p className="text-zinc-300 text-sm flex-1">Create a free account to book these talents. Your list is saved on this device and moves into your account when you sign up.</p>
            <Button onClick={() => setShowLoginPrompt(true)} size="sm" className="bg-white text-black hover:bg-zinc-100 shrink-0">
              Sign Up Free
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-purple-500" /></div>
        ) : maybeList.length === 0 ? (
          <div className="text-center py-16 max-w-sm mx-auto">
            <div className="w-20 h-20 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center mx-auto mb-5">
              <Heart className="w-10 h-10 text-pink-400" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No saved talents yet</h2>
            <p className="text-zinc-400 mb-2">Swipe right on performers in Discover and they'll be saved here — ready to compare, message and book.</p>
            <p className="text-zinc-500 text-xs mb-6">💡 Tip: use Filters in Discover to narrow talent by price, location and rating first.</p>
            <Link to={createPageUrl('Discover')}><Button className="bg-white text-black hover:bg-zinc-100">Discover Talent</Button></Link>
          </div>
        ) : compareMode && selectedItems.length >= 2 ? (
          <CompareView
            items={selectedItems}
            onExit={() => setCompareMode(false)}
            isGuest={isGuest}
            onLoginPrompt={() => setShowLoginPrompt(true)}
            onDeselect={(id) => setSelectedIds(prev => prev.filter(selectedId => selectedId !== id))}
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {maybeList.map((item, index) => (
              <motion.div key={item.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }} className={`bg-zinc-900 rounded-2xl border overflow-hidden group ${selectedIds.includes(item.id) ? 'border-purple-500' : 'border-zinc-800'}`}>
                <div className="relative aspect-square">
                  {item.talent_photo ? (
                    <img src={item.talent_photo} alt={item.talent_stage_name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-purple-900 to-orange-900 flex items-center justify-center"><span className="text-4xl">🎭</span></div>
                  )}
                  <button onClick={() => removeFromList(item.id)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center hover:bg-red-600" aria-label="Remove from Maybe List">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleSelect(item)}
                    className={`absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center ${selectedIds.includes(item.id) ? 'bg-purple-600' : 'bg-black/60 hover:bg-purple-600'}`}
                    aria-label="Select to compare"
                  >
                    <Scale className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold mb-1 truncate">{item.talent_stage_name}</h3>
                  <p className="text-zinc-400 text-sm capitalize mb-3">{categoryLabel(item.talent_category)}</p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {item.talent_city && (<Badge variant="secondary" className="bg-zinc-800 text-zinc-300 text-xs"><MapPin className="w-3 h-3 mr-1" />{item.talent_city}</Badge>)}
                    {item.talent_hourly_rate && (<Badge variant="secondary" className="bg-zinc-800 text-zinc-300 text-xs"><Banknote className="w-3 h-3 mr-1" />from {money(item.talent_hourly_rate, item.talent_currency)}</Badge>)}
                    {item.talent_rating && (<Badge variant="secondary" className="bg-zinc-800 text-zinc-300 text-xs"><Star className="w-3 h-3 mr-1" />{item.talent_rating.toFixed(1)}</Badge>)}
                  </div>
                  <div className="flex gap-2">
                    <Link to={createPageUrl('TalentProfile') + `?id=${item.talent_profile_id}`} state={{ backTo: '/MaybeList' }} className="flex-1"><Button variant="outline" size="sm" className="w-full border-zinc-700 bg-transparent hover:bg-zinc-800">View Profile</Button></Link>
                    {isGuest ? (
                      <Button size="sm" onClick={() => setShowLoginPrompt(true)} className="bg-white text-black hover:bg-zinc-100" aria-label="Book talent"><Calendar className="w-4 h-4" /></Button>
                    ) : (
                      <Link to={createPageUrl('BookTalent') + `?talent_id=${item.talent_profile_id}`}><Button size="sm" className="bg-white text-black hover:bg-zinc-100"><Calendar className="w-4 h-4" /></Button></Link>
                    )}
                    <Button size="sm" variant="outline" onClick={() => shareProfile(item)} className="border-zinc-700 bg-transparent hover:bg-zinc-800" aria-label="Share profile link" title="Share profile link"><Share2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <GuestLoginPrompt open={showLoginPrompt} onOpenChange={setShowLoginPrompt} />
    </div>
  );
}