// Sign in with Google on Android (Credential Manager): see
// android/…/GoogleIdModule.kt. Absent elsewhere, or in a build without it.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const native = Platform.OS === 'android' ? requireOptionalNativeModule('GoogleId') : null;

export const googleIdAvailable = !!native;
/** The Google ID token for this web client ID, or null if the user cancels. */
export const signInWithGoogle = (webClientId) => native.signIn(webClientId);
export const signOutOfGoogle = () => (native ? native.signOut() : Promise.resolve(null));
