// Turns whatever a performer typed into a social field ("@handle",
// "instagram.com/handle", a full URL, or a bare website domain) into a link
// that actually opens the right page.
const BASE = {
  instagram: 'https://instagram.com/',
  tiktok: 'https://tiktok.com/@',
  facebook: 'https://facebook.com/',
  youtube: 'https://youtube.com/@',
  website: 'https://',
};

const KNOWN_DOMAIN = /^(www\.)?(instagram|instagr\.am|tiktok|facebook|fb|youtube|youtu)\.(com|co|me|be)(\/|$)/i;

export function socialHref(key, value) {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;

  const cleaned = raw.replace(/^@/, '').replace(/\s+/g, '');
  const firstSegment = cleaned.split('/')[0];
  const typedDomain = firstSegment.includes('.') && (cleaned.includes('/') || key === 'website');

  if (typedDomain || KNOWN_DOMAIN.test(cleaned)) return `https://${cleaned}`;
  return `${BASE[key] || 'https://'}${cleaned}`;
}