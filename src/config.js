export const clamp = (a, l, h) => Math.max(l, Math.min(a, h));
export const modes = [
  {
    name: 'Arcade',
    length: '0:58',
    rounds: 6,
    text: 'Play the full track. Keep your streak through the breakdown and the drop.',
  },
  {
    name: 'Quick play',
    length: '0:10',
    rounds: 1,
    text: 'Jump straight to a highlight of the song.',
  },
  {
    name: 'Endless',
    length: 'Survival',
    rounds: Infinity,
    text: 'Keep playing with five lives. A miss costs a life. Earn one back every 20 hits.',
  },
];
export const levels = ['Easy', 'Normal', 'Expert'];

// All chart and audio times are in seconds. The backing starts just before beat one.
export const FIRST_NOTE = 0.035;
export const ROUND_SECONDS = 9.6;
export const TRACK_SECONDS = 57.6;
export const recordKey = (mode, level, song) => (song ? song + '-' : '') + mode + '-' + level;
export const format = (v) => String(v).padStart(6, '0');
export const timeLabel = (n) =>
  Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
export const keyNames = ['D', 'F', 'J', 'K'];
export const colors = ['#ff4eaa', '#36e5fb', '#ffda3a', '#ab85ff'];
export const accents = ['#ffb5e6', '#c1fdff', '#ffffbd', '#fbe1ff'];

// This order also defines the persisted song IDs and instrument bank indexes.
export function createCatalog({ dubstep, genres, remixPatterns }) {
  return [
    { name: 'Original', bpm: 100, highlight: 31.2 },
    { ...dubstep, patterns: remixPatterns[0] },
    { name: 'Country', bpm: 100, highlight: 38.4, patterns: remixPatterns[1] },
    ...genres,
  ];
}
