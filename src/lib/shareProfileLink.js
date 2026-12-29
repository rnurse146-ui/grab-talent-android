// One place for a performer's public profile link and for handing it to the
// phone's share sheet (or the clipboard when there isn't one).
export function profileLink(profileId) {
  return `${window.location.origin}/TalentProfile?id=${profileId}`;
}

// Returns 'shared' | 'cancelled' | 'copied' | 'failed'
export async function shareProfileLink({ id, stage_name }) {
  const url = profileLink(id);
  if (navigator.share) {
    try {
      await navigator.share({
        title: `${stage_name} on Grab Talent`,
        text: `${stage_name} is available for bookings on Grab Talent — check out their profile and available dates:`,
        url,
      });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}