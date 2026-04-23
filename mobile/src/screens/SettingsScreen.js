import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, Modal, FlatList } from 'react-native';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import * as SecureStore from 'expo-secure-store';
import { useLanguage } from '../context/LanguageContext';

export default function SettingsScreen({ T, navigation, themeKey, setThemeKey, setIsAuthed }) {
  const { lang, changeLanguage, t } = useLanguage();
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
      Alert.alert('Selection Required', 'Please select both a country and a city.');
      return;
    }
    setSaving(true);
    const res = await api.updateLocation(city, country);
    setSaving(false);
    if (!res.error) {
      Alert.alert('Success', 'Your location has been updated.');
    } else if (res.authError) {
      Alert.alert('Session Expired', 'Please log out and log in again to update your settings.');
    } else {
      Alert.alert('Error', res.error);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to sign out?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Logout", 
          style: "destructive",
          onPress: async () => {
            await SecureStore.deleteItemAsync('userToken');
            setIsAuthed(false);
          }
        }
      ]
    );
  };

  const renderSelector = (title, data, onSelect, visible, setVisible) => (
    <Modal visible={visible} animationType="slide" transparent={true}>
      <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.modalContent, { backgroundColor: T.page }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: T.ink }]}>Select {title}</Text>
            <TouchableOpacity onPress={() => { setVisible(false); setSearch(''); }}>
              <Ionicons name="close" size={24} color={T.ink} />
            </TouchableOpacity>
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
              <TouchableOpacity 
                onPress={() => onSelect(item)}
                style={[styles.listItem, { borderBottomColor: T.hairline }]}
              >
                <Text style={[styles.listText, { color: T.ink }]}>{item}</Text>
                {(country === item || city === item) && (
                  <Ionicons name="checkmark" size={20} color={T.accent} />
                )}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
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
    <Page T={T} pad={false}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.topTitle, { color: T.ink }]}>Settings</Text>
          <Text style={[styles.topArabic, { color: T.muted }]}>الإعدادات</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Section */}
        <View style={styles.section}>
          <TouchableOpacity 
            onPress={() => navigation.navigate('Profile')}
            style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, flexDirection: 'row', alignItems: 'center', gap: 16 }]}
          >
            <View style={[styles.profileAvatar, { backgroundColor: T.accent + '20' }]}>
                <Ionicons name="person" size={24} color={T.accent} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={[styles.profileName, { color: T.ink }]}>My Spiritual Profile</Text>
                <Text style={[styles.profileSub, { color: T.muted }]}>View your journey, badges & stats</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={T.muted} />
          </TouchableOpacity>
        </View>

        {/* Location Section */}
        <View style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>PRAYER LOCATION</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            
            <TouchableOpacity 
              onPress={() => setShowCountryModal(true)} 
              style={[styles.selectorBtn, { borderColor: T.hairlineStrong, marginBottom: 12 }]}
            >
              <View style={styles.selectorMain}>
                <Ionicons name="globe-outline" size={18} color={T.muted} />
                <Text style={[styles.selectorValue, { color: country ? T.ink : T.muted }]}>
                  {country || 'Select Country'}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={T.muted} />
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => country ? setShowCityModal(true) : Alert.alert('Selection Required', 'Please select a country first.')} 
              style={[styles.selectorBtn, { borderColor: T.hairlineStrong, opacity: country ? 1 : 0.5, marginBottom: 16 }]}
            >
              <View style={styles.selectorMain}>
                <Ionicons name="location-outline" size={18} color={T.muted} />
                <Text style={[styles.selectorValue, { color: city ? T.ink : T.muted }]}>
                  {city || 'Select City'}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={T.muted} />
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={handleSave} 
              disabled={saving}
              style={[styles.saveBtn, { backgroundColor: T.accent }]}
            >
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Update Location</Text>}
            </TouchableOpacity>
          </View>

          {/* Manual Fallback Section */}
          <View style={{ marginTop: 12, paddingHorizontal: 4 }}>
              <Text style={{ fontSize: 10, color: T.muted, marginBottom: 8 }}>DIFFICULTY FINDING YOUR CITY?</Text>
              <TextInput 
                placeholder="Enter Manually: City, Country"
                placeholderTextColor={T.muted}
                style={[styles.manualInput, { backgroundColor: T.surface, borderColor: T.hairline, color: T.ink }]}
                onChangeText={(val) => {
                    if (val.includes(',')) {
                        const parts = val.split(',');
                        if (parts.length >= 2) {
                            setCity(parts[0].trim());
                            setCountry(parts[1].trim());
                        }
                    }
                }}
              />
          </View>
        </View>

        {/* Language Picker */}
        <View style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>{t('language').toUpperCase()}</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.langRow}>
              {[
                { k: 'en', label: 'English' },
                { k: 'fr', label: 'Français' },
                { k: 'ar', label: 'العربية' },
              ].map(l => (
                <TouchableOpacity 
                  key={l.k} 
                  onPress={() => changeLanguage(l.k)} 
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
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Theme Picker */}
        <View style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>THEME</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <View style={styles.themeRow}>
              {themes.map(t => (
                <TouchableOpacity key={t.k} onPress={() => setThemeKey(t.k)} style={styles.themeItem}>
                  <View style={[
                    styles.colorCircle, 
                    { backgroundColor: t.color, borderColor: themeKey === t.k ? T.accent : 'transparent' }
                  ]} />
                  <Text style={[styles.themeName, { color: themeKey === t.k ? T.ink : T.muted, fontWeight: themeKey === t.k ? '600' : '500' }]}>
                    {t.k.charAt(0).toUpperCase() + t.k.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Spiritual Ecosystem */}
        <View style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>SPIRITUAL ECOSYSTEM</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
            {[
              { label: 'Spiritual Journey', icon: 'trail-sign-outline', to: 'Journey' },
              { label: 'Spiritual Circles', icon: 'people-outline', to: 'Circles' },
              { label: 'Monthly Recap', icon: 'calendar-outline', to: 'MonthlyRecap' },
              { label: 'Audio Insights', icon: 'stats-chart-outline', to: 'AudioStats' },
            ].map((it, i) => (
              <TouchableOpacity key={i} onPress={() => it.to && navigation.navigate(it.to)} style={[styles.rowItem, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}>
                <Ionicons name={it.icon} size={20} color={T.accentDeep} />
                <Text style={[styles.rowLabel, { color: T.ink }]}>{it.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Utilities */}
        <View style={styles.section}>
          <Text style={[styles.label, { color: T.muted }]}>UTILITIES</Text>
          <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline, padding: 0 }]}>
            {[
              { label: 'Prayer Times', icon: 'time-outline', to: 'Prayers' },
              { label: 'Qibla Compass', icon: 'compass-outline', to: 'Qibla' },
              { label: 'Saved Items', icon: 'heart-outline', to: 'Saved' },
              { label: 'About Quarn', icon: 'information-circle-outline' },
            ].map((it, i) => (
              <TouchableOpacity key={i} onPress={() => it.to && navigation.navigate(it.to)} style={[styles.rowItem, i > 0 && { borderTopWidth: 1, borderTopColor: T.hairline }]}>
                <Ionicons name={it.icon} size={20} color={T.accentDeep} />
                <Text style={[styles.rowLabel, { color: T.ink }]}>{it.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={T.muted} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <TouchableOpacity 
            onPress={handleLogout}
            style={[styles.box, { backgroundColor: T.surface, borderColor: '#ff4d4d', alignItems: 'center', marginTop: 10 }]}
          >
            <Text style={{ color: '#ff4d4d', fontWeight: '700', letterSpacing: 1 }}>SIGN OUT</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerAr, { color: T.accentDeep }]}>اللّٰهم تقبّل منّا</Text>
          <Text style={[styles.footerEn, { color: T.muted }]}>Quarn · v1.0</Text>
        </View>
      </ScrollView>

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
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  },
  topArabic: {
    fontSize: 16,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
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
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  footerEn: {
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: 6,
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
  }
});
