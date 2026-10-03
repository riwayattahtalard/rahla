// In guest mode, features that keep personal data (the Path, circles,
// bookmarks, journey…) show this invitation instead: what an account brings,
// and the way to create one. Everything else works without an account.
import React from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import { Page } from '../theme';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import RahlaMark from './RahlaMark';

export function GuestInvite({ T, navigation, compact = false }) {
  const { t } = useLanguage();
  const { leaveGuest } = useAuth();
  const content = (
    <View style={[styles.box, compact && styles.compact]}>
      {!compact && <RahlaMark size={64} />}
      <Text style={[styles.title, { color: T.ink }]}>{t('guest_invite_title')}</Text>
      <Text style={[styles.body, { color: T.muted }]}>{t('guest_invite_body')}</Text>
      <Touchable onPress={() => leaveGuest('Register')} style={[styles.primary, { backgroundColor: T.accent }]}>
        <Text style={styles.primaryText}>{t('create_account')}</Text>
      </Touchable>
      <Touchable onPress={() => leaveGuest('Login')} style={styles.secondary}>
        <Text style={{ color: T.accentDeep, fontWeight: '700' }}>{t('have_account_sign_in')}</Text>
      </Touchable>
    </View>
  );
  if (compact) return content;
  return (
    <Page T={T} scroll={false}>
      {/* Back only inside a stack (on a tab there is nowhere to go back to). */}
      {navigation?.getState?.()?.type === 'stack' && navigation.canGoBack() && (
        <Touchable onPress={() => navigation.goBack()} style={styles.back} accessibilityLabel={t('back')} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
      )}
      {content}
    </Page>
  );
}

/** Renders children for signed-in users, the invitation for guests. */
export default function AccountGate({ T, navigation, children }) {
  const { isGuest } = useAuth();
  return isGuest ? <GuestInvite T={T} navigation={navigation} /> : children;
}

/** For an action (bookmark, favourite…) tapped by a guest: explain, offer to sign up. */
export function askForAccount(t, leaveGuest) {
  Alert.alert(t('guest_invite_title'), t('guest_action_body'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('create_account'), onPress: () => leaveGuest('Register') },
  ]);
}

const styles = StyleSheet.create({
  back: { padding: 18 },
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 14 },
  compact: { flex: 0, paddingVertical: 24 },
  title: { fontSize: 24, fontFamily: FONTS.serifItalic, textAlign: 'center', marginTop: 6 },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  primary: { alignSelf: 'stretch', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 10 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  secondary: { paddingVertical: 8 },
});
