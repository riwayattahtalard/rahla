// "Confirm your email": a card on Home while the address isn't verified,
// and the sheet where the 6-digit code from the email is entered.
import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Touchable } from './motion';
import { api } from '../api';

export default function VerifyEmailCard({ T, t, email, onVerified }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(null); // 'verify' | 'send'
  const [message, setMessage] = useState(null); // { ok, text }

  const verify = async () => {
    setBusy('verify');
    setMessage(null);
    try {
      await api.verifyEmail(code.trim());
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setOpen(false);
      onVerified?.();
    } catch (e) {
      setMessage({ ok: false, text: t('verify_code_wrong') });
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy('send');
    setMessage(null);
    try {
      await api.sendVerificationCode();
      setMessage({ ok: true, text: t('verify_code_sent', { email }) });
    } catch (e) {
      setMessage({ ok: false, text: e.message || t('verify_send_failed') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Touchable onPress={() => setOpen(true)} style={[styles.card, { backgroundColor: T.surface, borderColor: T.accent + '55' }]} accessibilityRole="button">
        <View style={[styles.icon, { backgroundColor: T.accent + '22' }]}>
          <Ionicons name="mail-unread-outline" size={20} color={T.accentDeep} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: T.ink }]}>{t('verify_email_title')}</Text>
          <Text style={[styles.body, { color: T.muted }]} numberOfLines={2}>{t('verify_email_body', { email })}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={T.muted} />
      </Touchable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Touchable activeOpacity={1} style={styles.overlay} onPress={() => setOpen(false)}>
          <Touchable activeOpacity={1} onPress={() => {}} style={[styles.sheet, { backgroundColor: T.page, borderColor: T.hairline }]}>
            <Text style={[styles.sheetTitle, { color: T.ink }]}>{t('verify_email_title')}</Text>
            <Text style={[styles.body, { color: T.muted }]}>{t('verify_enter_code', { email })}</Text>
            <TextInput
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              autoFocus
              maxLength={6}
              placeholder="••••••"
              placeholderTextColor={T.muted}
              style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong, backgroundColor: T.surface }]}
              accessibilityLabel={t('verify_code_label')}
            />
            {!!message && <Text style={[styles.message, { color: message.ok ? T.accentDeep : '#C0392B' }]}>{message.text}</Text>}
            <Touchable
              haptic
              disabled={code.length !== 6 || !!busy}
              onPress={verify}
              style={[styles.primary, { backgroundColor: T.accent, opacity: code.length === 6 ? 1 : 0.5 }]}
              accessibilityRole="button"
            >
              {busy === 'verify' ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{t('verify_confirm')}</Text>}
            </Touchable>
            <Touchable disabled={!!busy} onPress={resend} style={styles.secondary} accessibilityRole="button">
              {busy === 'send' ? <ActivityIndicator color={T.accent} /> : <Text style={[styles.secondaryText, { color: T.accentDeep }]}>{t('verify_resend')}</Text>}
            </Touchable>
          </Touchable>
        </Touchable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', paddingTop: 110, paddingHorizontal: 16 },
  sheet: { borderRadius: 22, borderWidth: 1, padding: 20, gap: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 14, paddingVertical: 12, fontSize: 26, letterSpacing: 10, textAlign: 'center', fontWeight: '700' },
  message: { fontSize: 13, textAlign: 'center' },
  primary: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondary: { paddingVertical: 8, alignItems: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '600' },
});
