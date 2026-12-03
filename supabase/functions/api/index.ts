// The only way in or out of the database. Every request is POST {action, token?, ...}.
// A board's private token is its owner's login; only a hash of it is stored.
import { createSupabaseContext } from 'npm:@supabase/server@1';
import { fitScore, key, kindOf, plain } from './board.mjs';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
class Problem extends Error { constructor(message: string, public status = 400) { super(message); } }

const SIGNS = 'Aries,Taurus,Gemini,Cancer,Leo,Virgo,Libra,Scorpio,Sagittarius,Capricorn,Aquarius,Pisces'.split(',');
const PAPERS = ['lime', 'ice', 'lilac', 'coral', 'dark'];
const MESSAGES = ['Are you my lost audio twin?', 'Same songs. Where have you been?', 'Audio twin, phone home.', 'Separated by Spotify. Same playlist.'];
const TIME = /^(((early|late|mid)[ -]?)?(night|morning|afternoon|evening)|midday|noon|midnight)s?$/i;
const JOINED = /^(January|February|March|April|May|June|July|August|September|October|November|December) 20[0-2]\d$/;
const LIMITS: Record<string, number> = { post: 5, share: 40, song: 20, answer: 20, report: 20 }; // per network per day

const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, max) : '';
function person(p: any, whose: string) {
  const o = { city: text(p?.city, 40), age: Number(p?.age), sign: text(p?.sign, 12) };
  if (!plain(o.city) || !/^[\p{L}\p{M} .,'’()-]+$/u.test(o.city)) throw new Problem(`Check ${whose} city. Use letters only.`);
  if (!Number.isInteger(o.age) || o.age < 18 || o.age > 120) throw new Problem(`Check ${whose} age. It must be from 18 to 120.`);
  if (!SIGNS.includes(o.sign)) throw new Problem(`Check ${whose} star sign.`);
  return o;
}
// Accepts a pasted Spotify link and drops its tracking.
function spotify(v: unknown, kind: string) {
  try {
    const u = new URL(String(v).trim()), m = u.pathname.match(/^(?:\/intl-[a-z-]+)?\/(user|playlist)\/([A-Za-z0-9._%-]{1,100})\/?$/);
    if (u.origin === 'https://open.spotify.com' && m?.[1] === kind && (kind === 'user' || /^[A-Za-z0-9]+$/.test(m[2]))) return `${u.origin}/${kind}/${m[2]}`;
  } catch { /* falls through */ }
  throw new Problem(kind === 'user' ? 'Paste your profile link. It starts with https://open.spotify.com/user/' : 'Paste a playlist link. It starts with https://open.spotify.com/playlist/');
}
// Wrong answers for the song check.
const SPARE = ['Midnight City, M83', 'Let It Happen, Tame Impala', 'Bags, Clairo', 'Redbone, Childish Gambino', 'Reptilia, The Strokes', 'Teardrop, Massive Attack',
  'Go Your Own Way, Fleetwood Mac', 'Essence, Wizkid', 'Provenza, KAROL G', 'Kids, MGMT', 'Karma Police, Radiohead', 'Slow Burn, Kacey Musgraves', 'Nights, Frank Ocean',
  'Crazy, Gnarls Barkley', 'Dreams, The Cranberries', 'Cherry Wine, Hozier', 'Lovers Rock, TV Girl', 'Boys Don\'t Cry, The Cure', 'Somebody Else, The 1975', 'Pink + White, Frank Ocean'];
const uuid = (v: unknown) => { if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(v))) throw new Problem('This billboard is gone.', 404); return String(v); };
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function networkId(req: Request) { // keyed hash, so stored values can't be turned back into addresses
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const secret = Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!))[0] as string;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(ip)));
}
// Four songs in a fixed order. They're the same for everyone, so comparing two lists doesn't give the answer away.
async function songsFor(b: any) {
  const ranked = async (l: string[], salt: string) => (await Promise.all(l.map(async (t) => ({ t, h: await sha(salt + b.token_hash + t) })))).sort((x, y) => x.h < y.h ? -1 : 1).map((v) => v.t);
  return ranked([b.card.song, ...(await ranked(SPARE.filter((t) => plain(t) !== plain(b.card.song)), 'pick')).slice(0, 3)], 'order');
}
// What anyone may see. Never `me`, `card` or the Spotify links.
const open = (b: any) => ({ id: b.id, twin: b.twin, paper: b.paper, message: b.message });

