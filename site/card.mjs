// Turns the text read from an Audio Twin card into billboard details. Anything unclear is left blank.
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Which sky to draw for the card's wording.
export const skyFor = t => /morning|dawn/i.test(t) ? 'morning' : /night/i.test(t) ? 'night' : /evening/i.test(t) ? 'evening' : 'afternoon';
// Finds "City, Country". The reader can drop spaces, add stray marks or miss the line above it.
const LABEL = /^\P{L}*(age|star ?sign|usually|joined)\b/iu, PLACE = /^\P{L}*\p{Lu}[\p{L}\p{M} .'’()-]+, ?\p{Lu}/u;
function cityFrom(lines) {
  const upTo = ls => { const i = ls.findIndex(l => LABEL.test(l)); return i < 0 ? ls.slice(0, 3) : ls.slice(0, i); };
  const after = lines.join('\n').match(/\bc[l1I|]ose\s*t[o0]\b([\s\S]*)/i);
  let found;
  if (after) { const near = upTo(after[1].split('\n')); found = near.find(l => PLACE.test(l)) || near.find(l => /\p{L}{2}/u.test(l)); }
  else if (lines.some(l => LABEL.test(l))) found = upTo(lines).findLast(l => PLACE.test(l));
  const city = (found || '').split(',')[0].replace(/^\P{L}+|[^\p{L}.)]+$/gu, '').slice(0, 40);
  return /^\p{Ll}/u.test(city) ? '' : city; // a small first letter means the start was misread, so ask instead
}
export function readCard(text) {
  const out = { city: '', age: '', sign: '', time: '', joined: '' };
  const lines = text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), all = lines.join(' ');
  out.city = cityFrom(lines);
  out.sign = SIGNS.find(s => new RegExp(`\\b${s}\\b`, 'i').test(all)) || '';
  const month = all.match(new RegExp(`\\b(${MONTHS.map(m => m.slice(0, 3)).join('|')})[a-z]*\\.? (20[0-2]\\d)\\b`, 'i'));
  if (month) out.joined = `${MONTHS.find(m => m.slice(0, 3).toLowerCase() === month[1].toLowerCase())} ${month[2]}`;
  // Look after the "Age" label, so clock and battery digits at the top of a screenshot aren't mistaken for an age.
  // The wide zero is often read as the letter O.
  const label = all.search(/\bage\b/i), age = label >= 0 && all.slice(label).match(/(?<![\w:.])(1[89]|[2-9][\dO])(?![\w:%.])/);
  if (age) out.age = age[1].replace('O', '0');
  const t = all.match(/\b((?:(?:early|late|mid)[ -]?)?(?:night|morning|afternoon|evening)|midday|noon|midnight)\b/i);
  // "Early evening" can wrap, so the join date beside it is read between the two words.
  const split = all.match(/\b(early|late|mid) [a-z]+\.? 20[0-2]\d (night|morning|afternoon|evening)\b/i), time = split ? `${split[1]} ${split[2]}` : t?.[1];
  if (time) out.time = time[0].toUpperCase() + time.slice(1).toLowerCase(); // keeps the card's own wording
  return out;
}
