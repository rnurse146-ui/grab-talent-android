import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TALENT_CATEGORIES } from '@/lib/talentCategories';
import { CURRENCIES } from '@/lib/currency';
import { Loader2, Zap } from 'lucide-react';

const EMPTY = {
  event_name: '',
  event_type: 'other',
  event_date: '',
  start_time: '',
  end_time: '',
  venue_name: '',
  venue_city: '',
  talent_category: '',
  pay: '',
  currency: 'GBP',
  notes: ''
};

const EVENT_TYPES = ['wedding', 'corporate', 'birthday', 'club', 'pub', 'festival', 'private_party', 'charity', 'other'];

export default function PostCoverDialog({ open, onOpenChange, onPosted }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.event_name.trim()) return setError('Give the event a name.');
    if (!form.event_date) return setError('Choose the date of the event.');
    setSaving(true);
    try {
      await base44.functions.invoke('coverRequests', { action: 'create', ...form });
      setForm(EMPTY);
      onPosted();
      onOpenChange(false);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not post this gig.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-700 text-white max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-orange-400" />
            Post work that needs cover
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            Anyone available to cover sees this straight away. Gigs starting within 48 hours are flagged as last-minute.
          </p>

          <div>
            <Label className="text-zinc-300">Event name</Label>
            <Input
              value={form.event_name}
              onChange={(e) => set('event_name', e.target.value)}
              placeholder="Saturday night at The Crown"
              className="bg-zinc-800 border-zinc-700 text-white mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-zinc-300">Date</Label>
              <Input
                type="date"
                value={form.event_date}
                onChange={(e) => set('event_date', e.target.value)}
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-zinc-300">Event type</Label>
              <Select value={form.event_type} onValueChange={(v) => set('event_type', v)}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white mt-1 capitalize">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-700 text-white">
                  {EVENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-zinc-300">Start time</Label>
              <Input
                type="time"
                value={form.start_time}
                onChange={(e) => set('start_time', e.target.value)}
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-zinc-300">End time</Label>
              <Input
                type="time"
                value={form.end_time}
                onChange={(e) => set('end_time', e.target.value)}
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-zinc-300">Venue</Label>
              <Input
                value={form.venue_name}
                onChange={(e) => set('venue_name', e.target.value)}
                placeholder="The Crown"
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-zinc-300">City</Label>
              <Input
                value={form.venue_city}
                onChange={(e) => set('venue_city', e.target.value)}
                placeholder="London"
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-zinc-300">Performer needed</Label>
            <Select value={form.talent_category} onValueChange={(v) => set('talent_category', v)}>
              <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white mt-1">
                <SelectValue placeholder="Any performer" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-700 text-white">
                {TALENT_CATEGORIES.filter(c => c.value !== 'all').map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-zinc-300">Pay for the gig</Label>
              <Input
                type="number"
                min="0"
                value={form.pay}
                onChange={(e) => set('pay', e.target.value)}
                placeholder="250"
                className="bg-zinc-800 border-zinc-700 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-zinc-300">Currency</Label>
              <Select value={form.currency} onValueChange={(v) => set('currency', v)}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-700 text-white">
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-zinc-300">Notes for whoever covers</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Set up from 7pm, bring your own mic, 2 x 45 minute sets"
              className="bg-zinc-800 border-zinc-700 text-white mt-1"
            />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3 pt-1">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 border-zinc-700 text-zinc-400"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 bg-orange-600 hover:bg-orange-500 text-white font-semibold"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Post gig'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}