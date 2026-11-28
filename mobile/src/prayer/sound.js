// Which sound a prayer reminder plays. Pure (unit-tested);
// notificationService.js applies it.
//
// The adhan files are bundled by the expo-notifications plugin (app.json):
// Android plays the whole adhan from its own notification channel (a
// channel's sound can't change, hence one channel per sound); iOS plays at
// most 30 s of a notification sound, so it gets the first phrase and the full
// adhan is offered when the notification is opened.

export const ADHAN_CHANNEL = 'prayer-adhan';
export const PRAYER_CHANNEL = 'prayer-times';
export const SOUND_CHOICES = ['adhan', 'default'];
export const ADHAN_FILES = { android: 'adhan.mp3', ios: 'adhan_short.wav' };

/** { sound, channelId } for a reminder of `kind` ('adhan', 'iftar' — the Maghrib adhan —, 'before', 'jumuah', 'kahf', 'suhoor'). */
export function reminderSound(kind, choice, os) {
  if ((kind === 'adhan' || kind === 'iftar') && choice !== 'default') {
    return { sound: os === 'ios' ? ADHAN_FILES.ios : ADHAN_FILES.android, channelId: ADHAN_CHANNEL };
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
