import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Modal, TextInput, ActivityIndicator, Alert, Platform } from 'react-native';
import KeyboardAware from '../components/KeyboardAware';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { devLog } from '../utils/devLog';

export default function CirclesScreen({ T, navigation, route }) {
  const { t } = useLanguage();
  const [circles, setCircles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState('create'); // 'create' or 'join'
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCircles();
  }, []);

  // Opened from an invite link (…/circles?join=ABC123): the join form, filled in.
  const joinFromLink = route?.params?.join;
  useEffect(() => {
    if (!joinFromLink) return;
    setInviteCode(String(joinFromLink).trim().toUpperCase());
    setModalType('join');
    setModalVisible(true);
  }, [joinFromLink]);

  const fetchCircles = async () => {
    setLoading(true);
    try {
      const data = await api.getCircles();
      setCircles(data || []);
    } catch (e) {
      devLog(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async () => {
    if (modalType === 'create' && !name) return;
    if (modalType === 'join' && !inviteCode) return;

    setSubmitting(true);
    try {
      if (modalType === 'create') {
        await api.createCircle(name, desc);
      } else {
        await api.joinCircle(inviteCode);
      }
      setModalVisible(false);
      setName(''); setDesc(''); setInviteCode('');
      fetchCircles();
    } catch (e) {
      Alert.alert(t('error'), e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page T={T} pad={false}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: T.ink }]}>{t('spiritual_circles')}</Text>
        <Text style={[styles.subtitle, { color: T.muted }]}>{t('circles_sub')}</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
        ) : (!circles || circles.length === 0) ? (

          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={64} color={T.muted} opacity={0.3} />
            <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_circles')}</Text>
          </View>
        ) : (
          circles.map((c, i) => (
            <Reveal key={c.id} index={i} delay={60}>
            <Touchable 
              onPress={() => navigation.navigate('CircleDetail', { id: c.id, name: c.name })}
              style={[styles.circleCard, { backgroundColor: T.surface, borderColor: T.hairline }]}
            >
              <View style={[styles.circleIcon, { backgroundColor: T.accent + '20' }]}>
                <Text style={[styles.circleInitial, { color: T.accent }]}>{c.name[0].toUpperCase()}</Text>
              </View>
              <View style={styles.circleInfo}>
                <Text style={[styles.circleName, { color: T.ink }]}>{c.name}</Text>
                <Text style={[styles.circleMeta, { color: T.muted }]}>{c.member_count} members</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={T.muted} />
            </Touchable>
            </Reveal>
          ))
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Touchable 
          onPress={() => { setModalType('join'); setModalVisible(true); }}
          style={[styles.secondaryBtn, { borderColor: T.accent }]}
        >
          <Text style={[styles.secondaryBtnText, { color: T.accent }]}>{t('join_circle')}</Text>
        </Touchable>
        <Touchable 
          onPress={() => { setModalType('create'); setModalVisible(true); }}
          style={[styles.primaryBtn, { backgroundColor: T.accent }]}
        >
          <Text style={styles.primaryBtnText}>{t('create_new')}</Text>
        </Touchable>
      </View>

      {/* Action Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <KeyboardAware>
        <View style={styles.modalOverlay}>
          <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.modalContent, { backgroundColor: T.page }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: T.ink }]}>{modalType === 'create' ? t('create_circle') : t('join_circle')}</Text>
              <Touchable onPress={() => setModalVisible(false)} accessibilityRole="button" accessibilityLabel={t('close')}>
                <Ionicons name="close" size={24} color={T.ink} />
              </Touchable>
            </View>

            {modalType === 'create' ? (
              <View style={styles.form}>
                <TextInput 
                  placeholder={t('circle_name')} 
                  placeholderTextColor={T.muted}
                  style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong }]}
                  value={name}
                  onChangeText={setName}
                />
                <TextInput 
                  placeholder={t('description_optional')} 
                  placeholderTextColor={T.muted}
                  style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong, height: 80 }]}
                  multiline
                  value={desc}
                  onChangeText={setDesc}
                />
              </View>
            ) : (
              <View style={styles.form}>
                <TextInput 
                  placeholder={t('invite_code_ph')} 
                  placeholderTextColor={T.muted}
                  autoCapitalize="characters"
                  style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong }]}
                  value={inviteCode}
                  onChangeText={setInviteCode}
                />
              </View>
            )}

            <Touchable 
              onPress={handleAction}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: T.accent }]}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>{modalType === 'create' ? t('create') : t('join')}</Text>}
            </Touchable>
          </Animated.View>
        </View>
        </KeyboardAware>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 22, paddingTop: 60, marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 4 },
  content: { flex: 1, paddingHorizontal: 22 },
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyText: { marginTop: 16, fontSize: 15, textAlign: 'center' },
  circleCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 20, 
    borderWidth: 1, 
    marginBottom: 12 
  },
  circleIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  circleInitial: { fontSize: 20, fontWeight: '700' },
  circleInfo: { flex: 1, marginLeft: 16 },
  circleName: { fontSize: 17, fontWeight: '600' },
  circleMeta: { fontSize: 13, marginTop: 2 },
  footer: { 
    padding: 22, 
    flexDirection: 'row', 
    gap: 12, 
    paddingBottom: Platform.OS === 'ios' ? 40 : 22 
  },
  // Equal widths: "Join a circle" is long in Arabic and French.
  primaryBtn: { flex: 1, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { flex: 1, height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: 16, fontWeight: '600', textAlign: 'center', paddingHorizontal: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 22, paddingBottom: 60 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  form: { gap: 12 },
  input: { borderWidth: 1, borderRadius: 16, padding: 16, fontSize: 16 },
  submitBtn: { height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' }
});
