import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert, ActivityIndicator } from 'react-native';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import * as SecureStore from 'expo-secure-store';

export default function LoginScreen({ T, navigation, onAuthed }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await api.login(email, password);
      
      if (response.access_token) {
        onAuthed(response.access_token);
      } else {
        Alert.alert('Login Failed', 'Invalid credentials or missing token');
      }
    } catch (error) {
      Alert.alert('Login Failed', error.message || 'Check your internet connection');
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider) => {
    Alert.alert(
      'Social Auth',
      `${provider} login will be available once we configure the Expo Auth Session and client IDs.`
    );
  };

  return (
    <AuthShell T={T}>
      <Brand T={T} />

      <View style={styles.content}>
        <Text style={[styles.title, { color: T.ink }]}>Welcome back</Text>
        <Text style={[styles.subtitle, { color: T.muted }]}>Sign in to continue your journey.</Text>
        
        <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

        <Field 
          T={T} 
          label="Email" 
          type="email" 
          placeholder="you@example.com" 
          value={email} 
          onChangeText={setEmail}
          secureTextEntry={false}
        />
        <Field 
          T={T} 
          label="Password" 
          type="password" 
          placeholder="••••••••" 
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          trailing={
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                {showPassword ? 'Hide' : 'Show'}
              </Text>
            </TouchableOpacity>
          } 
        />

        <View style={styles.row}>
          <TouchableOpacity 
            onPress={() => setRememberMe(!rememberMe)}
            style={styles.checkboxContainer}
          >
             <View style={[
               styles.checkbox, 
               { backgroundColor: rememberMe ? T.accent : 'transparent', borderColor: T.hairlineStrong, borderWidth: rememberMe ? 0 : 1 }
             ]}>
                {rememberMe && <Ionicons name="checkmark" size={12} color="#fff" />}
             </View>
             <Text style={[styles.rememberMe, { color: T.muted }]}>Remember me</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
            <Text style={[styles.forgotBtn, { color: T.accentDeep }]}>Forgot password?</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          onPress={handleLogin} 
          disabled={loading}
          style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={T.page} />
          ) : (
            <Text style={[styles.mainBtnText, { color: T.page }]}>SIGN IN</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
          <Text style={[styles.dividerText, { color: T.muted }]}>OR CONTINUE WITH</Text>
          <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
        </View>

        <View style={styles.socialRow}>
          {['logo-apple', 'logo-google'].map((p, i) => (
            <TouchableOpacity 
              key={p} 
              onPress={() => handleSocialLogin(p.includes('apple') ? 'Apple' : 'Google')}
              style={[styles.socialBtn, { backgroundColor: T.surface, borderColor: T.hairline }]}
            >
              <Ionicons name={p} size={18} color={T.ink} />
              <Text style={[styles.socialBtnText, { color: T.ink }]}>{p.includes('apple') ? 'Apple' : 'Google'}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.signupContainer}>
          <Text style={[styles.signupText, { color: T.muted }]}>
            New to Quarn? <Text style={{ color: T.accentDeep, fontWeight: '600' }}>Create an account</Text>
          </Text>
        </TouchableOpacity>

        <Text style={[styles.bismillah, { color: T.muted }]}>بِسْمِ اللَّهِ نَبْدَأ</Text>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  content: {
    marginTop: 24,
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
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 4,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberMe: {
    fontSize: 12,
  },
  forgotBtn: {
    fontSize: 12,
    fontWeight: '500',
  },
  mainBtn: {
    width: '100%',
    marginTop: 22,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  mainBtnText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 10,
    letterSpacing: 2,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  socialBtnText: {
    fontSize: 12,
    fontWeight: '500',
  },
  signupContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  signupText: {
    fontSize: 13,
  },
  bismillah: {
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
    opacity: 0.7,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  }
});
