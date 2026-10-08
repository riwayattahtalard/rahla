// "Continue with Google" on the sign-in and sign-up screens: shown only when
// Google sign-in is configured for this build (auth/google.js).
import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import { api } from '../api';
import { googleIdToken, googleSignInEnabled } from '../auth/google';

export default function GoogleButton({ T, t, onAuthed }) {
  const [busy, setBusy] = useState(false);
  if (!googleSignInEnabled) return null;

  const signIn = async () => {
    setBusy(true);
    try {
      const idToken = await googleIdToken();
      if (!idToken) return; // the user closed the account picker
      const res = await api.socialAuth('google', idToken);
      onAuthed(res.access_token, res.refresh_token);
    } catch (e) {
      console.warn('google sign-in failed:', e?.code || e?.status, e?.message);
      // No Google account on the phone: Android has nothing to offer.
      const noAccount = String(e?.message || '').includes('NO_CREDENTIAL');
      Alert.alert(t('login_failed'), e?.status ? e.message : t(noAccount ? 'google_no_account' : 'google_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <View style={styles.orRow}>
        <View style={[styles.line, { backgroundColor: T.hairline }]} />
        <Text style={[styles.or, { color: T.muted }]}>{t('or')}</Text>
        <View style={[styles.line, { backgroundColor: T.hairline }]} />
      </View>
      <Touchable onPress={signIn} disabled={busy} accessibilityRole="button"
        style={[styles.btn, { borderColor: T.hairlineStrong, backgroundColor: T.surface, opacity: busy ? 0.7 : 1 }]}>
        {busy ? <ActivityIndicator color={T.ink} /> : (
          <>
            <Ionicons name="logo-google" size={18} color={T.ink} />
            <Text style={[styles.text, { color: T.ink }]}>{t('continue_with_google')}</Text>
          </>
        )}
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 14 },
  line: { flex: 1, height: 1 },
  or: { fontSize: 12 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingVertical: 14 },
  text: { fontSize: 15, fontWeight: '600' },
});
