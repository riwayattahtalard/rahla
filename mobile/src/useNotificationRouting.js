// Tapping a notification opens the matching screen (notificationRoutes.js),
// whether the app was running or launched by the tap.
import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { routeForNotification } from './notificationRoutes';

// A response is followed once, even if the navigation remounts.
let handled = null;

export function useNotificationRouting(navigationRef, enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer = null;
    const open = (response) => {
      const request = response?.notification?.request;
      if (!request) return;
      const key = `${request.identifier}@${response.notification.date}`;
      if (key === handled) return;
      handled = key;
      Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
      const route = routeForNotification(request.content?.data);
      if (!route) return;
      // The screens live in the main stack, under 'MainApp' (App.js).
      let tries = 0;
      const go = () => {
        if (navigationRef.isReady()) navigationRef.navigate('MainApp', { screen: route[0], params: route[1] });
        else if (tries++ < 20) timer = setTimeout(go, 150);
      };
      go();
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => { clearTimeout(timer); sub.remove(); };
  }, [navigationRef, enabled]);
}
