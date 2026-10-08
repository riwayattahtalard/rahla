import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Touchable } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import { api, saveTokens } from '../api';
import * as Location from 'expo-location';
import { saveReminderPrefs } from '../notificationService';
import { FONTS } from '../fonts';
import GoogleButton from '../components/GoogleButton';
import LocationPicker, { countryNameForIso, coordsOf } from '../components/LocationPicker';
import { savePlace, placeFromCity } from '../prayer/settings';

export default function RegisterScreen({ T, navigation, onAuthed }) {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);
  const totalSteps = 3;
  
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Step 2 & 3 State
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [locating, setLocating] = useState(false);
  const [gpsCoords, setGpsCoords] = useState(null); // from GPS or from the picked city
  const [habits, setHabits] = useState({
    morning: true,
    evening: true,
    adhan: true
  });

  const navigateBack = () => {
    if (step > 1) setStep(step - 1);
    // Opened first (from guest mode): there is no screen behind, go to sign-in.
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Login');
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!fullName || !email || !password) {
        Alert.alert(t('error'), t('fill_all_fields'));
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

        // api.register throws on any non-2xx response (see api.js `request`),
        // so a resolved call always carries the tokens.
        await saveTokens(response.access_token, response.refresh_token);
        await saveReminderPrefs(habits);
        if (city.trim() && country.trim()) {
          await api.updateLocation(city.trim(), country.trim()).catch(() => {});
          // Prayer times are computed on the phone: store where the user is.
          // (The phone's geocoder is the last resort: it needs the location permission.)
          const coords = gpsCoords || await coordsOf(country.trim(), city.trim());
          if (coords) savePlace({ ...coords, city: city.trim(), country: country.trim() }).catch(() => {});
          else placeFromCity(city.trim(), country.trim()).catch(() => {});
        }
        onAuthed(response.access_token, response.refresh_token);
      } catch (error) {
        // A server answer (duplicate email, weak password, rate limit…) is not
        // a connection problem — show what the server actually said.
        console.warn('register failed:', error?.status, error?.message);
        if (error?.status) {
          Alert.alert(t('registration_failed'), error.message);
        } else {
          Alert.alert(t('registration_failed'), t('check_connection'));
        }
      } finally {
        setLoading(false);
      }
    }
  };

  // Fill city and country from the phone's location (only the names are kept).
  const handleLocationPress = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t('location_denied_title'), t('location_denied_body'));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      if (place) {
        setCity(place.city || place.subregion || place.region || '');
        // Same country names as the picker's list, whatever the phone language.
        setCountry(await countryNameForIso(place.isoCountryCode, place.country || ''));
      }
      // Exact coordinates for prayer times, kept on the phone only.
      setGpsCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch (e) {
      Alert.alert(t('location_denied_title'), t('location_failed'));
    } finally {
      setLocating(false);
    }
  };

  const toggleHabit = (key) => {
    setHabits(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const calculatePasswordStrength = (pass) => {
    let score = 0;
    if (!pass) return { score: 0, label: t('enter_password'), color: T.hairlineStrong };
    if (pass.length > 5) score++;
    if (pass.length > 8) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[!@#$%^&*]/.test(pass)) score++;

    const labels = [
      { l: t('pw_too_short'), c: '#ff4d4d' },
      { l: t('pw_weak'), c: '#ffa500' },
      { l: t('pw_fair'), c: '#ffd700' },
      { l: t('pw_strong'), c: T.accent },
      { l: t('pw_excellent'), c: T.accentDeep },
    ];
    return { score, ...labels[score] };
  };

  const strength = calculatePasswordStrength(password);

  return (
    <AuthShell T={T}>
      {/* ... header ... */}
      <View style={styles.stepHeader}>
        <Touchable onPress={navigateBack} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
           <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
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
            <Text style={[styles.title, { color: T.ink }]}>{t('create_your_account')}</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>{t('create_account_sub')}</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <Field T={T} label={t('full_name')} type="name" placeholder="Amina Yusuf" value={fullName} onChangeText={setFullName} />
            <Field T={T} label={t('email')} type="email" placeholder="you@example.com" value={email} onChangeText={setEmail} />
            <Field T={T} label={t('password')} type="new-password" placeholder={t('at_least_8')} 
              value={password} onChangeText={setPassword}
              secureTextEntry={!showPassword}
              trailing={
                <Touchable onPress={() => setShowPassword(!showPassword)}>
                  <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                    {showPassword ? t('hide') : t('show')}
                  </Text>
                </Touchable>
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
            <Text style={[styles.title, { color: T.ink }]}>{t('your_location')}</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>{t('your_location_sub')}</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <Touchable 
              onPress={handleLocationPress}
              disabled={locating}
              style={[styles.locationBtn, { backgroundColor: T.accent }]}
            >
              {locating ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="compass" size={16} color="#fff" />}
              <Text style={styles.locationBtnText}>{t('use_my_location')}</Text>
            </Touchable>

            <View style={styles.orRow}>
              <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
              <Text style={[styles.orText, { color: T.muted }]}>{t('or_caps')}</Text>
              <View style={[styles.divider, { backgroundColor: T.hairlineStrong }]} />
            </View>

            <LocationPicker
              T={T}
              t={t}
              country={country}
              city={city}
              onChange={(next) => {
                setCountry(next.country);
                setCity(next.city);
                // a picked city replaces the GPS position (typed text has no coordinates)
                setGpsCoords(next.coords);
              }}
            />
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={[styles.title, { color: T.ink }]}>{t('daily_habits')}</Text>
            <Text style={[styles.subtitle, { color: T.muted }]}>{t('daily_habits_sub')}</Text>
            <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

            <View style={styles.habitsList}>
              {[
                { id: 'morning', l: t('morning_azkar'), s: t('after_fajr'), on: habits.morning, i: 'sunny' },
                { id: 'evening', l: t('evening_azkar'), s: t('before_maghrib'), on: habits.evening, i: 'moon' },
                { id: 'adhan', l: t('adhan_reminders'), s: t('all_5_prayers'), on: habits.adhan, i: 'notifications' },
              ].map((o, i) => (
                <Touchable 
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
                </Touchable>
              ))}
            </View>
          </View>
        )}

        <Touchable 
          onPress={handleNext} 
          disabled={loading}
          style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={T.page} />
          ) : (
            <Text style={[styles.mainBtnText, { color: T.page }]}>
              {step < totalSteps ? t('continue_caps') : t('begin_bismillah')}
            </Text>
          )}
        </Touchable>

        {step === 1 && <GoogleButton T={T} t={t} onAuthed={onAuthed} />}

        <Touchable onPress={() => navigation.navigate('Login')} style={styles.signinLink}>
          <Text style={[styles.signinText, { color: T.muted }]}>
            {t('have_account')}<Text style={{ color: T.accentDeep, fontWeight: '600' }}>{t('sign_in')}</Text>
          </Text>
        </Touchable>
        <Touchable onPress={() => navigation.navigate('Privacy')} style={{ alignItems: 'center', paddingVertical: 6 }}>
          <Text style={{ color: T.subtle, fontSize: 12, textDecorationLine: 'underline' }}>{t('privacy_policy')}</Text>
        </Touchable>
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
    fontFamily: FONTS.serifItalic,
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
