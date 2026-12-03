// The board's API. The key is Supabase's publishable key, which is meant to be public.
const url = 'https://gjleyhfevpsluztnqgbm.supabase.co/functions/v1/api', apikey = 'sb_publishable_CK6fcHTmbgf4g9GceX1-iw_NbYtAsDa';
let memory = null; // used when the browser blocks storage
export const token = () => { try { return localStorage.getItem('board') || memory; } catch { return memory; } };
export const setToken = t => { memory = t; try { t ? localStorage.setItem('board', t) : localStorage.removeItem('board'); } catch { /* kept in memory */ } };
export async function call(action, body = {}) {
  let r, out;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', apikey }, body: JSON.stringify({ action, token: token(), ...body }) });
    out = await r.json();
  } catch { throw new Error("The board couldn't be reached. Check your connection and try again."); }
  if (r.ok) return out;
  if (r.status === 401 && token()) setToken(null); // taken down or expired
  throw Object.assign(new Error(out.error || 'Something went wrong. Try again.'), { status: r.status });
}
export const getDraft = () => { try { return JSON.parse(sessionStorage.getItem('draft')) || {}; } catch { return {}; } };
export const setDraft = d => { try { sessionStorage.setItem('draft', JSON.stringify(d)); } catch { /* draft is optional */ } };
