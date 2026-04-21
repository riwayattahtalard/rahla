import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const ADHAN_COPY = {
  en: {
    title: (name, ar) => `Time for ${name} (${ar})`,
    body: (name) => `It is now time for ${name} prayer. Tap to open Quarn.`,
  },
  fr: {
    title: (name, ar) => `Heure de ${name} (${ar})`,
    body: (name) => `C'est l'heure de la prière de ${name}. Appuyez pour ouvrir Quarn.`,
  },
  ar: {
    title: (name, ar) => `حان وقت صلاة ${ar}`,
    body: (name) => `أقم الصلاة، حان وقت صلاة ${name}.`,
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
  }
};
