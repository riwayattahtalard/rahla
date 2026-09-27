import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { streakReminderPlan } from './path/reminder';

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

const SMART_COPY = {
  en: {
    streak_title: "Don't Break Your Streak!",
    streak_body: (days) => `You are on a ${days}-day spiritual streak. Read a few verses now to keep it alive!`,
    circle_title: "Spiritual Community",
    circle_body: "Your circle is growing! Check in to see how your brothers and sisters are progressing.",
  },
  fr: {
    streak_title: "Ne brisez pas votre série !",
    streak_body: (days) => `Vous avez une série spirituelle de ${days} jours. Lisez quelques versets maintenant pour la maintenir !`,
    circle_title: "Communauté Spirituelle",
    circle_body: "Votre cercle s'agrandit ! Connectez-vous pour voir les progrès des autres membres.",
  }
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
  prayer: (name) => `prayer-${name}`,
  streak: 'smart-streak', // legacy daily reminder, replaced by streakGuard
  streakGuard: 'streak-guard',
  circle: 'smart-circle',
  review: 'learn-review',
};
const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];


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
      Notifications.setNotificationChannelAsync('adhan', {
        name: 'Adhan Reminders',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'adhan.wav', // Only works if adhan.wav is in android/app/src/main/res/raw
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    return true;
  },

  schedulePrayerNotifications: async (prayers, lang = 'en') => {
    await Promise.all(PRAYERS.map(p => Notifications.cancelScheduledNotificationAsync(ID.prayer(p)).catch(() => {})));
    if (!(await getReminderPrefs()).adhan) return;

    const copy = ADHAN_COPY[lang] || ADHAN_COPY.en;
    let count = 0;

    for (const prayer of prayers) {
      // Map names if needed (e.g. if prayer.name is 'Fajr')
      const pName = prayer.name;
      const pAr = prayer.ar || '';

      const [hours, minutes] = prayer.time.split(':').map(Number);

      // Daily trigger: keeps reminding even if the app isn't opened for a few
      // days (times drift slightly until the next refresh from the Home screen).
      await Notifications.scheduleNotificationAsync({
        identifier: ID.prayer(pName),
        content: {
          title: copy.title(pName, pAr),
          body: copy.body(pName),
          // No adhan recording is bundled yet: use the system sound so the
          // reminder is never silent. (Add a licensed adhan file to use it here.)
          sound: 'default',
          data: { prayer: pName },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hours, minute: minutes, channelId: 'adhan' },
      });
      count++;
    }
    
    console.log(`Scheduled ${count} localized notifications in ${lang}`);
  },

  cancelAll: async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
  },

  scheduleSmartReminders: async (journeyData, lang = 'en') => {
    const copy = SMART_COPY[lang] || SMART_COPY.en;

    // The old "daily at 8 PM whatever happens" streak reminder is replaced by
    // scheduleStreakGuard (only when the goal isn't met): remove it from devices.
    await Notifications.cancelScheduledNotificationAsync(ID.streak).catch(() => {});

    // Circle prompt (every 3 days). Without an explicit `type` the old
    // trigger was treated as "deliver now", firing on every Home screen visit.
    await Notifications.scheduleNotificationAsync({
      identifier: ID.circle,
      content: {
        title: copy.circle_title,
        body: copy.circle_body,
        data: { type: 'circle' },
      },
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


