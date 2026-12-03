// A board holds two people, {city, age, sign}: `me` (the poster, private) and `twin` (the clues on their card, public).
export const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const key = p => `${p.sign}|${plain(p.city)}`;
// City and sign must match. Age may be off by one, because of birthdays since the card was made.
export const fits = (clues, person) => key(clues) === key(person) && Math.abs(clues.age - person.age) <= 1;
// How well a person fits a billboard, 0-100. Uses only the public clues and that person's own details.
export const fitScore = (clues, person) => (plain(clues.city) === plain(person.city) ? 45 : 0) +
  (clues.sign === person.sign ? 25 : 0) + ([30, 22, 12, 6][Math.abs(clues.age - person.age)] ?? 0);
// mutual: each fits the other's card. theirs: they fit your card. yours: you fit their card.
export function kindOf(mine, other) {
  const they = fits(mine.twin, other.me), you = fits(other.twin, mine.me);
  return they && you ? 'mutual' : they ? 'theirs' : you ? 'yours' : null;
}
