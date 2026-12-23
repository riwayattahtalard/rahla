// Offline: choose what to keep on the phone, so the app works without
// internet or while our server is down. Downloads go one at a time.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable, ProgressBar } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from '../context/AudioContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { FONTS } from '../fonts';
import { intlLocale } from '../utils/intl';
import { packsFor, formatBytes } from '../offline/packs';
import { readManifest, downloadPack, deletePack, deleteAll, currentJob, onJob, cancelDownload } from '../offline/downloads';

export default function OfflineScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const { selectedReciter } = useAudio();
  const { isGuest } = useAuth();
  const reciterId = selectedReciter?.id || 1;
  const ctx = useMemo(() => ({ lang, reciterId, reciter: selectedReciter }), [lang, reciterId, selectedReciter]);
  const [manifest, setManifest] = useState({});
  const [job, setJob] = useState(currentJob());
  const [hasHadiths, setHasHadiths] = useState(false);

  const reload = useCallback(() => { readManifest().then(setManifest); }, []);
  useFocusEffect(reload);
  useEffect(() => onJob((j) => { setJob(j); if (!j) reload(); }), [reload]);
  useEffect(() => { api.getHadithCollections().then((l) => setHasHadiths(l.length > 0)); }, []);
  // The reciter in use (Alafasy until one is chosen): its name for the recitation packs.
  const [reciterName, setReciterName] = useState(selectedReciter?.name || '');
  useEffect(() => {
    if (selectedReciter?.name) { setReciterName(selectedReciter.name); return; }
    api.getReciters().then((list) => setReciterName(list.find((r) => r.id === reciterId)?.name || ''));
  }, [selectedReciter, reciterId]);

  const packs = packsFor(Platform.OS).filter((p) => (!p.hiddenWhenEmpty || hasHadiths) && (!p.needsAccount || !isGuest));
  const currentKeys = new Set(packs.map((p) => p.key(ctx)));
  const others = Object.entries(manifest).filter(([key]) => !currentKeys.has(key));
  const total = Object.values(manifest).reduce((n, e) => n + (e.bytes || 0), 0);
  const when = (iso) => new Date(iso).toLocaleDateString(intlLocale(lang), { day: 'numeric', month: 'short' });

  const download = async (pack) => {
    try {
      const entry = await downloadPack(pack, ctx);
      if (entry.failed && !entry.cancelled) Alert.alert(t('offline_partial_title'), t('offline_partial_body', { n: entry.failed }));
    } catch (e) {
      if (e.message !== 'busy') Alert.alert(t('error'), t('offline_failed'));
    }
  };
  const remove = (key, title) => {
    Alert.alert(t('offline_delete_title'), title, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('offline_delete'), style: 'destructive', onPress: async () => { await deletePack(key); reload(); } },
    ]);
  };
  const removeAll = () => {
    Alert.alert(t('offline_delete_all'), t('offline_delete_all_body'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('offline_delete'), style: 'destructive', onPress: async () => { await deleteAll(); reload(); } },
    ]);
  };

  const title = (id) => t(`offline_pack_${id}`, { reciter: reciterName }).replace(/\s*·\s*$/, '');

  return (
    <Page T={T}>
      <View style={styles.body}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} accessibilityLabel={t('back')} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, lang === 'ar' && { fontFamily: FONTS.arabic }, { color: T.ink }]}>{t('offline_screen_title')}</Text>
        </View>
        <Text style={[styles.intro, { color: T.muted }]}>{t('offline_intro')}</Text>
        <Text style={[styles.total, { color: T.accentDeep }]}>{t('offline_total', { size: formatBytes(total) })}</Text>

        <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
          {packs.map((pack) => {
            const key = pack.key(ctx);
            const entry = manifest[key];
            const running = job?.key === key;
            return (
              <View key={pack.id} style={[styles.row, { borderBottomColor: T.hairline }]}>
                <Ionicons name={pack.icon} size={22} color={entry ? T.accentDeep : T.muted} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.name, { color: T.ink }]}>{title(pack.id)}</Text>
                  <Text style={[styles.meta, { color: T.muted }]}>
                    {running
                      ? t('offline_downloading', { p: Math.round(job.progress * 100) })
                      : entry
                        ? `${entry.failed ? t('offline_incomplete') : t('offline_saved')} · ${formatBytes(entry.bytes)} · ${when(entry.at)}`
                        : t(`offline_pack_${pack.id}_desc`)}
                  </Text>
                  {running && <ProgressBar progress={job.progress} color={T.accent} track={T.hairline} height={4} />}
                </View>
                {running && (
                  <Touchable onPress={cancelDownload} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('offline_cancel')}>
                    <Ionicons name="close-circle-outline" size={24} color={T.muted} />
                  </Touchable>
                )}
                {!running && (
                  <View style={styles.actions}>
                    <Touchable onPress={() => download(pack)} disabled={!!job} hitSlop={8} accessibilityRole="button"
                      accessibilityLabel={`${entry ? t('offline_update') : t('offline_download')} · ${title(pack.id)}`}
                      style={{ opacity: job ? 0.35 : 1 }}>
                      <Ionicons name={entry ? 'refresh' : 'cloud-download-outline'} size={22} color={T.accentDeep} />
                    </Touchable>
                    {entry && (
                      <Touchable onPress={() => remove(key, title(pack.id))} disabled={!!job} hitSlop={8} accessibilityRole="button"
                        accessibilityLabel={`${t('offline_delete')} · ${title(pack.id)}`}>
                        <Ionicons name="trash-outline" size={20} color={T.muted} />
                      </Touchable>
                    )}
                  </View>
                )}
              </View>
            );
          })}

          {others.length > 0 && (
            <>
              <Text style={[styles.section, { color: T.muted }]}>{t('offline_other')}</Text>
              {others.map(([key, e]) => (
                <View key={key} style={[styles.row, { borderBottomColor: T.hairline }]}>
                  <Ionicons name="archive-outline" size={20} color={T.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: T.ink }]}>{t(`offline_pack_${e.id}`, { reciter: '' }).replace(/\s*[·–-]\s*$/, '')}</Text>
                    <Text style={[styles.meta, { color: T.muted }]}>{key.split(':').slice(1).join(' · ')} · {formatBytes(e.bytes)}</Text>
                  </View>
                  <Touchable onPress={() => remove(key, key)} disabled={!!job} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('offline_delete')}>
                    <Ionicons name="trash-outline" size={20} color={T.muted} />
                  </Touchable>
                </View>
              ))}
            </>
          )}

          <Text style={[styles.note, { color: T.muted }]}>{t('offline_note')}</Text>
          <Touchable onPress={removeAll} disabled={!!job} style={styles.clear} accessibilityRole="button">
            <Text style={{ color: T.muted, fontSize: 13, textDecorationLine: 'underline' }}>{t('offline_delete_all')}</Text>
          </Touchable>
        </ScrollView>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 22, paddingTop: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 12 },
  title: { fontSize: 24, fontFamily: FONTS.serifItalic },
  intro: { fontSize: 13, lineHeight: 19 },
  total: { fontSize: 13, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, lineHeight: 17 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 24, marginBottom: 4 },
  note: { fontSize: 12, lineHeight: 17, marginTop: 20 },
  clear: { alignItems: 'center', paddingVertical: 16 },
});
