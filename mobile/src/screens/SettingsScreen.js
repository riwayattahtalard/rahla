import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, ActivityIndicator, Alert, Modal, FlatList, Switch } from 'react-native';
import KeyboardAware from '../components/KeyboardAware';
import { NotificationService, getReminderPrefs, saveReminderPrefs } from '../notificationService';
import { placeFromCity } from '../prayer/settings';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable, Reveal, ProgressBar } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { getRTLPreference, setRTLLayout } from '../rtl';
import { useAudio } from '../context/AudioContext';
import { downloadQuranText } from '../offlineDownload';

export default function SettingsScreen({ T, navigation, themeKey, setThemeKey, setIsAuthed }) {
  const { lang, changeLanguage, t } = useLanguage();
  const { selectedReciter } = useAudio();

  // Offline reading: the whole Quran text, in the current language.
  const offlineKey = `offlineQuran-${lang}`;
  const [offline, setOffline] = useState({ state: 'idle', progress: 0 }); // idle | busy | done
  useEffect(() => {
    SecureStore.getItemAsync(offlineKey).then((v) => setOffline({ state: v ? 'done' : 'idle', progress: v ? 1 : 0 })).catch(() => {});
  }, [offlineKey]);
  const downloadOffline = async () => {
    setOffline({ state: 'busy', progress: 0 });
    try {
      const saved = await downloadQuranText({
        lang, reciterId: selectedReciter?.id || 1,
        onProgress: (p) => setOffline({ state: 'busy', progress: p }),
      });
      if (saved < 114) throw new Error(`${saved}/114`);
      await SecureStore.setItemAsync(offlineKey, new Date().toISOString());
      setOffline({ state: 'done', progress: 1 });
    } catch (_e) {
      setOffline({ state: 'idle', progress: 0 });
      Alert.alert(t('error'), t('offline_failed'));
    }
  };
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Selection state
  const [countries, setCountries] = useState([]);
  const [cities, setCities] = useState([]);
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [showCityModal, setShowCityModal] = useState(false);
  const [search, setSearch] = useState('');

  const themes = [
    { k: 'rose', color: '#C99A8F' },
    { k: 'neutral', color: '#B88A5C' },
    { k: 'emerald', color: '#1F2B27' },
    { k: 'blue', color: '#6F98A8' },
  ];

  useEffect(() => {
    fetchProfile();
    fetchCountryList();
  }, []);

  const fetchProfile = async () => {
    const profile = await api.getProfile();
    if (profile) {
      setCity(profile.city || '');
      setCountry(profile.country || '');
      if (profile.country) fetchCities(profile.country);
    }
    setLoading(false);
  };

  const fetchCountryList = async () => {
    try {
      const res = await fetch('https://countriesnow.space/api/v0.1/countries');
      const json = await res.json();
      if (!json.error) {
        setCountries(json.data.map(c => c.country));
      }
    } catch (e) {
      console.log('Error fetching countries:', e);
    }
  };

  const fetchCities = async (countryName) => {
    try {
      const res = await fetch('https://countriesnow.space/api/v0.1/countries/cities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ country: countryName })
      });
      const json = await res.json();
      if (!json.error) {
        setCities(json.data);
      }
    } catch (e) {
      console.log('Error fetching cities:', e);
    }
  };

  const handleCountrySelect = (c) => {
    setCountry(c);
    setCity(''); // Reset city when country changes
    fetchCities(c);
    setShowCountryModal(false);
    setSearch('');
  };

  const handleSave = async () => {
    if (!city || !country) {
      Alert.alert(t('selection_required'), t('select_country_city'));
      return;
    }
    setSaving(true);
    const res = await api.updateLocation(city, country);
    setSaving(false);
    if (!res.error) {
      // Prayer times are computed on the phone: turn the city into coordinates too.
      placeFromCity(city, country).catch(() => {});
      Alert.alert(t('success'), t('location_updated'));
    } else if (res.authError) {
      Alert.alert(t('session_expired'), t('relogin_to_update'));
    } else {
      Alert.alert('Error', res.error);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      t('logout'),
      t('logout_confirm'),
      [
        { text: t('cancel'), style: "cancel" },
        { 
          text: t('logout'), 
          style: "destructive",
          onPress: async () => {
            await SecureStore.deleteItemAsync('userToken');
            setIsAuthed(false);
          }
        }
      ]
    );
  };

  // Right-to-left layout for Arabic (beta, applied after a restart).
  const [rtl, setRtl] = useState(false);
  useEffect(() => { getRTLPreference().then(setRtl); }, []);
  const toggleRTL = async (value) => {
    setRtl(value);
    if (await setRTLLayout(value, lang)) Alert.alert(t('restart_needed'), t('restart_needed_body'));
  };

  // Reminder preferences (adhan, morning/evening azkar).
  const [reminders, setReminders] = useState(null);
  useEffect(() => { getReminderPrefs().then(setReminders); }, []);
  const toggleReminder = async (key) => {
    const next = { ...reminders, [key]: !reminders[key] };
    setReminders(next);
    await saveReminderPrefs(next);
    if (!(await NotificationService.requestPermissions())) return;
    if (key === 'adhan') {
      // Prayer reminders are rebuilt from today's times on the Home screen;
      // turning them off cancels them right away.
      if (!next.adhan) await NotificationService.schedulePrayerNotifications([], lang);
    } else {
      await NotificationService.scheduleHabitReminders(lang);
    }
  };

  // Account deletion (required by the App Store / Play Store).
  const [exporting, setExporting] = useState(false);
  // GDPR: download everything we store about the user as a JSON file.
  const exportData = async () => {
    setExporting(true);
    try {
      const data = await api.exportMyData();
      const uri = `${FileSystem.cacheDirectory}quarn-data-${new Date().toISOString().slice(0, 10)}.json`;
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: t('export_data') });
      } else {
        Alert.alert(t('export_data'), t('export_saved'));
      }
    } catch (e) {
      Alert.alert(t('error'), t('export_failed'));
    } finally {
      setExporting(false);
    }
  };

  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await api.deleteAccount(deletePassword);
      if (!res?.ok) {
        setDeleteError(res?.error || t('delete_failed'));
        return;
      }
      setShowDelete(false);
      Alert.alert(t('delete_account'), t('account_deleted'));
      setIsAuthed(false);
    } catch (e) {
      setDeleteError(t('delete_failed'));
    } finally {
      setDeleting(false);
    }
  };

  const renderSelector = (title, data, onSelect, visible, setVisible) => (
    <Modal visible={visible} animationType="fade" transparent={true}>
      <KeyboardAware>
      <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.modalContent, { backgroundColor: T.page }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: T.ink }]}>Select {title}</Text>
            <Touchable onPress={() => { setVisible(false); setSearch(''); }}>
              <Ionicons name="close" size={24} color={T.ink} />
            </Touchable>
          </View>
          <View style={[styles.searchBox, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Ionicons name="search" size={16} color={T.muted} />
            <TextInput 
              placeholder={`Search ${title}...`}
              placeholderTextColor={T.muted}
              value={search}
              onChangeText={setSearch}
              style={[styles.searchInput, { color: T.ink }]}
            />
          </View>
          <FlatList 
            data={data.filter(item => item.toLowerCase().includes(search.toLowerCase()))}
            keyExtractor={(it) => it}
            renderItem={({ item }) => (
              <Touchable 
                onPress={() => onSelect(item)}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <Text style={[styles.listText, { color: T.ink }]}>{item}</Text>
                {(country === item || city === item) && (
                  <Ionicons name="checkmark" size={20} color={T.accent} />
                )}
              </Touchable>
            )}
          />
        </Animated.View>
      </View>
      </KeyboardAware>
    </Modal>
  );

  if (loading) {
    return (
      <Page T={T}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={T.accent} />
        </View>
      </Page>
    );
  }

  return (
    <Page T={T} pad={false} scroll={false}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>{t('control_center')}</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>مركز التحكم</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Section */}
        <Reveal index={0} delay={70} style={styles.section}>
          <Touchable 
            onPress={() => navigation.navigate('Profile')}
            style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, flexDirection: 'row', alignItems: 'center', gap: 16 }]}
          >
            <View style={[styles.profileAvatar, { backgroundColor: T.accent + '20' }]}>
                <Ionicons name="person" size={24} color={T.accent} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={[styles.profileName, { color: T.ink }]}>{t('my_profile')}</Text>
                <Text style={[styles.profileSub, { color: T.muted }]}>{t('my_profile_sub')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={T.muted} />
          </Touchable>
        </Reveal>

        {/* App Configuration Block */}
        <Reveal index={1} delay={70} style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('app_configuration')}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            
            {/* Location */}
            <View style={{ marginBottom: 20 }}>
                <Text style={[styles.innerLabel, { color: T.muted }]}>{t('prayer_location')}</Text>
                <Touchable 
                onPress={() => setShowCountryModal(true)} 
                style={[styles.selectorBtn, { borderColor: T.hairlineStrong, marginBottom: 8 }]}
                >
                <View style={styles.selectorMain}>
                    <Ionicons name="globe-outline" size={18} color={T.muted} />
                    <Text style={[styles.selectorValue, { color: country ? T.ink : T.muted }]}>
                    {country || 'Select Country'}
                    </Text>
                </View>
                <Ionicons name="chevron-down" size={16} color={T.muted} />
                </Touchable>

                <Touchable 
                onPress={() => country ? setShowCityModal(true) : Alert.alert(t('selection_required'), t('select_country_first'))} 
                style={[styles.selectorBtn, { borderColor: T.hairlineStrong, opacity: country ? 1 : 0.5, marginBottom: 12 }]}
                >
                <View style={styles.selectorMain}>
                    <Ionicons name="location-outline" size={18} color={T.muted} />
                    <Text style={[styles.selectorValue, { color: city ? T.ink : T.muted }]}>
                    {city || 'Select City'}
                    </Text>
                </View>
                <Ionicons name="chevron-down" size={16} color={T.muted} />
                </Touchable>

                <Touchable 
                onPress={handleSave} 
                disabled={saving}
                style={[styles.saveBtn, { backgroundColor: T.accent }]}
                >
                {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>{t('update_location')}</Text>}
                </Touchable>
            </View>

            {/* Language */}
            <View style={{ marginBottom: 20, borderTopWidth: 1, borderTopColor: T.hairline, paddingTop: 20 }}>
                <Text style={[styles.innerLabel, { color: T.muted }]}>{t('interface_language')}</Text>
                <View style={styles.langRow}>
                {[
                    { k: 'en', label: 'English' },
                    { k: 'fr', label: 'Français' },
                    { k: 'ar', label: 'العربية' },
                ].map(l => (
                    <Touchable 
                    key={l.k} 
                    onPress={async () => { if (await changeLanguage(l.k)) Alert.alert(t('restart_needed'), t('restart_needed_body')); }} 
                    style={[
                        styles.langItem, 
                        { backgroundColor: lang === l.k ? T.accent : 'transparent', borderColor: T.hairlineStrong }
                    ]}
                    >
                    <Text style={[
                        styles.langText, 
                        { color: lang === l.k ? '#fff' : T.ink, fontWeight: lang === l.k ? '700' : '500' }
                    ]}>
                        {l.label}
                    </Text>
                    </Touchable>
                ))}
                </View>
            </View>

            {/* Theme */}
            <View style={{ borderTopWidth: 1, borderTopColor: T.hairline, paddingTop: 20 }}>
                <Text style={[styles.innerLabel, { color: T.muted }]}>{t('visual_theme')}</Text>
                <View style={styles.themeRow}>
                {themes.map(t => (
                    <Touchable key={t.k} onPress={() => setThemeKey(t.k)} style={styles.themeItem}>
                    <View style={[
                        styles.colorCircle, 
                        { backgroundColor: t.color, borderColor: themeKey === t.k ? T.accent : 'transparent' }
                    ]} />
                    <Text style={[styles.themeName, { color: themeKey === t.k ? T.ink : T.muted, fontWeight: themeKey === t.k ? '600' : '500' }]}>
                        {t.k.charAt(0).toUpperCase() + t.k.slice(1)}
                    </Text>
                    </Touchable>
                ))}
                </View>
            </View>
          </View>
        </Reveal>

        {/* Spiritual Ecosystem */}
        <Reveal index={2} delay={70} style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('spiritual_ecosystem')}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
            {[
              { label: t('spiritual_planner'), icon: 'calendar-outline', to: 'Planner' },
              { label: t('spiritual_journey'), icon: 'trail-sign-outline', to: 'Journey' },
              { label: t('spiritual_circles'), icon: 'people-outline', to: 'Circles' },
              { label: t('monthly_recap'), icon: 'calendar-outline', to: 'MonthlyRecap' },
              { label: t('audio_insights'), icon: 'stats-chart-outline', to: 'AudioStats' },
            ].map((it, i) => (
              <Touchable key={i} onPress={() => it.to && navigation.navigate(it.to)} style={[styles.rowItem, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}>
                <Ionicons name={it.icon} size={20} color={T.accentDeep} />
                <Text style={[styles.rowLabel, { color: T.ink }]}>{it.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </Touchable>
            ))}
          </View>
        </Reveal>

        {/* Arabic right-to-left layout (beta) */}
        {lang === 'ar' && (
          <Reveal index={3} delay={70} style={styles.section}>
            <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
              <View style={styles.rowItem}>
                <Ionicons name="swap-horizontal-outline" size={20} color={T.accentDeep} />
                <Text style={[styles.rowLabel, { color: T.ink }]}>{t('rtl_layout')}</Text>
                <Switch value={rtl} onValueChange={toggleRTL} trackColor={{ true: T.accent, false: T.hairlineStrong }} />
              </View>
            </View>
          </Reveal>
        )}

        {/* Reminders */}
        {reminders && (
          <Reveal index={3} delay={70} style={styles.section}>
            <Text style={[styles.label, { color: T.muted }]}>{t('reminders_caps')}</Text>
            <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
              {[
                { key: 'adhan', label: t('adhan_reminders'), icon: 'notifications-outline' },
                { key: 'morning', label: t('morning_azkar'), icon: 'sunny-outline' },
                { key: 'evening', label: t('evening_azkar'), icon: 'moon-outline' },
              ].map((r, i) => (
                <View key={r.key} style={[styles.rowItem, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}>
                  <Ionicons name={r.icon} size={20} color={T.accentDeep} />
                  <Text style={[styles.rowLabel, { color: T.ink }]}>{r.label}</Text>
                  <Switch
                    value={!!reminders[r.key]}
                    onValueChange={() => toggleReminder(r.key)}
                    trackColor={{ true: T.accent, false: T.hairlineStrong }}
                  />
                </View>
              ))}
            </View>
          </Reveal>
        )}

        {/* Utilities */}
        <Reveal index={3} delay={70} style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('utilities')}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
            {[
              { label: t('prayer_times'), icon: 'time-outline', to: 'Prayers' },
              { label: t('qibla_compass'), icon: 'compass-outline', to: 'Qibla' },
              { label: t('saved_items'), icon: 'heart-outline', to: 'Saved' },
              { label: t('privacy_policy'), icon: 'shield-checkmark-outline', to: 'Privacy' },
            ].map((it, i) => (
              <Touchable key={i} onPress={() => it.to && navigation.navigate(it.to)} style={[styles.rowItem, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}>
                <Ionicons name={it.icon} size={20} color={T.accentDeep} />
                <Text style={[styles.rowLabel, { color: T.ink }]}>{it.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </Touchable>
            ))}
          </View>
        </Reveal>

        {/* Offline reading */}
        <Reveal index={3} delay={70} style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('offline_caps')}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name={offline.state === 'done' ? 'cloud-done-outline' : 'cloud-download-outline'} size={22} color={T.accentDeep} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: T.ink, marginLeft: 0 }]}>{t('offline_title')}</Text>
                <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>
                  {offline.state === 'done' ? t('offline_done') : t('offline_desc')}
                </Text>
              </View>
              {offline.state === 'busy' ? (
                <Text style={{ color: T.accent, fontWeight: '800' }}>{Math.round(offline.progress * 100)}%</Text>
              ) : (
                <Touchable haptic onPress={downloadOffline} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: T.accent }}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{offline.state === 'done' ? t('offline_update') : t('offline_download')}</Text>
                </Touchable>
              )}
            </View>
            {offline.state === 'busy' && (
              <ProgressBar progress={offline.progress} color={T.accent} track={T.hairline} height={6} style={{ marginTop: 12 }} />
            )}
          </View>
        </Reveal>

        <Reveal index={4} delay={70} style={styles.section}>
          <Touchable 
            onPress={handleLogout}
            style={[styles.box, { backgroundColor: T.surface, borderColor: '#ff4d4d', alignItems: 'center', marginTop: 10 }]}
          >
            <Text style={{ color: '#ff4d4d', fontWeight: '700', letterSpacing: 1 }}>{t('sign_out_caps')}</Text>
          </Touchable>
          <Touchable
            disabled={exporting}
            onPress={exportData}
            style={{ alignItems: 'center', paddingVertical: 14, marginTop: 6, flexDirection: 'row', justifyContent: 'center', gap: 8 }}
          >
            {exporting ? <ActivityIndicator size="small" color={T.muted} /> : <Ionicons name="download-outline" size={15} color={T.muted} />}
            <Text style={{ color: T.muted, fontSize: 13, textDecorationLine: 'underline' }}>{t('export_data')}</Text>
          </Touchable>
          <Touchable
            onPress={() => { setDeletePassword(''); setDeleteError(''); setShowDelete(true); }}
            style={{ alignItems: 'center', paddingVertical: 14, marginTop: 6 }}
          >
            <Text style={{ color: T.muted, fontSize: 13, textDecorationLine: 'underline' }}>{t('delete_account')}</Text>
          </Touchable>
        </Reveal>

        <View style={styles.footer}>
          <Text style={[styles.footerAr, { color: T.accentDeep }]}>اللّٰهم تقبّل منّا</Text>
          <Text style={[styles.footerEn, { color: T.muted }]}>Quran · v1.0</Text>
        </View>
      </ScrollView>

      {/* Delete account */}
      <Modal visible={showDelete} animationType="fade" transparent onRequestClose={() => setShowDelete(false)}>
        <KeyboardAware>
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
          <Animated.View entering={SlideInDown.springify().damping(20)} style={[styles.modalContent, { backgroundColor: T.page }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: '#D64545' }]}>{t('delete_account')}</Text>
              <Touchable onPress={() => setShowDelete(false)}>
                <Ionicons name="close" size={24} color={T.ink} />
              </Touchable>
            </View>
            <Text style={{ color: T.ink, fontSize: 14, lineHeight: 21, marginBottom: 18 }}>{t('delete_account_warning')}</Text>
            <Text style={{ color: T.muted, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>{t('confirm_password')}</Text>
            <TextInput
              value={deletePassword}
              onChangeText={setDeletePassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="••••••••"
              placeholderTextColor={T.subtle}
              style={{ borderWidth: 1, borderColor: T.hairlineStrong, borderRadius: 14, padding: 14, color: T.ink, backgroundColor: T.surface }}
            />
            {!!deleteError && <Text style={{ color: '#D64545', marginTop: 10, fontSize: 13 }}>{deleteError}</Text>}
            <Touchable
              disabled={!deletePassword || deleting}
              onPress={confirmDelete}
              style={{ marginTop: 20, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D64545', opacity: !deletePassword || deleting ? 0.5 : 1 }}
            >
              {deleting
                ? <ActivityIndicator color="#fff" />
                : <Text style={{ color: '#fff', fontWeight: '800' }}>{t('delete_forever')}</Text>}
            </Touchable>
          </Animated.View>
        </View>
        </KeyboardAware>
      </Modal>

      {/* Selector Modals */}
      {renderSelector('Country', countries, handleCountrySelect, showCountryModal, setShowCountryModal)}
      {renderSelector('City', cities, (it) => { setCity(it); setShowCityModal(false); setSearch(''); }, showCityModal, setShowCityModal)}

    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 56,
    marginBottom: 10,
  },
  topTitle: {
    fontSize: 28,
    fontFamily: FONTS.serifItalic,
  },
  topArabic: {
    fontSize: 16,
    fontFamily: FONTS.arabic,
    marginTop: -4,
  },
  scroll: {
    paddingBottom: 40,
  },
  section: {
    paddingHorizontal: 22,
    marginTop: 22,
  },
  label: {
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: '600',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  innerLabel: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '700',
    marginBottom: 10,
  },
  box: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
  },
  profileSub: {
    fontSize: 12,
    marginTop: 2,
  },
  selectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  selectorMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectorValue: {
    fontSize: 15,
    fontWeight: '500',
  },
  saveBtn: {
    marginTop: 8,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  saveBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  manualInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  langText: {
    fontSize: 13,
  },
  themeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  themeItem: {
    alignItems: 'center',
    gap: 8,
  },
  colorCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
  },
  themeName: {
    fontSize: 11,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  listItem: {
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  listText: {
    fontSize: 16,
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
  },
  footerAr: {
    fontSize: 18,
    fontFamily: FONTS.arabic,
  },
  footerEn: {
    fontSize: 13,
    marginTop: 6,
    fontFamily: FONTS.serifItalic,
  }
});
