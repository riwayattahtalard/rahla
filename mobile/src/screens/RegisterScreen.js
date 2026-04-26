import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert, ActivityIndicator } from 'react-native';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import * as SecureStore from 'expo-secure-store';

export default function RegisterScreen({ T, navigation, onAuthed }) {
  const [step, setStep] = useState(1);
  const totalSteps = 3;
  
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Step 2 & 3 State
  const [city, setCity] = useState('');
  const [location, setLocation] = useState(null);
  const [habits, setHabits] = useState({
    morning: true,
    evening: true,
    adhan: true
  });

  const navigateBack = () => {
    if (step > 1) setStep(step - 1);
    else navigation.goBack();
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!fullName || !email || !password) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }
      setStep(2);
    } else if (step < totalSteps) {
      setStep(step + 1);
    } else {
      // Final step: Register
      setLoading(true);
      try {
        const response = await api.register(email, password, fullName);
        
        if (response.access_token) {
          onAuthed(response.access_token);
        } else {
          Alert.alert('Registration Failed', 'Account created but missing session token');
        }
      } catch (error) {
        Alert.alert('Registration Failed', error.message || 'Check your internet connection');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleLocationPress = async () => {
    Alert.alert(
      'Location Service',
      'We need to install expo-location to access your GPS. For now, you can enter your city manually.'
    );
  };

  const toggleHabit = (key) => {
    setHabits(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const calculatePasswordStrength = (pass) => {
    let score = 0;
    if (!pass) return { score: 0, label: 'Enter a password', color: T.hairlineStrong };
    if (pass.length > 5) score++;
    if (pass.length > 8) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[!@#$%^&*]/.test(pass)) score++;

    const labels = [
      { l: 'Too short', c: '#ff4d4d' },
      { l: 'Weak · Add numbers', c: '#ffa500' },
      { l: 'Fair · Use symbols', c: '#ffd700' },
      { l: 'Strong password', c: T.accent },
      { l: 'Excellent · Bismillah', c: T.accentDeep },
    ];
    return { score, ...labels[score] };
  };

  const strength = calculatePasswordStrength(password);

  return (
    <AuthShell T={T}>
      {/* ... header ... */}
      <View style={styles.stepHeader}>
        <TouchableOpacity onPress={navigateBack} style={styles.backBtn}>
           <Ionicons name="arrow-back" size={20} color={T.ink} />
        </TouchableOpacity>
        <View style={styles.progressContainer}>
          {Array.from({ length: totalSteps }).map((_, i) => (
            <View key={i} style={[
              styles.progressBar, 
              { backgroundColor: i < step ? T.accent : T.hairlineStrong }
            ]} />
          ))}
        </View>
        <Text style={[styles.stepText, { color: T.muted }]}>{step}/{totalSteps}</Text>
      </View>

      <Brand T={T} />

      <View style={styles.content}>
        {step === 1 && (
          <View>
            <Text style={[styles.title, { color: T.ink }]}>Create your account</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>Begin a personalized spiritual journey.</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <Field T={T} label="Full Name" placeholder="Amina Yusuf" value={fullName} onChangeText={setFullName} />
            <Field T={T} label="Email" type="email" placeholder="you@example.com" value={email} onChangeText={setEmail} />
            <Field T={T} label="Password" type="password" placeholder="At least 8 characters" 
              value={password} onChangeText={setPassword}
              secureTextEntry={!showPassword}
              trailing={
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              } />

            <View style={styles.passStrength}>
               <View style={styles.strengthBars}>
                  {[1, 2, 3, 4].map(i => (
                    <View 
                      key={i} 
                      style={[
                        styles.strengthBar, 
                        { backgroundColor: i <= strength.score ? strength.c : T.hairlineStrong }
                      ]} 
                    />
                  ))}
               </View>
               <Text style={[styles.strengthText, { color: T.muted }]}>
                 {strength.l}
               </Text>
            </View>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={[styles.title, { color: T.ink }]}>Your location</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>We use this for prayer times and Qibla direction.</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <TouchableOpacity 
              onPress={handleLocationPress}
              style={[styles.locationBtn, { backgroundColor: T.accent }]}
            >
              <Ionicons name="compass" size={16} color="#fff" />
              <Text style={styles.locationBtnText}>Use my current location</Text>
            </TouchableOpacity>

            <View style={styles.orRow}>
              <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
              <Text style={[styles.orText, { color: T.muted }]}>OR</Text>
              <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
            </View>

            <Field T={T} label="City" placeholder="San Francisco" value={city} onChangeText={setCity} />
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={[styles.title, { color: T.ink }]}>Daily habits</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>We'll send gentle reminders for practice.</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <View style={styles.habitsList}>
              {[
                { id: 'morning', l: 'Morning azkar', s: 'After Fajr', on: habits.morning, i: 'sunny' },
                { id: 'evening', l: 'Evening azkar', s: 'Before Maghrib', on: habits.evening, i: 'moon' },
                { id: 'adhan', l: 'Adhan reminders', s: 'All 5 prayers', on: habits.adhan, i: 'notifications' },
              ].map((o, i) => (
                <TouchableOpacity 
                  key={i} 
                  onPress={() => toggleHabit(o.id)}
                  activeOpacity={0.8}
                  style={[styles.habitItem, { backgroundColor: T.surface, borderColor: o.on ? T.accent : T.hairline }]}
                >
                  <View style={[styles.habitIcon, { backgroundColor: T.accent + '20' }]}>
                    <Ionicons name={o.i} size={16} color={T.accentDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.habitLabel, { color: T.ink }]}>{o.l}</Text>
                    <Text style={[styles.habitSub, { color: T.muted }]}>{o.s}</Text>
                  </View>
                  <View style={[styles.switch, { backgroundColor: o.on ? T.accent : T.hairlineStrong }]}>
                    <View style={[styles.switchKnob, { left: o.on ? 18 : 2 }]} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <TouchableOpacity 
          onPress={handleNext} 
          disabled={loading}
          style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={T.page} />
          ) : (
            <Text style={[styles.mainBtnText, { color: T.page }]}>
              {step < totalSteps ? 'CONTINUE' : 'BEGIN · BISMILLAH'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.signinLink}>
          <Text style={[styles.signinText, { color: T.muted }]}>
            Already have an account? <Text style={{ color: T.accentDeep, fontWeight: '600' }}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </View>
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
    marginTop: 4,
    lineHeight: 18,
  },
  passStrength: {
    marginTop: 10,
    paddingHorizontal: 4,
  },
  strengthBars: {
    flexDirection: 'row',
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  strengthText: {
    fontSize: 11,
    marginTop: 6,
  },
  locationBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
  },
  locationBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 12,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  orText: {
    fontSize: 10,
    letterSpacing: 2,
  },
  habitsList: {
    marginTop: 12,
  },
  habitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 14,
  },
  habitIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  habitSub: {
    fontSize: 11,
    marginTop: 1,
  },
  switch: {
    width: 38,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
  },
  switchKnob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
    position: 'absolute',
  },
  mainBtn: {
    width: '100%',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  mainBtnText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  signinLink: {
    marginTop: 24,
    alignItems: 'center',
  },
  signinText: {
    fontSize: 13,
  }
});
