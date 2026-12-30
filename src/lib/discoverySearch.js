import { categoryLabel } from '@/lib/categoryLabel';

// Plain-words discovery search: "disco/house music type bands" is split into
// real terms (disco, house, band), matched against the act, and every talent is
// scored so the closest match comes first instead of an all-or-nothing filter.

// Words that say nothing about the act itself
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'some', 'something', 'like',
  'style', 'styles', 'with', 'to', 'in', 'near', 'me', 'my', 'we', 'want',
  'looking', 'need', 'please', 'music', 'musical', 'type', 'kind', 'sort',
  'act', 'acts', 'performer', 'performers', 'talent', 'live', 'that', 'plays',
]);

// Genres that sit close to each other — nobody playing the exact style typed
// still shows up as the nearest sound rather than nothing at all
const GENRE_FAMILIES = [
  ['Disco', 'Funk', 'Soul', 'Motown'],
  ['House', 'Deep House', 'Tech House', 'Garage / UKG', 'Techno', 'Trance', 'EDM', 'Dance', 'Club Classics', 'Amapiano', 'Afrobeats'],
  ['Pop', 'Chart Pop', '80s', '90s', '00s', 'Wedding Anthems', 'Covers'],
  ['R&B', 'Hip Hop', 'Grime', 'Latin', 'Salsa', 'Reggae', 'Ska', 'Bhangra', 'Bollywood'],
  ['Rock', 'Indie', 'Britpop', 'Punk', 'Metal', 'Acoustic', 'Folk', 'Country'],
  ['Jazz', 'Swing', 'Blues'],
  ['Classical', 'Opera', 'Musical Theatre', 'Gospel'],
];

function normalize(text = '') {
  return String(text).toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function singular(word) {
  if (word.length > 3 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 2 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

// "disco/house music type bands" -> ["disco", "house", "band"]
export function parseSearchQuery(query = '') {
  const words = normalize(query).split(' ').filter(Boolean).map(singular);
  const meaningful = words.filter(w => !STOP_WORDS.has(w));
  const terms = meaningful.length > 0 ? meaningful : words;
  return [...new Set(terms)];
}

function genreFamily(genre) {
  const g = normalize(genre);
  return GENRE_FAMILIES.find(family => family.some(item => normalize(item) === g)) || null;
}

// Higher score = closer match. Exact genre beats a neighbouring genre, which
// beats a specialty or category, then the name or city, then a mention in the bio.
export function scoreTalentMatch(talent, terms = []) {
  if (terms.length === 0) return 0;

  const genres = (talent.genres || []).map(g => ({ label: normalize(g), family: genreFamily(g) }));
  const specialties = normalize((talent.specialties || []).join(' '));
  const categories = normalize(
    (talent.talent_categories?.length ? talent.talent_categories : [talent.talent_category])
      .filter(Boolean).map(c => categoryLabel(c)).join(' ')
  );
  const name = normalize(talent.stage_name);
  const city = normalize(talent.location_city);
  const bio = normalize(talent.bio);

  let score = 0;
  terms.forEach(term => {
    let best = 0;
    genres.forEach(g => {
      if (g.label.includes(term)) best = Math.max(best, 10);
      else if (g.family && g.family.some(item => normalize(item).includes(term))) best = Math.max(best, 5);
    });
    if (specialties.includes(term)) best = Math.max(best, 6);
    if (categories.includes(term)) best = Math.max(best, 6);
    if (name.includes(term)) best = Math.max(best, 4);
    if (city.includes(term)) best = Math.max(best, 4);
    if (best === 0 && bio.includes(term)) best = 1;
    score += best;
  });
  return score;
}