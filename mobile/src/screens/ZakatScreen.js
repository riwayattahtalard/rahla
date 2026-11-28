// Zakat calculator: what the user owns and owes, the nisab from the gold or
// silver price they enter, and the zakat due (content/zakat.js). The figures
// stay on the phone (encrypted storage), never sent anywhere.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable } from '../components/motion';
import KeyboardAware from '../components/KeyboardAware';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import { intlLocale } from '../utils/intl';
import { ASSET_KEYS, NISAB_GRAMS, RATE, computeZakat, parseAmount } from '../content/zakat';
import { getSeasonCalendar } from '../prayer/seasonStore';

const STORE_KEY = 'zakatInputs';
const FITR_KEY = 'zakatFitrInputs';
const EMPTY = { currency: '', basis: 'gold', goldPrice: '', silverPrice: '', debts: '', ...Object.fromEntries(ASSET_KEYS.map((k) => [k, ''])) };

export default function ZakatScreen({ T, navigation, route }) {
  const { t, lang } = useLanguage();
  const [v, setV] = useState(EMPTY);
  // Zakat al-Fitr: people in the household × the amount per person (the one
  // published for the country, with its source, else the one the user types).
  const [fitr, setFitr] = useState({ people: 1, amount: '', currency: '' });
  const [official, setOfficial] = useState(null);
  useEffect(() => {
    SecureStore.getItemAsync(FITR_KEY).then((s) => { if (s) setFitr((f) => ({ ...f, ...JSON.parse(s) })); }).catch(() => {});
    getSeasonCalendar().then((c) => setOfficial(c?.zakat_fitr || null));
  }, []);
  const setFitrField = (key, value) => setFitr((cur) => {
    const next = { ...cur, [key]: value };
    SecureStore.setItemAsync(FITR_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  });
  const fitrAmount = official ? official.amount : parseAmount(fitr.amount);
  const fitrCurrency = official ? official.currency : fitr.currency;
  const fitrTotal = fitrAmount * (fitr.people || 0);
  const fmtFitr = (n) => {
    const s = new Intl.NumberFormat(intlLocale(lang), { maximumFractionDigits: 2 }).format(n);
    return fitrCurrency ? `${s} ${fitrCurrency}` : s;
  };

  useEffect(() => {
    SecureStore.getItemAsync(STORE_KEY).then((s) => { if (s) setV({ ...EMPTY, ...JSON.parse(s) }); }).catch(() => {});
  }, []);
  const set = (key, value) => setV((cur) => {
    const next = { ...cur, [key]: value };
    SecureStore.setItemAsync(STORE_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  });
  const reset = () => {
    setV(EMPTY);
    SecureStore.deleteItemAsync(STORE_KEY).catch(() => {});
  };

  const result = useMemo(() => computeZakat({
    assets: Object.fromEntries(ASSET_KEYS.map((k) => [k, parseAmount(v[k])])),
    debts: parseAmount(v.debts),
    goldPrice: parseAmount(v.goldPrice),
    silverPrice: parseAmount(v.silverPrice),
    basis: v.basis,
  }), [v]);

  const fmt = (n) => {
    const s = new Intl.NumberFormat(intlLocale(lang), { maximumFractionDigits: 2 }).format(n);
    return v.currency ? `${s} ${v.currency}` : s;
  };

  // A render function, not a component: a component defined here would remount (and drop the keyboard) on every keystroke.
  const renderFitr = () => (
    <Section T={T} title={t('zakat_al_fitr')}>
      <Text style={[styles.hint, { color: T.muted }]}>{t('fitr_intro')}</Text>
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: T.ink, flex: 1 }]}>{t('fitr_people')}</Text>
        <Touchable onPress={() => setFitrField('people', Math.max(1, (fitr.people || 1) - 1))} style={[styles.step, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('remove_a11y')}>
          <Ionicons name="remove" size={18} color={T.ink} />
        </Touchable>
        <Text style={[styles.stepValue, { color: T.ink }]}>{fitr.people || 1}</Text>
        <Touchable onPress={() => setFitrField('people', Math.min(40, (fitr.people || 1) + 1))} style={[styles.step, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('add_a11y')}>
          <Ionicons name="add" size={18} color={T.ink} />
        </Touchable>
      </View>
      {official ? (
        <Text style={[styles.hint, { color: T.ink }]}>{t('fitr_official', { amount: fmtFitr(official.amount), source: official.source })}</Text>
      ) : (
        <>
          <Field T={T} label={t('fitr_amount')} hint={t('fitr_amount_hint')} value={fitr.amount} onChange={(x) => setFitrField('amount', x)} />
          <Field T={T} label={t('zakat_currency')} value={fitr.currency} onChange={(x) => setFitrField('currency', x.slice(0, 6))} text />
        </>
      )}
      {fitrAmount > 0 && <Row label={t('fitr_total')} value={fmtFitr(fitrTotal)} color={T.ink} />}
      <Text style={[styles.hint, { color: T.muted }]}>{t('fitr_note')}</Text>
    </Section>
  );

  return (
    <Page T={T} pad={false} scroll={false}>
      <KeyboardAware>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <Touchable onPress={() => navigation.goBack()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('back')}>
              <Ionicons name="arrow-back" size={22} color={T.ink} />
            </Touchable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.topTitle, { color: T.ink }]}>{t('zakat_title')}</Text>
              <Text style={[styles.topArabic, { color: T.muted }]}>حاسبة الزكاة</Text>
            </View>
          </View>
          {/* Zakat al-Fitr, first when opened from the Ramadan screen */}
          {route?.params?.fitr && renderFitr()}

          <Text style={[styles.intro, { color: T.muted }]}>{t('zakat_intro')}</Text>

          {/* Nisab */}
          <Section T={T} title={t('zakat_nisab')}>
            <View style={styles.chips}>
              {['gold', 'silver'].map((b) => {
                const on = v.basis === b;
                return (
                  <Touchable key={b} onPress={() => set('basis', b)} accessibilityRole="button" accessibilityState={{ selected: on }}
                    style={[styles.chip, { borderColor: on ? T.accent : T.hairlineStrong, backgroundColor: on ? T.accent + '22' : 'transparent' }]}>
                    <Text style={[styles.chipText, { color: on ? T.accentDeep : T.ink }]}>{t(`zakat_basis_${b}`, { g: NISAB_GRAMS[b] })}</Text>
                  </Touchable>
                );
              })}
            </View>
            <Text style={[styles.hint, { color: T.muted }]}>{t('zakat_basis_hint')}</Text>
            <Field T={T} label={t(v.basis === 'gold' ? 'zakat_gold_price' : 'zakat_silver_price')} value={v.basis === 'gold' ? v.goldPrice : v.silverPrice}
              onChange={(x) => set(v.basis === 'gold' ? 'goldPrice' : 'silverPrice', x)} />
            <Field T={T} label={t('zakat_currency')} value={v.currency} onChange={(x) => set('currency', x.slice(0, 6))} text />
          </Section>

          {/* What you own */}
          <Section T={T} title={t('zakat_assets')}>
            {ASSET_KEYS.map((k) => (
              <Field key={k} T={T} label={t(`zakat_${k}`)} hint={t(`zakat_${k}_hint`)} value={v[k]} onChange={(x) => set(k, x)} />
            ))}
          </Section>

          {/* What you owe now */}
          <Section T={T} title={t('zakat_liabilities')}>
            <Field T={T} label={t('zakat_debts')} hint={t('zakat_debts_hint')} value={v.debts} onChange={(x) => set('debts', x)} />
          </Section>

          {/* Result */}
          <View style={[styles.result, { backgroundColor: result.reached ? T.accent : T.surface, borderColor: T.hairline }]}>
            <Row label={t('zakat_net')} value={fmt(result.net)} color={result.reached ? '#fff' : T.ink} />
            <Row label={t('zakat_nisab_value')} value={result.nisab === null ? t('zakat_need_price') : fmt(result.nisab)} color={result.reached ? '#fff' : T.ink} />
            <View style={[styles.sep, { backgroundColor: result.reached ? 'rgba(255,255,255,0.35)' : T.hairline }]} />
            <Text style={[styles.dueLabel, { color: result.reached ? '#fff' : T.muted }]}>
              {result.reached ? t('zakat_due', { rate: RATE * 100 }) : result.nisab === null ? t('zakat_enter_price') : t('zakat_below_nisab')}
            </Text>
            {result.reached && <Text style={styles.due}>{fmt(result.due)}</Text>}
          </View>

          <Text style={[styles.note, { color: T.muted }]}>{t('zakat_note')}</Text>
          {!route?.params?.fitr && renderFitr()}
          <Touchable onPress={reset} style={styles.reset} accessibilityRole="button">
            <Text style={[styles.resetText, { color: T.muted }]}>{t('zakat_reset')}</Text>
          </Touchable>
        </ScrollView>
      </KeyboardAware>
    </Page>
  );
}

