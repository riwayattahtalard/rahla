// What can be downloaded for offline use (Settings → Offline). Pure: the
// API and audio helpers are passed in, so the lists are unit-tested.
//
// A pack has API answers (kept by the offline cache, offline.js) and/or media
// files (kept by CacheManager). Its key says which variant is on the phone:
// the Quran text depends on the language (translation) and the reciter (verse
// timings), the recitation on the reciter.

const SURAHS = Array.from({ length: 114 }, (_, i) => i + 1);
const AMMA = SURAHS.filter((n) => n >= 78);

/**
 * Bundles: several surahs or pages in one request (/quran/bundle/:kind),
 * each kept under the path the screens read (child(n)), so a pack fits in
 * the server's rate limit.
 */
export function bundles(kind, last, span, query, child) {
  const out = [];
  for (let from = 1; from <= last; from += span) {
    const to = Math.min(last, from + span - 1);
    out.push({ path: `/quran/bundle/${kind}?from=${from}&to=${to}${query}`, child });
  }
  return out;
}

export const PACKS = [
  {
    id: 'quran', icon: 'book-outline', web: true,
    key: ({ lang, reciterId }) => `quran:${lang}:${reciterId}`,
    collect: async ({ lang, reciterId }) => ({
      paths: ['/quran/surahs', '/quran/juz', ...Array.from({ length: 30 }, (_, i) => `/quran/juz/${i + 1}?lang=${lang}&reciter_id=${reciterId}`)],
      bundles: bundles('text', 114, 20, `&lang=${lang}&reciter_id=${reciterId}`, (n) => `/quran/surahs/${n}?lang=${lang}&reciter_id=${reciterId}`),
    }),
  },
  {
    id: 'mushaf', icon: 'reader-outline', web: true,
    key: ({ lang, reciterId }) => `mushaf:${lang}:${reciterId}`,
    collect: async ({ lang, reciterId }) => ({
      bundles: bundles('pages', 604, 50, `&lang=${lang}&reciter_id=${reciterId}`, (n) => `/quran/pages/${n}?lang=${lang}&reciter_id=${reciterId}`),
    }),
  },
  {
    id: 'tafsir', icon: 'sparkles-outline', web: true,
    key: ({ lang }) => `tafsir:${lang}`,
    collect: async ({ lang }) => ({ paths: SURAHS.map((n) => `/quran/tafsir/${n}?lang=${lang}`) }),
  },
  {
    id: 'words', icon: 'text-outline', web: true,
    key: () => 'words',
    collect: async () => ({ bundles: bundles('words', 114, 20, '', (n) => `/quran/words/${n}`) }),
  },
  {
    id: 'tajweed', icon: 'color-palette-outline', web: true,
    key: () => 'tajweed',
    collect: async () => ({ bundles: bundles('tajweed', 114, 114, '', (n) => `/quran/tajweed/${n}`) }),
  },
  {
    id: 'audio_amma', icon: 'headset-outline', web: false,
    key: ({ reciterId }) => `audio-amma:${reciterId}`,
    collect: async ({ reciter, surahUrl }) => ({ media: await Promise.all(AMMA.map((n) => surahUrl(n, reciter))) }),
  },
  {
    id: 'audio_all', icon: 'headset', web: false,
    key: ({ reciterId }) => `audio-all:${reciterId}`,
    collect: async ({ reciter, surahUrl }) => ({ media: await Promise.all(SURAHS.map((n) => surahUrl(n, reciter))) }),
  },
  {
    id: 'azkar', icon: 'hand-left-outline', web: true,
    key: () => 'azkar',
    collect: async () => ({ paths: ['/azkar'] }),
  },
  {
    id: 'stories', icon: 'library-outline', web: true,
    key: ({ lang, reciterId }) => `stories:${lang}:${reciterId}`,
    // The list, each story with its chapters, their pictures and narrations,
    // and the surahs their passages are recited from.
    collect: async ({ lang, reciterId, reciter, fetchJSON, mediaUrl, surahUrl, withMedia }) => {
      const list = (await fetchJSON(`/stories?lang=${lang}`)) || [];
      const paths = [`/stories?lang=${lang}`];
      const media = new Set();
      const surahs = new Set();
      for (const s of list) {
        const path = `/stories/${encodeURIComponent(s.slug)}?lang=${lang}&reciter_id=${reciterId}`;
        paths.push(path);
        if (s.image_url) media.add(mediaUrl(s.image_url));
        const story = await fetchJSON(path);
        for (const c of story?.chapters || []) {
          if (c.image_url) media.add(mediaUrl(c.image_url));
          if (c.audio_url) media.add(mediaUrl(c.audio_url));
          if (c.surah_number) surahs.add(c.surah_number);
        }
      }
      if (withMedia) for (const n of surahs) media.add(await surahUrl(n, reciter));
      return { paths, media: withMedia ? [...media] : [] };
    },
  },
  {
    id: 'learn', icon: 'school-outline', web: true,
    needsAccount: true, // courses and the kids' Qaida belong to an account
    key: () => 'learn',
    // The lessons and the sounds they play (Qaida syllables, letters).
    collect: async ({ fetchJSON, mediaUrl, withMedia }) => {
      const paths = ['/learn/courses', '/kids/curriculum', '/alphabet/lessons'];
      const media = new Set();
      const keep = (data) => { if (withMedia) audioIn(data).forEach((u) => media.add(mediaUrl(u))); return data; };
      keep(await fetchJSON('/kids/curriculum'));
      for (const c of keep(await fetchJSON('/learn/courses')) || []) paths.push(`/learn/courses/${c.id}/lessons`);
      for (const l of keep(await fetchJSON('/alphabet/lessons')) || []) {
        const path = `/alphabet/lessons/${l.id}/exercises`;
        paths.push(path);
        keep(await fetchJSON(path));
      }
      return { paths, media: [...media] };
    },
  },
  {
    id: 'hadiths', icon: 'document-text-outline', web: true,
    key: ({ lang }) => `hadiths:${lang}`,
    hiddenWhenEmpty: true,
    collect: async ({ lang, fetchJSON }) => {
      const paths = ['/hadiths/collections', `/hadiths/today?lang=${lang}`];
      for (const c of (await fetchJSON('/hadiths/collections')) || []) {
        const pages = Math.max(1, Math.ceil((c.count || 0) / 20));
        for (let p = 1; p <= pages; p++) paths.push(`/hadiths/collections/${encodeURIComponent(c.slug)}?lang=${lang}&page=${p}`);
      }
      return { paths };
    },
  },
];

