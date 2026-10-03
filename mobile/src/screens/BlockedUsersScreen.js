// People the user blocked in circles, with a way to unblock them.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';

export default function BlockedUsersScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [list, setList] = useState(null);

  useFocusEffect(useCallback(() => {
    let alive = true;
    api.getBlockedUsers().then((l) => { if (alive) setList(l); });
    return () => { alive = false; };
  }, []));

  const unblock = async (u) => {
    try {
      await api.unblockUser(u.user_id);
      setList((l) => l.filter((x) => x.user_id !== u.user_id));
    } catch (e) {
      Alert.alert(t('error'), e.message);
    }
  };

  return (
    <Page T={T}>
      <View style={styles.body}>
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} accessibilityLabel={t('back')} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={T.ink} />
        </Touchable>
        <Text style={[styles.title, { color: T.ink }]}>{t('blocked_users')}</Text>
      </View>
      {list === null ? (
        <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
      ) : list.length === 0 ? (
        <Text style={[styles.empty, { color: T.muted }]}>{t('blocked_users_empty')}</Text>
      ) : list.map((u, i) => (
        <Reveal key={u.user_id} index={i} delay={40}>
          <View style={[styles.row, { borderBottomColor: T.hairline }]}>
            <Ionicons name="person-circle-outline" size={26} color={T.muted} />
            <Text style={[styles.name, { color: T.ink }]}>{u.full_name}</Text>
            <Touchable onPress={() => unblock(u)} style={[styles.btn, { borderColor: T.hairlineStrong }]}>
              <Text style={{ color: T.accentDeep, fontWeight: '700', fontSize: 12 }}>{t('unblock')}</Text>
            </Touchable>
          </View>
        </Reveal>
      ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 22, paddingTop: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  title: { fontSize: 24, fontFamily: FONTS.serifItalic },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  name: { flex: 1, fontSize: 15, fontWeight: '600' },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
});
