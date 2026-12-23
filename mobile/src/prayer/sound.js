// Which sound a prayer reminder plays. Pure (unit-tested);
// notificationService.js applies it.
//
// The adhan files are bundled by the expo-notifications plugin (app.json):
// Android plays the whole adhan from its own notification channel (a
// channel's sound can't change, hence one channel per sound); iOS plays at
// most 30 s of a notification sound, so it gets the first phrase and the full
// adhan is offered when the notification is opened. Fajr has its own adhan
// (with « الصلاة خير من النوم »), so its own files and channel.

export const ADHAN_CHANNEL = 'prayer-adhan';
export const PRAYER_CHANNEL = 'prayer-times';
export const SOUND_CHOICES = ['adhan', 'default'];
export const ADHAN_FILES = { android: 'adhan.mp3', ios: 'adhan_short.wav' };
export const ADHAN_FAJR_CHANNEL = 'prayer-adhan-fajr';
export const ADHAN_FAJR_FILES = { android: 'adhan_fajr.mp3', ios: 'adhan_fajr_short.wav' };

/**
 * { sound, channelId } for a reminder of `kind` ('adhan', 'iftar' — the
 * Maghrib adhan —, 'before', 'jumuah', 'kahf', 'suhoor'); prayer: its key
 * ('fajr'…), which picks the Fajr adhan.
 */
export function reminderSound(kind, choice, os, prayer) {
  if ((kind === 'adhan' || kind === 'iftar') && choice !== 'default') {
    const fajr = kind === 'adhan' && prayer === 'fajr';
    const files = fajr ? ADHAN_FAJR_FILES : ADHAN_FILES;
    return { sound: os === 'ios' ? files.ios : files.android, channelId: fajr ? ADHAN_FAJR_CHANNEL : ADHAN_CHANNEL };
  }
  return { sound: 'default', channelId: PRAYER_CHANNEL };
}

// The "it's time" card is offered while the prayer has just begun: opening an
// old notification hours later should not start an adhan.
export const ADHAN_CARD_MINUTES = 30;

/** Whether a notification for a prayer at `at` (ISO string) still deserves the adhan card. */
export function adhanIsFresh(at, now = new Date()) {
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return false;
  const age = now.getTime() - t;
  return age >= -60000 && age <= ADHAN_CARD_MINUTES * 60000;
}
