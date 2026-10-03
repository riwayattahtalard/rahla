// Parent side of kids mode: children's profiles, their progress, and the
// button that hands the phone over to a child.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Modal, Alert, ActivityIndicator } from 'react-native';
import KeyboardAware from '../../components/KeyboardAware';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../../theme';
import { Touchable, Reveal, ProgressBar } from '../../components/motion';
import { useLanguage } from '../../context/LanguageContext';
import { useKidsMode } from '../../kids/KidsModeContext';
import { AVATARS, AVATAR_KEYS, STICKERS } from '../../kids/theme';
import { api } from '../../api';
import { NotificationService } from '../../notificationService';
import { FONTS } from '../../fonts';

export default function KidsProfilesScreen({ T, navigation }) {
  const { t, lang } = useLanguage();
  const { enterKidsMode } = useKidsMode();
  const [kids, setKids] = useState(null);
  const [editing, setEditing] = useState(null); // null | { id?, name, avatar }
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.getKids().then((list) => {
      setKids(list);
      NotificationService.scheduleKidsWeekly(list, lang).catch(() => {});
    });
  }, [lang]);
  useFocusEffect(load);

  const save = async () => {
    setSaving(true);
    try {
      if (editing.id) await api.updateKid(editing.id, editing.name, editing.avatar);
      else await api.createKid(editing.name, editing.avatar);
      setEditing(null);
      load();
    } catch (e) {
      Alert.alert(t('error'), e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    Alert.alert(t('kids_delete_title'), t('kids_delete_confirm', { name: editing.name }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'), style: 'destructive', onPress: async () => {
          try {
            await api.deleteKid(editing.id);
            setEditing(null);
            load();
          } catch (e) {
            Alert.alert(t('error'), e.message);
          }
        },
      },
    ]);
  };

  const start = (kid) => {
    Alert.alert(t('kids_start_title', { name: kid.name }), t('kids_start_body'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('kids_start_go'), onPress: () => enterKidsMode(kid) },
    ]);
  };

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]} accessibilityRole="button" accessibilityLabel={t('back')}>
            <Ionicons name="arrow-back" size={20} color={T.ink} />
          </Touchable>
          <Text style={[styles.title, { color: T.ink }]}>{t('kids_space')}</Text>
          <View style={{ width: 38 }} />
        </View>
        <Text style={[styles.intro, { color: T.muted }]}>{t('kids_intro')}</Text>

        {kids === null ? (
          <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
        ) : kids.length === 0 ? (
          <Text style={[styles.empty, { color: T.muted }]}>{t('kids_empty')}</Text>
        ) : (
          kids.map((kid, i) => (
            <Reveal key={kid.id} index={i}>
              <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
                <View style={styles.cardTop}>
                  <Text style={styles.avatar}>{AVATARS[kid.avatar] || '🙂'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: T.ink }]}>{kid.name}</Text>
                    <Text style={[styles.meta, { color: T.muted }]}>
                      {t('kids_progress_line', { done: kid.lessons_done, total: kid.lessons_total, stars: kid.stars })}
                    </Text>
                  </View>
                  <Touchable onPress={() => setEditing({ id: kid.id, name: kid.name, avatar: kid.avatar })} style={styles.edit} accessibilityRole="button" accessibilityLabel={t('edit_a11y')}>
                    <Ionicons name="create-outline" size={20} color={T.muted} />
                  </Touchable>
                </View>
                <ProgressBar progress={kid.lessons_total ? kid.lessons_done / kid.lessons_total : 0} color={T.accent} track={T.hairline} height={6} style={{ marginTop: 14 }} />
                <View style={[styles.week, { backgroundColor: T.accent + '12' }]}>
                  <Ionicons name="calendar-outline" size={14} color={T.accent} />
                  <Text style={[styles.weekText, { color: T.ink }]}>
                    {kid.week_lessons > 0
                      ? t('kids_week_line', { n: kid.week_lessons, stars: kid.week_stars })
                      : t('kids_week_none')}
                  </Text>
                </View>
                {kid.stickers.length > 0 && (
                  <Text style={styles.stickers}>{kid.stickers.map((s) => STICKERS[s] || '⭐').join(' ')}</Text>
                )}
                <Touchable haptic onPress={() => start(kid)} style={[styles.startBtn, { backgroundColor: T.accent }]}>
                  <Ionicons name="play" size={16} color="#fff" />
                  <Text style={styles.startText}>{t('kids_start')}</Text>
                </Touchable>
              </View>
            </Reveal>
          ))
        )}

        {kids !== null && kids.length < 6 && (
          <Touchable haptic onPress={() => setEditing({ name: '', avatar: 'cat' })} style={[styles.addBtn, { borderColor: T.accent }]}>
            <Ionicons name="add" size={20} color={T.accent} />
            <Text style={[styles.addText, { color: T.accent }]}>{t('kids_add')}</Text>
          </Touchable>
        )}
      </ScrollView>

      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <KeyboardAware>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: T.page }]}>
            <Text style={[styles.sheetTitle, { color: T.ink }]}>{editing?.id ? t('kids_edit') : t('kids_add')}</Text>
            <TextInput
              value={editing?.name || ''}
              onChangeText={(name) => setEditing((e) => ({ ...e, name }))}
              placeholder={t('kids_name_placeholder')}
              placeholderTextColor={T.muted}
              maxLength={40}
              style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong }]}
            />
            <View style={styles.avatarGrid}>
              {AVATAR_KEYS.map((key) => (
                <Touchable key={key} haptic onPress={() => setEditing((e) => ({ ...e, avatar: key }))}
                  style={[styles.avatarChoice, { borderColor: editing?.avatar === key ? T.accent : T.hairline, backgroundColor: T.surface }]}>
                  <Text style={styles.avatarChoiceText}>{AVATARS[key]}</Text>
                </Touchable>
              ))}
            </View>
            <Touchable disabled={saving || !editing?.name?.trim()} onPress={save}
              style={[styles.startBtn, { backgroundColor: T.accent, opacity: saving || !editing?.name?.trim() ? 0.5 : 1 }]}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.startText}>{t('save')}</Text>}
            </Touchable>
            <View style={styles.sheetFooter}>
              {editing?.id ? (
                <Touchable onPress={remove} style={styles.footerBtn}>
                  <Text style={{ color: '#D9534F', fontWeight: '700' }}>{t('delete')}</Text>
                </Touchable>
              ) : <View />}
              <Touchable onPress={() => setEditing(null)} style={styles.footerBtn}>
                <Text style={{ color: T.muted, fontWeight: '700' }}>{t('cancel')}</Text>
              </Touchable>
            </View>
          </View>
        </View>
        </KeyboardAware>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 60 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontFamily: FONTS.serifSemiBold },
  intro: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  empty: { textAlign: 'center', marginTop: 30, marginBottom: 10, fontSize: 15 },
  card: { borderWidth: 1, borderRadius: 22, padding: 18, marginBottom: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { fontSize: 44 },
  name: { fontSize: 19, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 3 },
  edit: { padding: 8 },
  stickers: { fontSize: 22, marginTop: 12, letterSpacing: 2 },
  week: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginTop: 12 },
  weekText: { fontSize: 13, fontWeight: '700', flex: 1 },
  startBtn: { height: 50, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 },
  startText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  addBtn: { height: 54, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6 },
  addText: { fontWeight: '800', fontSize: 15 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36 },
  sheetTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, height: 50, fontSize: 16 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16, justifyContent: 'center' },
  avatarChoice: { width: 64, height: 64, borderRadius: 20, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  avatarChoiceText: { fontSize: 34 },
  sheetFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  footerBtn: { padding: 10 },
});
