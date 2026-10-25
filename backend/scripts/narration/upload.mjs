// Attaches the generated narrations (out/<slug>-<order>-<lang>.mp3) to the
// story chapters through the admin API, so the files never go into git and
// the same command fills any server (local, production).
//
//   API=https://api.example.com/api ADMIN_EMAIL=… ADMIN_PASSWORD=… \
//     node upload.mjs en fr [--force]
//
// A chapter that already has a recording in a language is left alone unless
// --force is given.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const API = (process.env.API || 'http://localhost:8080/api').replace(/\/+$/, '');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const args = process.argv.slice(2);
const force = args.includes('--force');
const langs = args.filter((a) => ['ar', 'en', 'fr'].includes(a));
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !langs.length) {
  console.error('usage: API=… ADMIN_EMAIL=… ADMIN_PASSWORD=… node upload.mjs <ar|en|fr>… [--force]');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The API rate-limits each client: on a 429, wait for the window to pass and retry.
async function call(method, path, token, body, attempt = 0) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (res.status === 429 && attempt < 5) {
    console.log('rate limited, waiting a minute…');
    await sleep(61000);
    return call(method, path, token, body, attempt + 1);
  }
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${data?.message || ''}`);
  return data;
}

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
}).then((r) => r.json());
if (!login?.access_token) throw new Error(`login failed: ${login?.message || 'no token'}`);
const token = login.access_token;

let done = 0, skipped = 0, missing = 0;
for (const story of await call('GET', '/admin/stories', token)) {
  for (const ch of await call('GET', `/admin/stories/${story.id}/chapters`, token)) {
    const update = {};
    for (const lang of langs) {
      const file = join(OUT, `${story.slug}-${ch.order_index}-${lang}.mp3`);
      if (!existsSync(file)) { missing++; continue; }
      if (ch[`audio_url_${lang}`] && !force) { skipped++; continue; }
      const form = new FormData();
      form.append('kind', 'audio');
      form.append('file', new Blob([readFileSync(file)], { type: 'audio/mpeg' }), `${story.slug}-${ch.order_index}-${lang}.mp3`);
      update[`audio_url_${lang}`] = (await call('POST', '/admin/stories/upload', token, form)).url;
    }
    if (Object.keys(update).length) {
      await call('PUT', `/admin/stories/chapters/${ch.id}`, token, { ...ch, ...update });
      done += Object.keys(update).length;
      console.log(`${story.slug} ${ch.order_index}: ${Object.keys(update).join(', ')}`);
    }
  }
}
console.log(`attached ${done}, already there ${skipped}, no file ${missing}`);
