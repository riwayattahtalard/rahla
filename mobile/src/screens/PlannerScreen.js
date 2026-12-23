import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Modal, TextInput, ActivityIndicator } from 'react-native';
import KeyboardAware from '../components/KeyboardAware';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable, Reveal } from '../components/motion';
import { Page } from '../theme';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useFocusEffect } from '@react-navigation/native';
import { useLanguage } from '../context/LanguageContext';
import { devLog } from '../utils/devLog';

export default function PlannerScreen({ T, navigation }) {
  const { t } = useLanguage();
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  
  const [newHabit, setNewHabit] = useState({
    title: '',
    goal_value: '1',
    unit: 'repetitions',
    frequency: 'daily',
    color: '#4CAF50',
    icon: 'checkmark-circle'
  });

  const fetchHabits = async () => {
    try {
      const data = await api.getHabits();
      setHabits(data || []);
    } catch (e) {
      devLog('Error fetching habits:', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchHabits();
    }, [])
  );

  const handleAddHabit = async () => {
    if (!newHabit.title) return;
    try {
      await api.addHabit({
        ...newHabit,
        goal_value: parseInt(newHabit.goal_value)
      });
      setModalVisible(false);
      setNewHabit({ title: '', goal_value: '1', unit: 'repetitions', frequency: 'daily', color: '#4CAF50', icon: 'checkmark-circle' });
      fetchHabits();
    } catch (e) {
      devLog('Error adding habit:', e);
    }
  };

  const handleLogProgress = async (habitId) => {
    try {
      await api.logHabit(habitId, 1);
      // Optimistic update or refetch
      fetchHabits();
    } catch (e) {
      devLog('Error logging progress:', e);
    }
  };

  const renderHabit = ({ item, index }) => (
    <Reveal index={index} delay={60} style={[styles.habitCard, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <View style={[styles.habitIcon, { backgroundColor: item.color + '15' }]}>
        <Ionicons name={item.icon || 'star'} size={20} color={item.color} />
      </View>
      <View style={styles.habitInfo}>
        <Text style={[styles.habitTitle, { color: T.ink }]}>{item.title}</Text>
        <Text style={[styles.habitSub, { color: T.muted }]}>{item.goal_value} {item.unit} / {item.frequency}</Text>
      </View>
      <Touchable 
        onPress={() => handleLogProgress(item.id)}
        haptic
        scaleTo={0.85}
        style={[styles.logBtn, { backgroundColor: T.accent }]}
       accessibilityRole="button" accessibilityLabel={t('add_a11y')}>
        <Ionicons name="add" size={20} color="#fff" />
      </Touchable>
    </Reveal>
  );

  return (
    <Page T={T} scroll={false}>
      <View style={styles.header}>
        <Touchable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel={t('back')}>
          <Ionicons name="arrow-back" size={24} color={T.ink} />
        </Touchable>
        <Text style={[styles.title, { color: T.ink }]}>{t('spiritual_planner')}</Text>
        <Touchable onPress={() => setModalVisible(true)} accessibilityRole="button" accessibilityLabel={t('add_a11y')}>
          <Ionicons name="add-circle" size={28} color={T.accent} />
        </Touchable>
      </View>

      {loading ? (
        <ActivityIndicator color={T.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={habits}
          keyExtractor={item => item.id.toString()}
          renderItem={renderHabit}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={64} color={T.muted} />
              <Text style={[styles.emptyText, { color: T.muted }]}>{t('no_habits')}</Text>
              <Touchable onPress={() => setModalVisible(true)} style={[styles.createBtn, { backgroundColor: T.accent }]}>
                <Text style={styles.createBtnText}>{t('create_first_habit')}</Text>
              </Touchable>
            </View>
          }
        />
      )}

      <Modal visible={modalVisible} animationType="fade" transparent>
        <KeyboardAware>
        <View style={styles.modalOverlay}>
          <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.modalContent, { backgroundColor: T.surface }]}>
            <Text style={[styles.modalTitle, { color: T.ink }]}>{t('new_habit')}</Text>
            
            <TextInput
              placeholder={t('habit_title_ph')}
              placeholderTextColor={T.muted}
              style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong }]}
              value={newHabit.title}
              onChangeText={t => setNewHabit(prev => ({ ...prev, title: t }))}
            />

            <View style={styles.row}>
               <TextInput
                placeholder={t('goal')}
                keyboardType="numeric"
                style={[styles.input, { flex: 1, color: T.ink, borderColor: T.hairlineStrong }]}
                value={newHabit.goal_value}
                onChangeText={t => setNewHabit(prev => ({ ...prev, goal_value: t }))}
              />
              <TextInput
                placeholder={t('unit_ph')}
                style={[styles.input, { flex: 2, color: T.ink, borderColor: T.hairlineStrong, marginLeft: 10 }]}
                value={newHabit.unit}
                onChangeText={t => setNewHabit(prev => ({ ...prev, unit: t }))}
              />
            </View>

            <View style={styles.modalActions}>
              <Touchable onPress={() => setModalVisible(false)} style={styles.cancelBtn}>
                <Text style={{ color: T.muted }}>{t('cancel')}</Text>
              </Touchable>
              <Touchable onPress={handleAddHabit} style={[styles.saveBtn, { backgroundColor: T.accent }]}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t('save_habit')}</Text>
              </Touchable>
            </View>
          </Animated.View>
        </View>
        </KeyboardAware>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 20, fontWeight: '700' },
  list: { paddingBottom: 40 },
  habitCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, borderWidth: 1, marginBottom: 12 },
  habitIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  habitInfo: { flex: 1, marginLeft: 16 },
  habitTitle: { fontSize: 16, fontWeight: '600' },
  habitSub: { fontSize: 12, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  logBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', marginTop: 100 },
  emptyText: { marginTop: 16, fontSize: 16 },
  createBtn: { marginTop: 24, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  createBtnText: { color: '#fff', fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { padding: 24, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  modalTitle: { fontSize: 24, fontWeight: '800', marginBottom: 20 },
  input: { height: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16, fontSize: 16 },
  row: { flexDirection: 'row', marginBottom: 16 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginTop: 10 },
  cancelBtn: { padding: 12 },
  saveBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }
});
