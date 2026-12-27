import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Zap, Loader2, Plus, Compass } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import PullToRefresh from '@/components/PullToRefresh';
import CoverRequestCard from '@/components/cover/CoverRequestCard';
import PostCoverDialog from '@/components/cover/PostCoverDialog';
import { hasEventPassed } from '@/lib/eventDate';

export default function Cover() {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [requests, setRequests] = useState([]);
  const [myProfile, setMyProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('open');
  const [posting, setPosting] = useState(false);
  const [actingId, setActingId] = useState(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const currentUser = await base44.auth.me();
    setUser(currentUser);
    const [page, profiles] = await Promise.all([
      base44.entities.CoverRequest.filter({}, { sort: 'event_date', limit: 100 }),
      base44.entities.TalentProfile.filter({ user_id: currentUser.id })
    ]);
    setRequests(page.items || []);
    setMyProfile((profiles || [])[0] || null);
    setLoading(false);
  };

  const claim = async (request) => {
    setActingId(request.id);
    try {
      await base44.functions.invoke('coverRequests', { action: 'claim', id: request.id });
      toast({
        title: 'Gig covered',
        description: 'The organiser has been told. The booking is waiting in your Bookings.'
      });
      await load();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Could not take this gig',
        description: error?.response?.data?.error || error.message
      });
    } finally {
      setActingId(null);
    }
  };

  const withdraw = async (request) => {
    setActingId(request.id);
    try {
      await base44.functions.invoke('coverRequests', { action: 'cancel', id: request.id });
      await load();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Could not withdraw this gig',
        description: error?.response?.data?.error || error.message
      });
    } finally {
      setActingId(null);
    }
  };

  const openRequests = requests.filter(r => r.status === 'open' && !hasEventPassed(r.event_date));
  const myRequests = requests.filter(r => r.posted_by_id === user?.id || r.cover_user_id === user?.id);
  const shown = tab === 'open' ? openRequests : myRequests;

  return (
    <PullToRefresh onRefresh={load} className="h-[100dvh] md:h-[calc(100dvh-3.5rem)] bg-black text-white">
      <PageHeader />

      <div className="max-w-3xl mx-auto px-6 pt-8 pb-24 md:pb-8">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Zap className="w-6 h-6 text-orange-400" />
              Last-minute cover
            </h1>
            <p className="text-zinc-400 text-sm mt-2">
              Work that needs a performer at short notice. Anything starting within 48 hours is flagged, so a cancelled gig can still be filled in time.
            </p>
          </div>
        </div>

        <Button
          onClick={() => setPosting(true)}
          className="w-full sm:w-auto mt-4 mb-6 bg-orange-600 hover:bg-orange-500 text-white font-semibold h-11"
        >
          <Plus className="w-4 h-4 mr-2" />
          Post work that needs cover
        </Button>

        <Tabs value={tab} onValueChange={setTab} className="mb-6">
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="open">Open gigs ({openRequests.length})</TabsTrigger>
            <TabsTrigger value="mine">My activity</TabsTrigger>
          </TabsList>
        </Tabs>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        ) : shown.length === 0 ? (
          <div className="text-center py-20">
            <Zap className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">
              {tab === 'open' ? 'Nothing needs covering right now' : 'No gigs posted yet'}
            </h2>
            <p className="text-zinc-400 mb-6 max-w-sm mx-auto">
              {tab === 'open'
                ? 'When a performer cancels or an organiser needs someone fast, the gig lands here.'
                : 'Gigs you post, and gigs you take, appear here.'}
            </p>
            {tab === 'open' && (
              <Link to="/Discover">
                <Button className="bg-white text-black hover:bg-zinc-100">
                  <Compass className="w-4 h-4 mr-2" />
                  Browse talent
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {shown.map((request) => (
              <CoverRequestCard
                key={request.id}
                request={request}
                user={user}
                myProfile={myProfile}
                acting={actingId === request.id}
                onClaim={claim}
                onCancel={withdraw}
              />
            ))}
          </div>
        )}
      </div>

      <PostCoverDialog
        open={posting}
        onOpenChange={setPosting}
        onPosted={() => {
          toast({ title: 'Gig posted', description: 'Everyone open to last-minute cover can now see it.' });
          load();
        }}
      />
    </PullToRefresh>
  );
}