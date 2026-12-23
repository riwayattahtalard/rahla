import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { streakReminderPlan } from './path/reminder';
import { prayerSchedule, OBLIGATORY, DEFAULT_PRAYER_PREFS } from './prayer/schedule';
import { getPlace, getPrayerSettings } from './prayer/settings';
import { reminderSound, ADHAN_CHANNEL, PRAYER_CHANNEL, ADHAN_FILES, ADHAN_FAJR_CHANNEL, ADHAN_FAJR_FILES } from './prayer/sound';

// Which reminders the user wants (chosen at sign-up, editable in Settings):
// azkar, the prayers (each one can be silenced), a reminder N minutes before,
// Jumu'a and Al-Kahf on Friday, and the sound at prayer time ('adhan' or
// 'default', see prayer/sound.js).
const PREFS_KEY = 'reminderPrefs';

/** False on the web (notificationService.web.js), where reminders can't be scheduled. */
export const remindersAvailable = true;
const DEFAULT_PREFS = { morning: true, evening: true, adhan: true, sound: 'adhan', ...DEFAULT_PRAYER_PREFS };

export async function getReminderPrefs() {
  try {
    const raw = await SecureStore.getItemAsync(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch (e) {
    return DEFAULT_PREFS;
  }
}

export async function saveReminderPrefs(prefs) {
  await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFS, ...prefs }));
}

// [title, body, the reader's title when the reminder is tapped]
const HABIT_COPY = {
  en: { morning: ['Morning azkar ☀️', 'Start your day with the morning remembrance.', 'Morning'], evening: ['Evening azkar 🌙', 'Time for the evening remembrance.', 'Evening'] },
  fr: { morning: ['Azkar du matin ☀️', 'Commencez la journée par les évocations du matin.', 'Matin'], evening: ['Azkar du soir 🌙', "C'est l'heure des évocations du soir.", 'Soir'] },
  ar: { morning: ['أذكار الصباح ☀️', 'ابدأ يومك بأذكار الصباح.', 'أذكار الصباح'], evening: ['أذكار المساء 🌙', 'حان وقت أذكار المساء.', 'أذكار المساء'] },
};
const HABIT_TIMES = { morning: [6, 45], evening: [17, 30] };

// One copy per kind of prayer reminder (see prayer/schedule.js).
const ADHAN_COPY = {
  en: {
    adhan: (p) => [`Time for ${p.en} (${p.ar})`, `It is now time for ${p.en} prayer. Tap to open Rahla.`],
    before: (p) => [`${p.en} in ${p.minutes} min`, 'Get ready for the prayer.'],
    jumuah: () => ["Jumu'ah today 🕌", 'In an hour. Ghusl, perfume, and go early.'],
    kahf: () => ['Surat Al-Kahf 📖', "It's Friday: a light between the two Fridays. Tap to read it."],
    suhoor: (p) => [`Suhoor ends in ${p.minutes} min 🌙`, 'Eat and drink before Fajr: there is blessing in the suhoor.'],
    iftar: (p) => [`Iftar time 🌙 · Ramadan ${p.ramadanDay}`, p.oddNight
      ? `Break your fast. Tonight is night ${p.oddNight}: seek Laylat al-Qadr.`
      : 'Break your fast, may Allah accept it. Tap for the dua.'],
  },
  fr: {
    adhan: (p) => [`Heure de ${p.en} (${p.ar})`, `C'est l'heure de la prière de ${p.en}. Appuyez pour ouvrir Rahla.`],
    before: (p) => [`${p.en} dans ${p.minutes} min`, 'Préparez-vous pour la prière.'],
    jumuah: () => ["Jumu'a aujourd'hui 🕌", 'Dans une heure. Ghusl, parfum, et partez tôt.'],
    kahf: () => ['Sourate Al-Kahf 📖', "C'est vendredi : une lumière entre les deux vendredis. Touchez pour la lire."],
    suhoor: (p) => [`Fin du suhoor dans ${p.minutes} min 🌙`, 'Mangez et buvez avant Fajr : il y a une bénédiction dans le suhoor.'],
    iftar: (p) => [`C'est l'heure de l'iftar 🌙 · ${p.ramadanDay}e jour`, p.oddNight
      ? `Rompez votre jeûne. Cette nuit est la ${p.oddNight}e : recherchez Laylat al-Qadr.`
      : "Rompez votre jeûne, qu'Allah l'accepte. Touchez pour l'invocation."],
  },
  ar: {
    adhan: (p) => [`حان وقت صلاة ${p.ar}`, `أقم الصلاة، حان وقت صلاة ${p.ar}.`],
    before: (p) => [`صلاة ${p.ar} بعد ${p.minutes} دقيقة`, 'استعدّ للصلاة.'],
    jumuah: () => ['الجمعة اليوم 🕌', 'بعد ساعة. اغتسل وتطيّب وبكّر.'],
    kahf: () => ['سورة الكهف 📖', 'إنها الجمعة: نورٌ ما بين الجمعتين. اضغط لقراءتها.'],
    suhoor: (p) => [`ينتهي السحور بعد ${p.minutes} دقيقة 🌙`, 'تسحّروا فإنّ في السحور بركة.'],
    iftar: (p) => [`حان وقت الإفطار 🌙 · ${p.ramadanDay} رمضان`, p.oddNight
      ? `أفطر على بركة الله. الليلة ليلة ${p.oddNight}: تحرَّ ليلة القدر.`
      : 'أفطر على بركة الله، تقبّل الله صيامك. اضغط لقراءة الدعاء.'],
  },
};

