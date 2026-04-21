import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, Alert, ActivityIndicator } from 'react-native';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';

export default function ForgotPasswordScreen({ T, navigation, onComplete }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleRequestToken = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }
    setLoading(true);
    try {
      await api.forgotPassword(email);
      // We still give a general message but we can add a console log for the developer
      Alert.alert('Success', 'If this account exists, you will receive a 6-digit code.');
      setStep(2);
    } catch (error) {
      Alert.alert('Error', 'Unable to process request. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!token || !newPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(token, newPassword);
      setStep(4);
    } catch (error) {
      Alert.alert('Error', error.message);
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
        <TouchableOpacity onPress={navigateBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </TouchableOpacity>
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
          <Text style={[styles.title, { color: T.ink }]}>Forgot password?</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>
            No worries. Enter the email tied to your account and we'll send a reset token.
          </Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

          <Field T={T} label="Email" type="email" placeholder="you@example.com" value={email} onChangeText={setEmail} />

          <TouchableOpacity 
            onPress={handleRequestToken} 
            disabled={loading}
            style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
          >
            {loading ? <ActivityIndicator color={T.page} /> : <Text style={[styles.mainBtnText, { color: T.page }]}>SEND RESET TOKEN</Text>}
          </TouchableOpacity>
        </View>
      )}

      {step === 2 && (
        <View style={styles.content}>
          <Text style={[styles.title, { color: T.ink }]}>Check your inbox</Text>
          <Text style={[styles.subtitle, { color: T.muted }]}>
            Paste the reset token you received at <Text style={{ color: T.ink, fontWeight: '600' }}>{email}</Text>
          </Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

          <Field T={T} label="Reset Token" placeholder="Enter token" value={token} onChangeText={setToken} />

          <TouchableOpacity onPress={() => setStep(3)} style={[styles.mainBtn, { backgroundColor: T.ink }]}>
            <Text style={[styles.mainBtnText, { color: T.page }]}>CONTINUE</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 3 && (
        <View style={styles.content}>
          <View>
            <Text style={[styles.title, { color: T.ink }]}>New password</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>Choose a strong password you haven't used before.</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <Field 
              T={T} 
              label="New Password" 
              type="password" 
              placeholder="••••••••" 
              value={newPassword} 
              onChangeText={setNewPassword}
              secureTextEntry={!showPassword}
              trailing={
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              }
            />
            <Field 
              T={T} 
              label="Confirm Password" 
              type="password" 
              placeholder="••••••••" 
              value={confirmPassword} 
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
            />
          </View>

          <TouchableOpacity 
            onPress={handleResetPassword}
            disabled={loading}
            style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
          >
            {loading ? <ActivityIndicator color={T.page} /> : <Text style={[styles.mainBtnText, { color: T.page }]}>RESET PASSWORD</Text>}
          </TouchableOpacity>
        </View>
      )}

      {step === 4 && (
        <View style={styles.content}>
          <View style={[styles.successCircle, { backgroundColor: T.accent, shadowColor: T.accent }]}>
             <Ionicons name="checkmark" size={36} color="#fff" />
          </View>
          <Text style={[styles.title, { color: T.ink, marginTop: 22 }]}>All done</Text>
          <Ornament color={T.accent} width={80} style={{ marginVertical: 12, alignSelf: 'center', opacity: 0.5 }} />
          <Text style={[styles.subtitle, { color: T.muted }]}>
             Your password has been reset. You can now sign in with your new password.
          </Text>
          <Text style={[styles.arabicText, { color: T.accentDeep }]}>الحَمْدُ لِلَّه</Text>

          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={[styles.mainBtn, { backgroundColor: T.ink, marginTop: 32 }]}>
            <Text style={[styles.mainBtnText, { color: T.page }]}>CONTINUE TO SIGN IN</Text>
          </TouchableOpacity>
        </View>
      )}

      {step < 4 && (
        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.backToLogin}>
           <Text style={[styles.backText, { color: T.muted }]}>
             Remembered it? <Text style={{ color: T.accentDeep, fontWeight: '600' }}>Back to sign in</Text>
           </Text>
        </TouchableOpacity>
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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  }
});
