import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { streakReminderPlan } from './path/reminder';
import { prayerSchedule } from './prayer/schedule';

// Which reminders the user wants (chosen at sign-up, editable in Settings).
const PREFS_KEY = 'reminderPrefs';
const DEFAULT_PREFS = { morning: true, evening: true, adhan: true };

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

const HABIT_COPY = {
  en: { morning: ['Morning azkar ☀️', 'Start your day with the morning remembrance.'], evening: ['Evening azkar 🌙', 'Time for the evening remembrance.'] },
  fr: { morning: ['Azkar du matin ☀️', 'Commencez la journée par les évocations du matin.'], evening: ['Azkar du soir 🌙', "C'est l'heure des évocations du soir."] },
  ar: { morning: ['أذكار الصباح ☀️', 'ابدأ يومك بأذكار الصباح.'], evening: ['أذكار المساء 🌙', 'حان وقت أذكار المساء.'] },
};
const HABIT_TIMES = { morning: [6, 45], evening: [17, 30] };

const ADHAN_COPY = {
  en: {
    title: (name, ar) => `Time for ${name} (${ar})`,
    body: (name) => `It is now time for ${name} prayer. Tap to open Rahla.`,
  },
  fr: {
    title: (name, ar) => `Heure de ${name} (${ar})`,
    body: (name) => `C'est l'heure de la prière de ${name}. Appuyez pour ouvrir Rahla.`,
  },
  ar: {
    title: (name, ar) => `حان وقت صلاة ${ar}`,
    body: (name) => `أقم الصلاة، حان وقت صلاة ${name}.`,
  }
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
// Android channel of the prayer reminders. The first one ('adhan') was created
// with a sound file that was never bundled; a channel's sound can't change, so
// it is replaced (and deleted) rather than reused.
const PRAYER_CHANNEL = 'prayer-times';


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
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

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(PRAYER_CHANNEL, {
        name: 'Prayer times',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
      }).catch(() => {});
      Notifications.deleteNotificationChannelAsync('adhan').catch(() => {});
    }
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
    if (!place || !(await getReminderPrefs()).adhan) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;

    const copy = ADHAN_COPY[lang] || ADHAN_COPY.en;
    for (const p of prayerSchedule(place, settings)) {
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title: copy.title(p.en, p.ar),
          body: copy.body(p.en),
          // No adhan recording is bundled yet: the system sound, never silent.
          sound: 'default',
          data: { type: 'prayer', prayer: p.key },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: PRAYER_CHANNEL },
      }).catch(() => {});
    }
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
        content: { title: copy[kind][0], body: copy[kind][1], data: { type: 'azkar', id: kind } },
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