const CIRCLE_COPY = {
  en: ['Your circle 🤝', 'See how your circle is doing this week, and encourage each other.'],
  fr: ['Votre cercle 🤝', 'Voyez où en est votre cercle cette semaine, et encouragez-vous.'],
  ar: ['حلقتك 🤝', 'اطّلع على تقدّم حلقتك هذا الأسبوع، وتشجّعوا معًا.'],
};

const STREAK_COPY = {
  en: {
    danger: ['Your streak is in danger 🔥', (n, left) => `${n} days in a row! ${left} XP left to reach today's goal — one short session is enough.`],
    goal: ['Your daily goal is waiting ✨', (n, left) => `${left} XP to go today. A few verses and your streak begins.`],
  },
  fr: {
    danger: ['Ta série est en danger 🔥', (n, left) => `${n} jours d'affilée ! Encore ${left} XP pour l'objectif du jour — une courte séance suffit.`],
    goal: ["Ton objectif du jour t'attend ✨", (n, left) => `Encore ${left} XP aujourd'hui. Quelques versets et ta série commence.`],
  },
  ar: {
    danger: ['سلسلتك في خطر 🔥', (n, left) => `${n} أيام متتالية! بقي ${left} نقطة لهدف اليوم — جلسة قصيرة تكفي.`],
    goal: ['هدفك اليومي بانتظارك ✨', (n, left) => `بقي ${left} نقطة اليوم. آيات قليلة وتبدأ سلسلتك.`],
  },
};

const REVIEW_COPY = {
  en: { title: 'Time to review 📖', body: (n) => `${n > 1 ? `${n} verses are` : 'A verse is'} waiting for review. A few minutes keep them in your heart.` },
  fr: { title: 'C\'est l\'heure de réviser 📖', body: (n) => `${n > 1 ? `${n} versets vous attendent` : 'Un verset vous attend'}. Quelques minutes suffisent pour les ancrer.` },
  ar: { title: 'حان وقت المراجعة 📖', body: (n) => `لديك ${n} آيات للمراجعة. دقائق قليلة تثبّتها في قلبك.` },
};

// Stable identifiers: scheduling again with the same id replaces the previous
// notification, so each kind of reminder can be refreshed without wiping the
// others (the old code cancelled *everything* whenever prayers were rescheduled).
const ID = {
  prayer: (name) => `prayer-${name}`, // legacy daily reminders (one per prayer, fixed time)
  streak: 'smart-streak', // legacy daily reminder, replaced by streakGuard
  streakGuard: 'streak-guard',
  circle: 'smart-circle',
  review: 'learn-review',
};
const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