async function handle(req: Request, db: any) {
  const raw = await req.text();
  if (raw.length > 5000) throw new Problem('That request is too large.', 413);
  let q: any; try { q = JSON.parse(raw); } catch { /* handled below */ }
  if (!q || typeof q !== 'object') throw new Problem('Bad request.');
  const run = async (p: any) => { const { data, error } = await p; if (error) throw new Error(error.message); return data; };
  const now = new Date().toISOString();
  const live = () => db.from('boards').select('*').eq('hidden', false).gt('expires_at', now);
  const limit = async (action: string) => {
    const who = await networkId(req);
    await run(db.from('events').delete().lt('at', new Date(Date.now() - 864e5).toISOString()));
    await run(db.from('events').insert({ who, action }));
    const { count, error } = await db.from('events').select('id', { count: 'exact', head: true }).eq('who', who).eq('action', action);
    if (error) throw new Error(error.message);
    if (count > LIMITS[action]) throw new Problem("That's the limit for today. Try again tomorrow.", 429);
    return who;
  };
  let mine: any = null;
  if (typeof q.token === 'string' && q.token) {
    mine = await run(db.from('boards').select('*').eq('token_hash', await sha(q.token)).gt('expires_at', now).maybeSingle());
    if (!mine) throw new Problem('Your billboard has expired or was taken down.', 401);
  }
  const needMine = () => { if (!mine) throw new Problem('Post your billboard first.', 401); if (mine.hidden) throw new Problem('Your billboard was reported and is hidden.', 403); };
  // Found by index, rather than by reading the whole table.
  const matches = async () => {
    if (!mine || mine.hidden) return [];
    const [a, b] = await Promise.all([run(live().eq('me_key', mine.twin_key).limit(200)), run(live().eq('twin_key', mine.me_key).limit(200))]);
    const rank: any = { mutual: 0, theirs: 1, yours: 2 };
    return [...new Map([...a, ...b].map((v: any) => [v.id, v])).values()].filter((b: any) => b.id !== mine.id)
      .map((b: any) => ({ b, kind: kindOf(mine, b) })).filter((m: any) => m.kind).sort((x: any, y: any) => rank[x.kind] - rank[y.kind]).slice(0, 30);
  };
  const matched = async () => {
    needMine(); const id = uuid(q.id), m: any = (await matches()).find((m: any) => m.b.id === id);
    if (!m) throw new Problem("This billboard isn't a match any more.", 404);
    return m;
  };
  const answerTo = async (id: string) => (await run(db.from('pairs').select('song_right').eq('from_id', mine.id).eq('to_id', id).maybeSingle()))?.song_right;
  const score = (b: any) => mine ? fitScore(b.twin, mine.me) : null;

  switch (q.action) {
    case 'wall': {
      const city = plain(text(q.city, 40));
      let recent = live().order('created_at', { ascending: false }).limit(60);
      if (city) recent = recent.like('city_key', `${city}%`);
      const [rows, ms] = await Promise.all([run(recent), matches()]);
      const pairs = ms.length ? await run(db.from('pairs').select('*').or(`from_id.eq.${mine.id},to_id.eq.${mine.id}`)) : [];
      const row = (f: string, t: string) => pairs.find((r: any) => r.from_id === f && r.to_id === t);
      const found = new Set(ms.map((m: any) => m.b.id));
      return {
        mine: mine && { ...open(mine), expires: mine.expires_at, hidden: mine.hidden, song: mine.card?.song || '', profile: mine.profile || '', playlist: mine.playlist || '' },
        matches: await Promise.all(ms.map(async ({ b, kind }: any) => {
          const me = row(mine.id, b.id), them = row(b.id, mine.id), iSaidYes = !!me?.consented, theySaidYes = !!them?.consented;
          // Whoever fits the other's card has to answer that card's song check.
          const ask = kind !== 'theirs' && !!b.card?.song && me?.song_right == null, wait = kind !== 'yours' && !!mine.card?.song && them?.song_right == null;
          const both = iSaidYes && theySaidYes && !ask && !wait;
          return { ...open(b), score: score(b), kind, iSaidYes, theySaidYes, songs: ask ? await songsFor(b) : null, waitingForSong: wait,
            mySong: me?.song_right ?? null, theirSong: them?.song_right ?? null, profile: both ? b.profile : null, playlist: both ? b.playlist : null };
        })),
        boards: rows.filter((b: any) => b.id !== mine?.id && !found.has(b.id)).map((b: any) => ({ ...open(b), score: score(b) })),
      };
    }
    case 'post': {
      if (mine) throw new Problem('You already have a billboard up.');
      if (q.agree !== true) throw new Problem("Confirm that you're 18 or over and agree to post.");
      const me = person(q.me, 'your'), time = text(q.twin?.time, 24), joined = text(q.twin?.joined, 20);
      if (!TIME.test(time)) throw new Problem('Check when your twin usually listens, such as "Early evening".');
      if (joined && !JOINED.test(joined)) throw new Problem('Check when your twin joined, such as "June 2020".');
      const twin = { ...person(q.twin, "your twin's"), time, joined };
      if (!MESSAGES.includes(q.message)) throw new Problem('Pick another message for the board.');
      await limit('post');
      await run(db.from('boards').delete().lt('expires_at', now));
      const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
      mine = await run(db.from('boards').insert({ token_hash: await sha(token), me, twin, message: q.message, me_key: key(me), twin_key: key(twin),
        city_key: plain(twin.city), paper: PAPERS.includes(q.paper) ? q.paper : 'lime' }).select('*').single());
      return { token, id: mine.id, matches: (await matches()).length };
    }
    case 'share': {
      const m = await matched();
      await limit('share');
      const yes = q.yes === true;
      if (yes) {
        if (m.kind !== 'theirs' && m.b.card?.song && (await answerTo(m.b.id)) == null) throw new Problem('Answer their song check first.');
        await run(db.from('boards').update({ profile: spotify(q.profile, 'user'), playlist: text(q.playlist, 300) ? spotify(q.playlist, 'playlist') : null }).eq('id', mine.id));
      }
      await run(db.from('pairs').upsert({ from_id: mine.id, to_id: m.b.id, consented: yes }));
      if (!yes && !(await run(db.from('pairs').select('to_id').eq('from_id', mine.id).eq('consented', true).limit(1))).length) {
        await run(db.from('boards').update({ profile: null, playlist: null }).eq('id', mine.id)); // nobody needs the links now
      }
      return { ok: true };
    }
    case 'song': { // the song from their twin's library, as "Title, Artist". Blank removes the check.
      needMine(); await limit('song');
      const title = text(q.title, 80), artist = text(q.artist, 80);
      if ((title || artist) && !(plain(title) && plain(artist))) throw new Problem('Add both the song and the artist.');
      await run(db.from('boards').update({ card: title ? { song: `${title}, ${artist}` } : null }).eq('id', mine.id));
      await run(db.from('pairs').update({ song_right: null }).eq('to_id', mine.id)); // old answers were for the old song
      return { ok: true };
    }
    case 'answer': {
      const m = await matched();
      if (m.kind === 'theirs' || !m.b.card?.song) throw new Problem("There's no song check for this match.");
      await limit('answer');
      if ((await answerTo(m.b.id)) != null) throw new Problem("You've already answered.");
      const right = q.choice === m.b.card.song;
      await run(db.from('pairs').upsert({ from_id: mine.id, to_id: m.b.id, song_right: right }));
      // After a wrong answer, the other person decides again.
      if (!right) await run(db.from('pairs').update({ consented: false }).eq('from_id', m.b.id).eq('to_id', mine.id));
      return { right };
    }
    case 'remove':
      if (!mine) throw new Problem('Your billboard is already down.', 401);
      await run(db.from('boards').delete().eq('id', mine.id));
      return { ok: true };
    case 'report': {
      const id = uuid(q.id), who = await limit('report');
      if (!await run(live().eq('id', id).maybeSingle())) throw new Problem('This billboard is gone.', 404);
      await run(db.from('reports').upsert({ board_id: id, reporter: who }, { ignoreDuplicates: true }));
      const { count, error } = await db.from('reports').select('board_id', { count: 'exact', head: true }).eq('board_id', id);
      if (error) throw new Error(error.message);
      if (count >= 3) await run(db.from('boards').update({ hidden: true }).eq('id', id));
      return { ok: true };
    }
  }
  throw new Problem('Unknown action.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  const { data: ctx, error } = await createSupabaseContext(req, { auth: 'publishable' });
  if (error) return reply({ error: 'Not allowed.' }, 401);
  try { return reply(await handle(req, ctx.supabaseAdmin)); }
  catch (e) {
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    console.error(e instanceof Error ? e.message : e);
    return reply({ error: 'Something went wrong. Try again.' }, 500);
  }
});