function Section({ T, title, children }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: T.muted }]}>{title}</Text>
      <View style={[styles.box, { backgroundColor: T.surface, borderColor: T.hairline }]}>{children}</View>
    </View>
  );
}

function Field({ T, label, hint, value, onChange, text }) {
  return (
    <View style={styles.field}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.fieldLabel, { color: T.ink }]}>{label}</Text>
        {!!hint && <Text style={[styles.hint, { color: T.muted }]}>{hint}</Text>}
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={text ? 'default' : 'decimal-pad'}
        autoCapitalize={text ? 'characters' : 'none'}
        placeholder={text ? 'EUR' : '0'}
        placeholderTextColor={T.muted}
        style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong, backgroundColor: T.page }]}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Row({ label, value, color }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  topBar: { paddingHorizontal: 22, paddingTop: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  topTitle: { fontSize: 28, fontFamily: FONTS.serifItalic },
  topArabic: { fontSize: 16, fontFamily: FONTS.arabic, marginTop: -4 },
  intro: { marginHorizontal: 22, marginTop: 10, fontSize: 14, lineHeight: 20 },
  section: { marginHorizontal: 22, marginTop: 22 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 },
  box: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldLabel: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  input: { width: 130, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15, textAlign: 'right' },
  result: { marginHorizontal: 22, marginTop: 24, borderRadius: 22, borderWidth: 1, padding: 18, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: 14 },
  rowValue: { fontSize: 14, fontWeight: '700' },
  sep: { height: 1, marginVertical: 4 },
  dueLabel: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  due: { color: '#fff', fontSize: 32, fontWeight: '800', textAlign: 'center' },
  note: { marginHorizontal: 22, marginTop: 14, fontSize: 12, lineHeight: 18 },
  reset: { alignSelf: 'center', padding: 12, marginTop: 6 },
  step: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 18, fontWeight: '700', minWidth: 32, textAlign: 'center' },
  resetText: { fontSize: 13, textDecorationLine: 'underline' },
});
