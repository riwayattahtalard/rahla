// Reference audio for lessons: play exactly one ayah out of a full-surah file,
// using the per-reciter timestamps already stored for the Quran reader.
import { Audio } from 'expo-av';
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
 * `onDone` fires when the segment ends or playback fails.
 */
export async function playSegment(url, startMs, endMs, { onDone } = {}) {
  // Speech recognition may have left the session in record mode (quiet earpiece on iOS).
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });

  let sound = null;
  let done = false;
  const finish = async () => {
    if (done) return;
    done = true;
    try { await sound?.stopAsync(); await sound?.unloadAsync(); } catch (e) { /* already unloaded */ }
    onDone?.();
  };

  try {
    const created = await Audio.Sound.createAsync(
      { uri: url },
      { shouldPlay: true, positionMillis: Math.max(0, startMs), progressUpdateIntervalMillis: 50 },
      (status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish || (endMs && status.positionMillis >= endMs)) finish();
      },
    );
    sound = created.sound;
  } catch (e) {
    finish();
    throw e;
  }
  return { stop: finish };
}
