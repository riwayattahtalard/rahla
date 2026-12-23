// Downloads and deletes the offline packs (packs.js), and remembers what is
// on the phone: offline/packs.json → { [pack key]: { id, at, bytes, paths, media, failed } }.
import { Platform } from 'react-native';
import { fetchAndKeep, requestJSON, keyFor } from '../api';
import { offlineStore } from '../offlineStore';
import { CacheManager } from '../utils/CacheManager';
import { readLocal, writeLocal } from '../localStore';
import { remoteMediaUrl } from '../stories/audio';
import { resolveSurahAudioUrl } from '../learn/audio';
import { runAll } from './packs';

const MANIFEST = 'offline-packs';

// One download at a time, followed by whichever screen is open (it goes on
// when the screen is left, while the app stays open).
let job = null; // { key, id, progress }
let cancelled = false;
/** Stops the running download after the files in flight; what is done stays (shown incomplete). */
export function cancelDownload() {
  if (job) cancelled = true;
}
const listeners = new Set();
const emit = () => listeners.forEach((l) => l(job));
export const currentJob = () => job;
export function onJob(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const readManifest = () => readLocal(MANIFEST, {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The server allows so many requests a minute (429 past that): wait and try
// again rather than count a failure. A network hiccup gets one more try.
async function patiently(fn) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (e.status === 429 && attempt < 5) await sleep(15000);
      else if (!e.status && attempt < 1) await sleep(3000);
      else throw e;
    }
  }
}

/**
 * Downloads one pack for ctx ({ lang, reciterId, reciter }). onProgress(0..1).
 * Resolves to its manifest entry; entry.failed > 0 means some parts are
 * missing (try again: what is there is kept).
 */
export async function downloadPack(pack, ctx) {
  if (job) throw new Error('busy');
  job = { key: pack.key(ctx), id: pack.id, progress: 0 };
  cancelled = false;
  emit();
  try {
    return await runPack(pack, ctx, (p) => { job = { ...job, progress: p }; emit(); });
  } finally {
    job = null;
    emit();
  }
}

async function runPack(pack, ctx, onProgress) {
  const plan = await pack.collect({
    ...ctx,
    fetchJSON: async (path) => (await patiently(() => fetchAndKeep(path))).data,
    mediaUrl: remoteMediaUrl,
    surahUrl: resolveSurahAudioUrl,
    withMedia: Platform.OS !== 'web',
  });
  const paths = [...(plan.paths || [])];
  const groups = plan.bundles || [];
  const media = plan.media || [];
  let bytes = 0;
  let done = 0;
  const total = paths.length + groups.length + media.length || 1;
  const tick = () => onProgress?.(++done / total);

  // A bundle is kept as the answers the screens ask for, one per surah or page.
  const bundleJobs = groups.map((b) => () => patiently(async () => {
    const data = await requestJSON(b.path);
    for (const [n, value] of Object.entries(data || {})) {
      const child = b.child(n);
      await offlineStore.write(await keyFor(child), value);
      paths.push(child);
      bytes += JSON.stringify(value).length;
    }
  }));
  const stopped = () => cancelled;
  let failed = await runAll(bundleJobs, 2, tick, stopped);
  failed += await runAll(plan.paths?.map((p) => () => patiently(async () => { bytes += (await fetchAndKeep(p)).size; })) || [], 2, tick, stopped);
  failed += await runAll(media.map((u) => async () => (await CacheManager.download(u)) !== null), 2, tick, stopped);
  bytes += await CacheManager.sizeOf(media);

  const entry = { id: pack.id, at: new Date().toISOString(), bytes, paths, media, failed, ...(cancelled ? { cancelled: true } : {}) };
  const manifest = await readManifest();
  manifest[pack.key(ctx)] = entry;
  await writeLocal(MANIFEST, manifest);
  return entry;
}

/** Deletes a downloaded pack; files another pack still uses stay. */
export async function deletePack(key) {
  const manifest = await readManifest();
  const entry = manifest[key];
  if (!entry) return;
  delete manifest[key];
  const others = Object.values(manifest);
  const usedPaths = new Set(others.flatMap((e) => e.paths || []));
  const usedMedia = new Set(others.flatMap((e) => e.media || []));
  for (const p of entry.paths || []) if (!usedPaths.has(p)) await offlineStore.remove(await keyFor(p)).catch(() => {});
  for (const u of entry.media || []) if (!usedMedia.has(u)) await CacheManager.remove(u).catch(() => {});
  await writeLocal(MANIFEST, manifest);
}

/** Everything downloaded, and the automatic cache, removed. */
export async function deleteAll() {
  await offlineStore.clear();
  await CacheManager.clearCache();
  await writeLocal(MANIFEST, {});
}
