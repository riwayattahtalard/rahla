import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const ADHAN_COPY = {
  en: {
    title: (name, ar) => `Time for ${name} (${ar})`,
    body: (name) => `It is now time for ${name} prayer. Tap to open Quran.`,
  },
  fr: {
    title: (name, ar) => `Heure de ${name} (${ar})`,
    body: (name) => `C'est l'heure de la prière de ${name}. Appuyez pour ouvrir Quran.`,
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
    await Notifications.cancelAllScheduledNotificationsAsync();
    
    const copy = ADHAN_COPY[lang] || ADHAN_COPY.en;
    let count = 0;

    for (const prayer of prayers) {
      // Map names if needed (e.g. if prayer.name is 'Fajr')
      const pName = prayer.name;
      const pAr = prayer.ar || '';

      const [hours, minutes] = prayer.time.split(':').map(Number);
      
      const trigger = new Date();
      trigger.setHours(hours);
      trigger.setMinutes(minutes);
      trigger.setSeconds(0);

      if (trigger < new Date()) {
        trigger.setDate(trigger.getDate() + 1);
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: copy.title(pName, pAr),
          body: copy.body(pName),
          sound: Platform.OS === 'ios' ? 'adhan.caf' : 'adhan', // Placeholder for custom sounds
          data: { prayer: pName },
          android: {
            channelId: 'adhan',
          }
        },
        trigger,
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
    const { current_streak } = journeyData;

    // 1. Streak Reminder (Daily at 8 PM)
    const trigger = new Date();
    trigger.setHours(20);
    trigger.setMinutes(0);
    trigger.setSeconds(0);
    
    if (trigger < new Date()) trigger.setDate(trigger.getDate() + 1);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: copy.streak_title,
        body: copy.streak_body(current_streak),
        data: { type: 'streak' },
      },
      trigger,
    });

    // 2. Circle Prompt (Every 3 days)
    await Notifications.scheduleNotificationAsync({
      content: {
        title: copy.circle_title,
        body: copy.circle_body,
        data: { type: 'circle' },
      },
      trigger: {
        seconds: 60 * 60 * 24 * 3, // 3 days
        repeats: true,
      },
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


