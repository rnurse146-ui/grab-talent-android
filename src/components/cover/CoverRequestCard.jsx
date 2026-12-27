import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { categoryLabel } from '@/lib/categoryLabel';
import { money } from '@/lib/currency';
import { isLastMinute, timeAwayLabel } from '@/lib/coverWindow';
import { Zap, Calendar, Clock, MapPin, Loader2, CheckCircle2, XCircle } from 'lucide-react';

export default function CoverRequestCard({ request, user, myProfile, acting, onClaim, onCancel }) {
  const urgent = isLastMinute(request.event_date, request.start_time);
  const isPoster = request.posted_by_id === user?.id;
  const isOriginalTalent = !!request.original_talent_user_id && request.original_talent_user_id === user?.id;
  const canClaim = request.status === 'open' && !isPoster && !isOriginalTalent;
  const dateLabel = request.event_date
    ? format(new Date(`${String(request.event_date).slice(0, 10)}T00:00:00`), 'EEE d MMM')
    : 'Date TBC';

  return (
    <div className="p-5 bg-zinc-900 rounded-2xl border border-zinc-800">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-lg leading-tight">{request.event_name || 'Event'}</h3>
          <p className="text-sm text-orange-400 capitalize">
            {categoryLabel(request.talent_category) || 'Any performer'}
          </p>
        </div>
        <div className="text-right shrink-0">
          {request.pay ? (
            <p className="font-bold text-lg text-white">{money(request.pay, request.currency)}</p>
          ) : (
            <p className="text-sm text-zinc-400">Rate negotiable</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {urgent && request.status === 'open' && (
          <Badge className="bg-orange-500/20 text-orange-300 border border-orange-500/40">
            <Zap className="w-3 h-3 mr-1" />
            Within 48 hours
          </Badge>
        )}
        {request.status === 'filled' && (
          <Badge className="bg-green-500/20 text-green-300 border border-green-500/40">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Covered by {request.cover_stage_name || 'a performer'}
          </Badge>
        )}
        {request.status === 'cancelled' && (
          <Badge className="bg-zinc-700 text-zinc-300">
            <XCircle className="w-3 h-3 mr-1" />
            Withdrawn
          </Badge>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-sm mb-4">
        <div className="flex items-center gap-2 text-zinc-300">
          <Calendar className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>{dateLabel}</span>
        </div>
        <div className="flex items-center gap-2 text-zinc-300">
          <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>
            {request.start_time && request.end_time
              ? `${request.start_time} – ${request.end_time}`
              : timeAwayLabel(request.event_date, request.start_time) || 'Time TBC'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-zinc-300 sm:col-span-2">
          <MapPin className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>
            {[request.venue_name, request.venue_city].filter(Boolean).join(', ') || 'Venue TBC'}
          </span>
        </div>
      </div>

      {request.notes && (
        <p className="text-sm text-zinc-400 mb-4 leading-relaxed">{request.notes}</p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-4 border-t border-zinc-800">
        <p className="text-sm text-zinc-500 flex-1">
          {request.status === 'open'
            ? `${timeAwayLabel(request.event_date, request.start_time)} · posted by ${request.posted_by_name || 'an organiser'}`
            : `Posted by ${request.posted_by_name || 'an organiser'}`}
        </p>

        {request.status === 'filled' && request.booking_created_id && (isPoster || request.cover_user_id === user?.id) && (
          <Link to={`/BookingDetails?id=${request.booking_created_id}`}>
            <Button variant="outline" className="border-zinc-700 text-zinc-300 w-full sm:w-auto">
              View booking
            </Button>
          </Link>
        )}

        {canClaim && myProfile && (
          <Button
            onClick={() => onClaim(request)}
            disabled={acting}
            className="bg-orange-600 hover:bg-orange-500 text-white font-semibold h-11 w-full sm:w-auto"
          >
            {acting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Zap className="w-4 h-4 mr-2" />I can cover this</>}
          </Button>
        )}

        {canClaim && !myProfile && (
          <Link to="/TalentSetup" className="w-full sm:w-auto">
            <Button variant="outline" className="border-orange-600/50 text-orange-300 hover:bg-orange-500/10 w-full">
              Create a profile to cover
            </Button>
          </Link>
        )}

        {request.status === 'open' && isPoster && (
          <Button
            onClick={() => onCancel(request)}
            disabled={acting}
            variant="outline"
            className="border-zinc-700 text-zinc-400 h-11 w-full sm:w-auto"
          >
            {acting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Withdraw'}
          </Button>
        )}
      </div>
    </div>
  );
}