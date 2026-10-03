import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Touchable } from '../components/motion';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';

export default function ForgotPasswordScreen({ T, navigation, onComplete }) {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleRequestToken = async () => {
    if (!email) {
      Alert.alert(t('error'), t('enter_email'));
      return;
    }
    setLoading(true);
    try {
      await api.forgotPassword(email);
      // We still give a general message but we can add a console log for the developer
      Alert.alert(t('success'), t('reset_sent'));
      setStep(2);
    } catch (error) {
      Alert.alert(t('error'), t('request_failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!token || !newPassword) {
      Alert.alert(t('error'), t('fill_all_fields'));
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(t('error'), t('passwords_mismatch'));
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(email, token, newPassword);
      setStep(4);
    } catch (error) {
      // 400: wrong, expired or used-up code (5 tries per code).
      Alert.alert(t('error'), error.status === 400 ? t('reset_code_invalid') : t('request_failed'));
    } finally {
      setLoading(false);
    }
  };

  const stepTotal = 4;

  const navigateBack = () => {
    if (step > 1 && step < 4) setStep(step - 1);
    else navigation.goBack();
  };

  return (
    <AuthShell T={T}>
      {/* Header code ... */}
      <View style={styles.stepHeader}>
        <Touchable onPress={navigateBack} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        <View style={styles.progressContainer}>
          {Array.from({ length: stepTotal }).map((_, i) => (
            <View key={i} style={[
              styles.progressBar, 
              { backgroundColor: i < step ? T.accent : T.hairlineStrong }
            ]} />
          ))}
        </View>
        <Text style={[styles.stepText, { color: T.muted }]}>{step}/{stepTotal}</Text>
      </View>

      <Brand T={T} />

      {step === 1 && (
        <View style={styles.content}>
          <Text style={[styles.title, { color: T.ink }]}>{t('forgot_password')}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>
            {t('forgot_sub')}
          </Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

          <Field T={T} label={t('email')} type="email" placeholder="you@example.com" value={email} onChangeText={setEmail} />

          <Touchable 
            onPress={handleRequestToken} 
            disabled={loading}
            style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
          >
            {loading ? <ActivityIndicator color={T.page} /> : <Text style={[styles.mainBtnText, { color: T.page }]}>{t('send_reset_caps')}</Text>}
          </Touchable>
        </View>
      )}

      {step === 2 && (
        <View style={styles.content}>
          <Text style={[styles.title, { color: T.ink }]}>{t('check_inbox')}</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>
            {t('paste_code_at')}<Text style={{ color: T.ink, fontWeight: '600' }}>{email}</Text>
          </Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

          <Field T={T} label={t('reset_code')} type="code" placeholder={t('enter_code')} value={token} onChangeText={setToken} />

          <Touchable onPress={() => setStep(3)} style={[styles.mainBtn, { backgroundColor: T.ink }]}>
            <Text style={[styles.mainBtnText, { color: T.page }]}>{t('continue_caps')}</Text>
          </Touchable>
        </View>
      )}

      {step === 3 && (
        <View style={styles.content}>
          <View>
            <Text style={[styles.title, { color: T.ink }]}>{t('new_password')}</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>{t('new_password_sub')}</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <Field 
              T={T} 
              label={t('new_password')} 
              type="new-password" 
              placeholder="••••••••" 
              value={newPassword} 
              onChangeText={setNewPassword}
              secureTextEntry={!showPassword}
              trailing={
                <Touchable onPress={() => setShowPassword(!showPassword)}>
                  <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                    {showPassword ? t('hide') : t('show')}
                  </Text>
                </Touchable>
              }
            />
            <Field 
              T={T} 
              label={t('confirm_password_label')} 
              type="new-password" 
              placeholder="••••••••" 
              value={confirmPassword} 
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
            />
          </View>

          <Touchable 
            onPress={handleResetPassword}
            disabled={loading}
            style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
          >
            {loading ? <ActivityIndicator color={T.page} /> : <Text style={[styles.mainBtnText, { color: T.page }]}>{t('reset_password_caps')}</Text>}
          </Touchable>
        </View>
      )}

      {step === 4 && (
        <View style={styles.content}>
          <View style={[styles.successCircle, { backgroundColor: T.accent, shadowColor: T.accent }]}>
             <Ionicons name="checkmark" size={36} color="#fff" />
          </View>
          <Text style={[styles.title, { color: T.ink, marginTop: 22 }]}>{t('all_done')}</Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 12, alignSelf: 'center', opacity: 0.5 }} />
          <Text style={[styles.subtitle, { color: T.muted }]}>
             {t('password_reset_done')}
          </Text>
          <Text style={[styles.arabicText, { color: T.accentDeep }]}>الحَمْدُ لِلَّه</Text>

          <Touchable onPress={() => navigation.navigate('Login')} style={[styles.mainBtn, { backgroundColor: T.ink, marginTop: 32 }]}>
            <Text style={[styles.mainBtnText, { color: T.page }]}>{t('continue_sign_in_caps')}</Text>
          </Touchable>
        </View>
      )}

      {step < 4 && (
        <Touchable onPress={() => navigation.navigate('Login')} style={styles.backToLogin}>
           <Text style={[styles.backText, { color: T.muted }]}>
             {t('remembered_it')}<Text style={{ color: T.accentDeep, fontWeight: '600' }}>{t('back_to_sign_in')}</Text>
           </Text>
        </Touchable>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -20,
    marginBottom: 20,
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  progressContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  progressBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  stepText: {
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    marginTop: 22,
  },
  title: {
    textAlign: 'center',
    fontSize: 26,
    fontFamily: FONTS.serifItalic,
  },
  subtitle: {
    textAlign: 'center',
    fontSize: 13,
    marginTop: 6,
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
  },
  otpInput: {
    width: 56,
    height: 64,
    textAlign: 'center',
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 30,
    fontFamily: FONTS.serifItalic,
  },
  timerText: {
    textAlign: 'center',
    marginTop: 18,
    fontSize: 12,
  },
  mainBtn: {
    width: '100%',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  mainBtnText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  backToLogin: {
    marginTop: 22,
    alignItems: 'center',
  },
  backText: {
    fontSize: 13,
  },
  successCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  arabicText: {
    textAlign: 'center',
    fontSize: 16,
    marginTop: 20,
    opacity: 0.85,
    fontFamily: FONTS.arabic,
  }
});
