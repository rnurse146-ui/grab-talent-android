import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const EVENT_TYPES = ['wedding', 'corporate', 'birthday', 'club', 'pub', 'festival', 'private_party', 'charity', 'other'];
const COMMISSION = 0.11;

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function asArray(result) {
  if (Array.isArray(result)) return result;
  return result?.items || [];
}

// Last-minute cover board: posting work that needs a performer at short notice,
// taking a gig, and withdrawing a posting. Taking a gig creates the booking for
// the covering performer so both sides see it in their Bookings.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'create');

    if (action === 'create') {
      const bookingId = String(body?.booking_id || '');
      let payload = {};

      if (bookingId) {
        const booking = await base44.asServiceRole.entities.Booking
          .get(bookingId)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!booking) return Response.json({ error: 'Booking not found' }, { status: 404 });
        if (booking.seeker_id !== user.id && booking.talent_user_id !== user.id) {
          return Response.json({ error: 'This booking is not yours' }, { status: 403 });
        }
        if (!['accepted', 'confirmed'].includes(booking.status)) {
          return Response.json({ error: 'Only accepted or confirmed bookings can be offered for cover' }, { status: 400 });
        }
        if (booking.event_date && booking.event_date < todayIso()) {
          return Response.json({ error: 'This event has already passed' }, { status: 400 });
        }
        const already = asArray(await base44.asServiceRole.entities.CoverRequest.filter({ booking_id: bookingId, status: 'open' }));
        if (already.length > 0) {
          return Response.json({ error: 'This gig is already on the cover board' }, { status: 409 });
        }

        let currency = 'GBP';
        if (booking.talent_profile_id) {
          const talent = await base44.asServiceRole.entities.TalentProfile
            .get(booking.talent_profile_id)
            .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
          if (talent?.currency) currency = talent.currency;
        }

        payload = {
          booking_id: bookingId,
          seeker_id: booking.seeker_id || '',
          seeker_name: booking.seeker_name || '',
          original_talent_user_id: booking.talent_user_id || '',
          original_talent_stage_name: booking.talent_stage_name || '',
          talent_category: booking.talent_category || '',
          event_name: booking.event_name || 'Event',
          event_type: EVENT_TYPES.includes(booking.event_type) ? booking.event_type : 'other',
          event_date: String(booking.event_date || '').slice(0, 10),
          start_time: booking.start_time || '',
          end_time: booking.end_time || '',
          duration_hours: booking.duration_hours || null,
          venue_name: booking.venue_name || '',
          venue_address: booking.venue_address || '',
          venue_city: booking.venue_city || '',
          pay: booking.talent_payout || booking.base_price || null,
          currency,
          notes: booking.special_requirements || ''
        };
      } else {
        const eventName = String(body?.event_name || '').trim().slice(0, 120);
        const eventDate = String(body?.event_date || '').slice(0, 10);
        if (!eventName) return Response.json({ error: 'Give the event a name' }, { status: 400 });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
          return Response.json({ error: 'Choose the date of the event' }, { status: 400 });
        }
        if (eventDate < todayIso()) {
          return Response.json({ error: 'The event date has already passed' }, { status: 400 });
        }
        const payValue = body?.pay === '' || body?.pay == null ? null : Number(body.pay);
        if (payValue != null && (!Number.isFinite(payValue) || payValue < 0)) {
          return Response.json({ error: 'Enter a valid pay amount' }, { status: 400 });
        }
        payload = {
          seeker_id: '',
          seeker_name: user.full_name || '',
          original_talent_user_id: '',
          original_talent_stage_name: '',
          talent_category: String(body?.talent_category || ''),
          event_name: eventName,
          event_type: EVENT_TYPES.includes(body?.event_type) ? body.event_type : 'other',
          event_date: eventDate,
          start_time: String(body?.start_time || ''),
          end_time: String(body?.end_time || ''),
          duration_hours: null,
          venue_name: String(body?.venue_name || '').trim().slice(0, 120),
          venue_address: '',
          venue_city: String(body?.venue_city || '').trim().slice(0, 80),
          pay: payValue,
          currency: String(body?.currency || 'GBP').slice(0, 3),
          notes: String(body?.notes || '').trim().slice(0, 600)
        };
      }

      const created = await base44.asServiceRole.entities.CoverRequest.create({
        ...payload,
        posted_by_id: user.id,
        posted_by_name: user.full_name || '',
        posted_by_role: user.user_type === 'talent' ? 'talent' : 'seeker',
        status: 'open'
      });
      return Response.json({ request: created });
    }

    const id = String(body?.id || '');
    if (!id) return Response.json({ error: 'id is required' }, { status: 400 });
    const request = await base44.asServiceRole.entities.CoverRequest
      .get(id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!request) return Response.json({ error: 'Gig not found' }, { status: 404 });

    if (action === 'claim') {
      if (request.status !== 'open') return Response.json({ error: 'This gig has already been taken' }, { status: 409 });
      if (request.event_date && request.event_date < todayIso()) {
        return Response.json({ error: 'This event has already passed' }, { status: 409 });
      }
      if (request.posted_by_id === user.id || request.original_talent_user_id === user.id) {
        return Response.json({ error: 'You posted this gig' }, { status: 400 });
      }

      const profiles = asArray(await base44.asServiceRole.entities.TalentProfile.filter({ user_id: user.id }));
      const profile = profiles[0];
      if (!profile) {
        return Response.json({ error: 'Create your talent profile before covering gigs' }, { status: 400 });
      }

      const availability = asArray(await base44.asServiceRole.entities.TalentAvailability.filter({ talent_profile_id: profile.id }));
      const blocked = new Set(availability.flatMap((rec) => [...(rec.blocked_dates || []), ...(rec.booking_dates || [])]));
      if (request.event_date && blocked.has(request.event_date)) {
        return Response.json({ error: 'You have blocked that date. Unblock it to take this gig.' }, { status: 409 });
      }

      const pay = Number(request.pay) || 0;
      const booking = await base44.asServiceRole.entities.Booking.create({
        talent_profile_id: profile.id,
        seeker_id: request.seeker_id || request.posted_by_id,
        talent_user_id: user.id,
        event_name: request.event_name,
        event_type: request.event_type,
        event_date: request.event_date,
        start_time: request.start_time || '',
        end_time: request.end_time || '',
        duration_hours: request.duration_hours || null,
        venue_name: request.venue_name || '',
        venue_address: request.venue_address || '',
        venue_city: request.venue_city || '',
        special_requirements: request.notes ? `Last-minute cover — ${request.notes}` : 'Last-minute cover',
        seeker_name: request.seeker_name || request.posted_by_name || '',
        talent_stage_name: profile.stage_name || '',
        talent_category: profile.talent_category || '',
        status: 'accepted',
        payment_status: 'pending',
        ...(pay > 0
          ? { base_price: pay, commission_amount: pay * COMMISSION, total_price: pay * (1 + COMMISSION), talent_payout: pay }
          : {})
      });

      const updated = await base44.asServiceRole.entities.CoverRequest.update(id, {
        status: 'filled',
        cover_user_id: user.id,
        cover_profile_id: profile.id,
        cover_stage_name: profile.stage_name || '',
        booking_created_id: booking.id,
        claimed_at: new Date().toISOString()
      });

      // Tell everyone involved on the gig that it is covered
      const notifyIds = new Set(
        [request.posted_by_id, request.seeker_id, request.original_talent_user_id].filter((uid) => uid && uid !== user.id)
      );
      await Promise.allSettled(
        [...notifyIds].map((uid) =>
          base44.asServiceRole.entities.Notification.create({
            user_id: uid,
            type: 'booking',
            title: 'Cover found for your gig',
            body: `${profile.stage_name || user.full_name} is covering "${request.event_name}" on ${request.event_date}`,
            link_url: `/BookingDetails?id=${booking.id}`
          })
        )
      );

      return Response.json({ request: updated, booking });
    }

    if (action === 'cancel') {
      if (request.posted_by_id !== user.id && user.role !== 'admin') {
        return Response.json({ error: 'Only the person who posted this gig can withdraw it' }, { status: 403 });
      }
      if (request.status !== 'open') {
        return Response.json({ error: 'This gig can no longer be withdrawn' }, { status: 409 });
      }
      const updated = await base44.asServiceRole.entities.CoverRequest.update(id, { status: 'cancelled' });
      return Response.json({ request: updated });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}