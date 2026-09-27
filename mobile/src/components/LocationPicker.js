// Country + city pickers (searchable lists), shared by sign-up and Settings.
// Lists come from our API (/geo, embedded data; cached for offline use). If
// they can't load, the pickers turn into plain text fields: never stuck.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, FlatList, TextInput, ActivityIndicator, Alert } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Touchable } from './motion';
import KeyboardAware from './KeyboardAware';
import { api } from '../api';

// [{ name, iso2 }], loaded once per app session.
let countriesPromise = null;
function loadCountryList() {
  if (!countriesPromise) {
    countriesPromise = api.getCountries().then((list) => {
      if (!Array.isArray(list) || !list.length) { countriesPromise = null; throw new Error('no countries'); }
      return list;
    });
  }
  return countriesPromise;
}
const loadCountries = () => loadCountryList().then((list) => list.map((c) => c.name));

/**
 * The GPS geocoder names countries in the phone's language ("Tunisie"); the
 * lists are in English. Maps an ISO code (TN) to the list's name (Tunisia).
 */
export async function countryNameForIso(iso2, fallback = '') {
  try {
    const list = await loadCountryList();
    return list.find((c) => c.iso2 === iso2?.toUpperCase())?.name || fallback;
  } catch (_e) {
    return fallback;
  }
}

// [{ name, lat, lon }] — the coordinates feed prayer times directly.
async function loadCities(country) {
  const list = await api.getCities(country);
  if (!Array.isArray(list)) throw new Error('unknown country');
  return list;
}

/** Coordinates of a city from our lists, or null (unknown / offline). */
export async function coordsOf(country, city) {
  if (!country || !city) return null;
  try {
    const found = (await loadCities(country)).find((c) => c.name.toLowerCase() === city.trim().toLowerCase());
    return found ? { latitude: found.lat, longitude: found.lon } : null;
  } catch (_e) {
    return null;
  }
}

export default function LocationPicker({ T, t, country, city, onChange }) {
  const [countries, setCountries] = useState([]);
  const [cities, setCities] = useState([]);
  const [listsFailed, setListsFailed] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [open, setOpen] = useState(null); // 'country' | 'city' | null
  const [search, setSearch] = useState('');

  useEffect(() => {
    let alive = true;
    loadCountries()
      .then((list) => { if (alive) setCountries(list); })
      .catch(() => { if (alive) setListsFailed(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!country || listsFailed) { setCities([]); return undefined; }
    let alive = true;
    setLoadingCities(true);
    loadCities(country)
      .then((list) => { if (alive) setCities(list); })
      // A country name the list doesn't know (e.g. filled from GPS in another
      // language): no city list, the city can still be typed.
      .catch(() => { if (alive) setCities([]); })
      .finally(() => { if (alive) setLoadingCities(false); });
    return () => { alive = false; };
  }, [country, listsFailed]);

  const close = () => { setOpen(null); setSearch(''); };
  // onChange gets { country, city, coords }: coords only when a listed city is picked.
  const pickCountry = (c) => { onChange({ country: c, city: c === country ? city : '', coords: null }); close(); };
  const pickCity = (c) => { onChange({ country, city: c.name, coords: { latitude: c.lat, longitude: c.lon } }); close(); };

  const openCity = () => {
    if (!country) { Alert.alert(t('selection_required'), t('select_country_first')); return; }
    setOpen('city');
  };

  // Lists unavailable → typed text, same look as the selectors.
  const typed = (value, placeholder, icon, onText) => (
    <View style={[styles.selector, { borderColor: T.hairlineStrong }]}>
      <View style={styles.main}>
        <Ionicons name={icon} size={18} color={T.muted} />
        <TextInput value={value} onChangeText={onText} placeholder={placeholder} placeholderTextColor={T.muted} style={[styles.value, styles.input, { color: T.ink }]} />
      </View>
    </View>
  );

  const selector = (value, placeholder, icon, onPress, disabled) => (
    <Touchable onPress={onPress} style={[styles.selector, { borderColor: T.hairlineStrong, opacity: disabled ? 0.5 : 1 }]}>
      <View style={styles.main}>
        <Ionicons name={icon} size={18} color={T.muted} />
        <Text style={[styles.value, { color: value ? T.ink : T.muted }]} numberOfLines={1}>{value || placeholder}</Text>
      </View>
      {loadingCities && icon === 'location-outline'
        ? <ActivityIndicator size="small" color={T.muted} />
        : <Ionicons name="chevron-down" size={16} color={T.muted} />}
    </Touchable>
  );

  const cityTyped = listsFailed || (!!country && !loadingCities && cities.length === 0);
  const q = search.trim().toLowerCase();
  const data = open === 'country'
    ? countries.filter((c) => c.toLowerCase().includes(q))
    : cities.filter((c) => c.name.toLowerCase().includes(q));
  const selected = open === 'country' ? country : city;
  const label = (item) => (typeof item === 'string' ? item : item.name);

  return (
    <View>
      {listsFailed
        ? typed(country, t('country'), 'globe-outline', (v) => onChange({ country: v, city, coords: null }))
        : selector(country, t('select_country'), 'globe-outline', () => setOpen('country'))}
      {cityTyped
        ? typed(city, t('city'), 'location-outline', (v) => onChange({ country, city: v, coords: null }))
        : selector(city, t('select_city'), 'location-outline', openCity, !country)}

      <Modal visible={!!open} animationType="fade" transparent onRequestClose={close}>
        <KeyboardAware>
          <View style={styles.overlay}>
            <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.sheet, { backgroundColor: T.page }]}>
              <View style={styles.header}>
                <Text style={[styles.title, { color: T.ink }]}>{open === 'country' ? t('select_country') : t('select_city')}</Text>
                <Touchable onPress={close} accessibilityLabel={t('close')}>
                  <Ionicons name="close" size={24} color={T.ink} />
                </Touchable>
              </View>
              <View style={[styles.search, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <Ionicons name="search" size={16} color={T.muted} />
                <TextInput
                  placeholder={open === 'country' ? t('search_country') : t('search_city')}
                  placeholderTextColor={T.muted}
                  value={search}
                  onChangeText={setSearch}
                  autoCorrect={false}
                  style={[styles.searchInput, { color: T.ink }]}
                />
              </View>
              {open === 'country' && countries.length === 0
                ? <ActivityIndicator color={T.accent} style={{ marginTop: 30 }} />
                : (
                  <FlatList
                    data={data}
                    keyExtractor={(it, i) => `${label(it)}-${i}`}
                    keyboardShouldPersistTaps="handled"
                    initialNumToRender={20}
                    renderItem={({ item }) => (
                      <Touchable onPress={() => (open === 'country' ? pickCountry(item) : pickCity(item))} style={[styles.item, { borderBottomColor: T.hairline }]}>
                        <Text style={[styles.itemText, { color: T.ink }]}>{label(item)}</Text>
                        {selected === label(item) && <Ionicons name="checkmark" size={20} color={T.accent} />}
                      </Touchable>
                    )}
                  />
                )}
              <Text style={[styles.credit, { color: T.muted }]}>GeoNames · CC BY 4.0</Text>
            </Animated.View>
          </View>
        </KeyboardAware>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  selector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, height: 52, marginBottom: 8 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  value: { fontSize: 15, flex: 1 },
  input: { height: 52, padding: 0 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { height: '75%', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 20, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, height: 44, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1 },
  itemText: { fontSize: 16 },
  credit: { fontSize: 11, textAlign: 'center', paddingTop: 8 },
});