// Android channels of the prayer reminders: the system sound, and the adhan.
// The very first channel ('adhan') was created with a sound file that was
// never bundled; a channel's sound can't change, so it is deleted.
async function ensurePrayerChannels() {
  if (Platform.OS !== 'android') return;
  const common = {
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  };
  await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL, { ...common, name: 'Prayer times', sound: 'default' }).catch(() => {});
  await Notifications.setNotificationChannelAsync(ADHAN_CHANNEL, { ...common, name: 'Adhan', sound: ADHAN_FILES.android }).catch(() => {});
  await Notifications.setNotificationChannelAsync(ADHAN_FAJR_CHANNEL, { ...common, name: 'Adhan (Fajr)', sound: ADHAN_FAJR_FILES.android }).catch(() => {});
  Notifications.deleteNotificationChannelAsync('adhan').catch(() => {});
}


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NotificationService = {
  requestPermissions: async () => {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') return false;

    await ensurePrayerChannels();
    return true;
  },

  /** Removes every prayer reminder (the dated ones and the old daily ones). */
  cancelPrayerNotifications: async () => {
    const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
    const ids = new Set([...PRAYERS.map(ID.prayer), ...pending.map((n) => n.identifier).filter((id) => id.startsWith('prayer-'))]);
    await Promise.all([...ids].map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  },

  /**
   * One dated reminder per prayer for the next days (prayer/schedule.js), each
   * computed for its own date: no drift, right across clock changes. Called
   * whenever the app shows prayer times, so the window keeps moving forward.
   */
  schedulePrayerNotifications: async (place, settings, lang = 'en') => {
    await NotificationService.cancelPrayerNotifications();
    const prefs = await getReminderPrefs();
    if (!place || !(prefs.adhan || prefs.jumuah || prefs.kahf || prefs.ramadan)) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    // Permission may date from before the adhan channel existed.
    await ensurePrayerChannels();

    const copy = ADHAN_COPY[lang] || ADHAN_COPY.en;
    // Prayer reminders off: every prayer silenced (Friday's reminders have their own switches).
    const prayers = prefs.adhan ? prefs.prayers : Object.fromEntries(OBLIGATORY.map((k) => [k, false]));
    const plan = prayerSchedule(place, settings, new Date(), undefined, {
      prayers, before: prefs.adhan ? prefs.before : 0, jumuah: prefs.jumuah, kahf: prefs.kahf,
      ramadan: prefs.ramadan, suhoorBefore: prefs.suhoorBefore,
    });
    for (const p of plan) {
      const [title, body] = copy[p.kind](p);
      // Iftar plays the adhan of Maghrib, unless the user silenced that prayer.
      const { sound, channelId } = reminderSound(p.quiet ? 'before' : p.kind, prefs.sound, Platform.OS, p.key);
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title,
          body,
          sound,
          data: { type: p.kind === 'adhan' ? 'prayer' : p.kind, prayer: p.key, at: p.at.toISOString() },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId },
      }).catch(() => {});
    }
  },

  /** Rebuilds the prayer reminders for the saved place (after a change in Settings). */
  refreshPrayerReminders: async (lang = 'en') => {
    const place = await getPlace();
    const settings = await getPrayerSettings(place);
    await NotificationService.schedulePrayerNotifications(place, settings, lang);
  },

  cancelAll: async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
  },

  /** A gentle look-in every 3 days, only for members of a circle. */
  scheduleCircleReminder: async (circleCount, lang = 'en') => {
    // The old "daily at 8 PM whatever happens" streak reminder is replaced by
    // scheduleStreakGuard (only when the goal isn't met): remove it from devices.
    await Notifications.cancelScheduledNotificationAsync(ID.streak).catch(() => {});
    await Notifications.cancelScheduledNotificationAsync(ID.circle).catch(() => {});
    if (!circleCount) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const [title, body] = CIRCLE_COPY[lang] || CIRCLE_COPY.en;
    await Notifications.scheduleNotificationAsync({
      identifier: ID.circle,
      content: { title, body, data: { type: 'circle' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 60 * 60 * 24 * 3,
        repeats: true,
      },
    });
  },

  /**
   * "Streak in danger": one reminder in the evening while today's goal isn't met
   * (see path/reminder.js). Refreshed whenever progress is loaded.
   */
  scheduleStreakGuard: async (progress, lang = 'en') => {
    await Notifications.cancelScheduledNotificationAsync(ID.streakGuard).catch(() => {});
    const plan = streakReminderPlan(progress);
    if (!plan) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const copy = (STREAK_COPY[lang] || STREAK_COPY.en)[plan.kind];
    const metToday = progress.today_xp >= progress.daily_goal;
    const left = metToday ? progress.daily_goal : progress.daily_goal - progress.today_xp;
    await Notifications.scheduleNotificationAsync({
      identifier: ID.streakGuard,
      content: { title: copy[0], body: copy[1](progress.streak.current, left), data: { type: 'streak' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: plan.when },
    });
  },

  /**
   * Parents: every Sunday at 18:00, an invitation to look at the children's
   * week in the Kids space (the numbers are shown there, always up to date).
   */
  scheduleKidsWeekly: async (kids, lang = 'en') => {
    await Notifications.cancelScheduledNotificationAsync('kids-weekly').catch(() => {});
    if (!kids?.length) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const names = kids.map((k) => k.name).join(', ');
    const copy = {
      en: ["Your children's week 🌟", `See what ${names} learned this week in the Kids space.`],
      fr: ['La semaine de vos enfants 🌟', `Découvrez ce que ${names} a appris cette semaine dans l'Espace enfants.`],
      ar: ['أسبوع أطفالك 🌟', `اطّلع على ما تعلّمه ${names} هذا الأسبوع في ركن الأطفال.`],
    }[lang] || null;
    const [title, body] = copy || ["Your children's week 🌟", `See what ${names} learned this week.`];
    await Notifications.scheduleNotificationAsync({
      identifier: 'kids-weekly',
      content: { title, body, data: { type: 'kids' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 18, minute: 0 },
    });
  },

  /** Daily evening reminder while a khatm plan is active and unfinished. */
  scheduleKhatmReminder: async (status, lang = 'en') => {
    await Notifications.cancelScheduledNotificationAsync('khatm-daily').catch(() => {});
    if (!status?.plan || status.plan.completed_at) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const left = status.plan.days - (status.done_count || 0);
    const copy = {
      en: ['Your khatm portion 📖', `${left} portion${left > 1 ? 's' : ''} left. A few pages today keep you on track.`],
      fr: ['Votre part du khatm 📖', `Encore ${left} part${left > 1 ? 's' : ''}. Quelques pages aujourd'hui suffisent.`],
      ar: ['وِردك من الختمة 📖', `بقي ${left} من الأوراد. صفحات قليلة اليوم تكفي.`],
    }[lang] || null;
    const [title, body] = copy || ['Your khatm portion 📖', `${left} portions left.`];
    await Notifications.scheduleNotificationAsync({
      identifier: 'khatm-daily',
      content: { title, body, data: { type: 'khatm' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 20, minute: 30 },
    });
  },

  /** Daily morning/evening azkar reminders, following the saved preferences. */
  scheduleHabitReminders: async (lang = 'en') => {
    const prefs = await getReminderPrefs();
    const copy = HABIT_COPY[lang] || HABIT_COPY.en;
    for (const kind of ['morning', 'evening']) {
      const id = `habit-${kind}`;
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
      if (!prefs[kind]) continue;
      const [hour, minute] = HABIT_TIMES[kind];
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title: copy[kind][0], body: copy[kind][1], data: { type: 'azkar', id: kind, title: copy[kind][2] } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
      });
    }
  },

  /**
   * Reminds the student when verses become due for review. `dueCount` > 0 means
   * reviews are already waiting (remind this evening if not done); otherwise
   * `nextDueAt` is when the next one comes due. Quiet hours (22:00–08:00) are
   * pushed to 08:00.
   */
  scheduleReviewReminder: async ({ dueCount = 0, nextDueAt = null }, lang = 'en') => {
    await Notifications.cancelScheduledNotificationAsync(ID.review).catch(() => {});
    const now = new Date();
    let when;
    let count = dueCount;
    if (dueCount > 0) {
      when = new Date(now);
      when.setHours(19, 0, 0, 0);
      if (when <= now) when = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    } else if (nextDueAt) {
      when = new Date(nextDueAt);
      count = 1;
    } else {
      return;
    }
    if (when.getHours() >= 22) { when.setDate(when.getDate() + 1); when.setHours(8, 0, 0, 0); }
    else if (when.getHours() < 8) { when.setHours(8, 0, 0, 0); }
    if (when <= now) when = new Date(now.getTime() + 60 * 1000);

    const copy = REVIEW_COPY[lang] || REVIEW_COPY.en;
    await Notifications.scheduleNotificationAsync({
      identifier: ID.review,
      content: { title: copy.title, body: copy.body(count), data: { type: 'review' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  },

  notifyBadgeEarned: async (badgeName, lang = 'en') => {
    const titles = {
      en: "New Milestone Reached! 🏅",
      fr: "Nouveau jalon atteint ! 🏅",
      ar: "تم تحقيق إنجاز جديد! 🏅"
    };
    const bodies = {
      en: `Congratulations! You've earned the "${badgeName}" badge.`,
      fr: `Félicitations ! Vous avez obtenu le badge "${badgeName}".`,
      ar: `تهانينا! لقد حصلت على وسام "${badgeName}".`
    };

    await Notifications.scheduleNotificationAsync({
      content: {
        title: titles[lang] || titles.en,
        body: bodies[lang] || bodies.en,
        data: { type: 'badge' },
      },
      trigger: null, // Immediate
    });
  }
};