/** Every audio file an API answer points to (any string ending in .mp3, .m4a…). */
export function audioIn(data, out = []) {
  if (typeof data === 'string') {
    if (/\.(mp3|m4a|wav|ogg|aac)(\?.*)?$/i.test(data)) out.push(data);
  } else if (Array.isArray(data)) data.forEach((x) => audioIn(x, out));
  else if (data && typeof data === 'object') Object.values(data).forEach((x) => audioIn(x, out));
  return out;
}

/** The packs offered on this platform (no media files in the browser). */
export const packsFor = (os) => PACKS.filter((p) => os !== 'web' || p.web);

/** "12.3 MB" / "850 KB". */
export function formatBytes(n) {
  if (!n) return '0 MB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/**
 * Runs `jobs` (async functions) `parallel` at a time; onDone(i, ok) after
 * each. Resolves to the number that failed (or were never run because
 * stopped() turned true). Never throws.
 */
export async function runAll(jobs, parallel, onDone, stopped = () => false) {
  let next = 0;
  let failed = 0;
  const worker = async () => {
    while (next < jobs.length) {
      if (stopped()) { failed += jobs.length - next; next = jobs.length; break; } // cancelled: the rest is missing
      const i = next++;
      let ok = true;
      try { ok = (await jobs[i]()) !== false; } catch (_e) { ok = false; }
      if (!ok) failed++;
      onDone?.(i, ok);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, worker));
  return failed;
}
