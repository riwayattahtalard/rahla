// Links into the app. The web build and the phone share one URL scheme
// (src/web/linking.js): https://<server>/circles?join=ABC123 opens the app
// when it is installed (Android App Links, see app.config.js), the web
// version otherwise. rahla://… works on the phone only. Not in kids mode: its
// navigator has none of these screens.
import { Platform } from 'react-native';
import { BACKEND_BASE } from '../config';
import { webLinking } from '../web/linking';

export const APP_SCHEME = 'rahla://';

export const linking = Platform.OS === 'web'
  ? webLinking
  : { ...webLinking, prefixes: [APP_SCHEME, BACKEND_BASE] };

/** A link that opens the circle's join form with its code filled in. */
export const circleInviteLink = (code) => `${BACKEND_BASE}/circles?join=${encodeURIComponent(code)}`;
