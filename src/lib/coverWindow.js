// Last-minute cover window: a gig counts as last-minute cover work when the
// event starts within the next 48 hours.
export function hoursUntilEvent(eventDate, startTime) {
  if (!eventDate) return null;
  const time = /^\d{2}:\d{2}/.test(String(startTime || '')) ? String(startTime).slice(0, 5) : '23:59';
  const target = new Date(`${String(eventDate).slice(0, 10)}T${time}:00`);
  if (isNaN(target.getTime())) return null;
  return (target.getTime() - Date.now()) / 3600000;
}

export function isLastMinute(eventDate, startTime) {
  const hours = hoursUntilEvent(eventDate, startTime);
  return hours != null && hours <= 48 && hours > -24;
}

// "in 5 hours" / "tomorrow" / "in 3 days"
export function timeAwayLabel(eventDate, startTime) {
  const hours = hoursUntilEvent(eventDate, startTime);
  if (hours == null) return '';
  if (hours <= 0) return 'happening now';
  if (hours < 1) return 'starts within the hour';
  if (hours < 24) return `starts in ${Math.round(hours)} ${Math.round(hours) === 1 ? 'hour' : 'hours'}`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'starts tomorrow' : `starts in ${days} days`;
}