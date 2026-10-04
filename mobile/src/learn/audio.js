// Reference audio for lessons: play exactly one ayah out of a full-surah file,
// using the per-reciter timestamps already stored for the Quran reader.
import { playClip, setPlaybackMode } from '../audio/player';
import { api } from '../api';

/** Full-surah audio URL for a reciter (same rules as the Quran reader). */
export async function resolveSurahAudioUrl(surah, reciter) {
  if (reciter?.audio_url_template) {
    const url = reciter.audio_url_template;
    return url.includes('qdc')
      ? url.replace('{surah}', String(surah))
      : url.replace('{surah}', String(surah).padStart(3, '0'));
  }
  const metadata = await api.getAudioMetadata('surah', surah, reciter?.id);
  if (metadata?.file_url) return metadata.file_url;
  return `https://download.quranicaudio.com/quran/mishari_al_afasy/${String(surah).padStart(3, '0')}.mp3`;
}

/** Offset (ms) between the stored timestamps and this reciter's audio file. */
export function reciterOffset(surah, reciter) {
  if (surah === 1 && reciter?.id === 4) return 0; // Sudais Al-Fatiha is pre-calibrated
  return surah === 1 ? (reciter?.audio_offset_ms_s1 || 0) : (reciter?.audio_offset_ms_sn || 0);
}

/**
 * Plays [startMs, endMs] of a surah file. Returns a controller with stop().
 * `onDone` fires when the segment ends, is stopped, or can't be played.
 */
export async function playSegment(url, startMs, endMs, { onDone } = {}) {
  // Speech recognition may have left the session in record mode (quiet earpiece on iOS).
  await setPlaybackMode();
  return playClip(url, { startMs: Math.max(0, startMs), endMs, onEnd: () => onDone?.() });
}
