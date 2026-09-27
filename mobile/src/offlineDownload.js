// "Download the Quran for offline reading": fetch every surah once so the
// offline cache holds the whole text (in the reader's language and reciter).
import { api } from './api';

const SURAHS = 114;
const PARALLEL = 4;

/** Resolves to the number of surahs saved; onProgress(0..1) as it goes. */
export async function downloadQuranText({ lang, reciterId = 1, onProgress }) {
  await api.getSurahs();
  let done = 0;
  let saved = 0;
  const queue = Array.from({ length: SURAHS }, (_, i) => i + 1);
  const worker = async () => {
    while (queue.length) {
      const n = queue.shift();
      const ayahs = await api.getAyahs(n, lang, reciterId);
      if (ayahs.length) saved++;
      done++;
      onProgress?.(done / SURAHS);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return saved;
}
