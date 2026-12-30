// Music genres a band, DJ or other music act can specialise in.
// Stored as plain labels on TalentProfile.genres so seekers can filter the
// Discover deck by style (e.g. "a band that does disco / house").
export const MUSIC_GENRES = [
  'Disco',
  'Funk',
  'Soul',
  'Motown',
  'House',
  'Deep House',
  'Tech House',
  'Garage / UKG',
  'Drum & Bass',
  'Techno',
  'Trance',
  'EDM',
  'Dance',
  'Club Classics',
  'Pop',
  'Chart Pop',
  '80s',
  '90s',
  '00s',
  'R&B',
  'Hip Hop',
  'Grime',
  'Afrobeats',
  'Amapiano',
  'Latin',
  'Salsa',
  'Reggae',
  'Ska',
  'Rock',
  'Indie',
  'Britpop',
  'Punk',
  'Metal',
  'Acoustic',
  'Folk',
  'Country',
  'Jazz',
  'Swing',
  'Blues',
  'Classical',
  'Opera',
  'Musical Theatre',
  'Gospel',
  'Bhangra',
  'Bollywood',
  'Wedding Anthems',
  'Covers',
  'Originals',
];

// Categories where a genre selection makes sense.
export const MUSIC_CATEGORIES = [
  'band', 'dj', 'singer', 'guitarist', 'rapper', 'pianist', 'harpist',
  'saxophonist', 'flute_player', 'harmonica_player', 'drummer', 'violinist',
  'cello_player', 'cellist', 'choir', 'orchestra', 'tribute_act',
  'songwriter', 'composer', 'drag_performer', 'mc_entertainer',
];

export function isMusicAct(categories = []) {
  return categories.some(c => MUSIC_CATEGORIES.includes(c));
}