import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { devLog } from '../utils/devLog';

export const UmmahPulse = ({ T, t }) => {
  const [stats, setStats] = useState({ dhikr: 0, quran: 0, prayer: 0 });
  const pulseAnim = useRef(new Animated.Value(1)).current;
  // Live only while it can be seen: Home stays mounted behind the other tabs,
  // and polling from the background cost requests and battery for nothing.
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!focused || !active) return undefined;
    fetchPulse();
    const interval = setInterval(fetchPulse, 30000);
    return () => clearInterval(interval);
  }, [focused, active]);

  useEffect(() => {
    // Pulse animation loop
    const pulseEffect = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseEffect.start();
    return () => pulseEffect.stop();
  }, [pulseAnim]);

  const fetchPulse = async () => {
    try {
      const data = await api.getPulseStats();
      if (data) setStats(prev => ({ ...prev, ...data }));
    } catch (e) {
      devLog('Pulse fetch error:', e);
    }
  };

  const total = stats.dhikr + stats.quran + stats.prayer;

  return (
    <View style={[styles.container, { backgroundColor: T.surface, borderColor: T.hairline }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Animated.View style={[styles.dot, { transform: [{ scale: pulseAnim }] }]} />
          <Text style={[styles.title, { color: T.ink }]}>{t('ummah_pulse_caps')}</Text>
        </View>
        <Text style={[styles.live, { color: T.accent }]}>{t('live_caps')}</Text>
      </View>

      <Text style={[styles.total, { color: T.ink }]}>
        {total.toLocaleString()} <Text style={[styles.actions, { color: T.muted }]}>{t('acts_today_caps')}</Text>
      </Text>

      <View style={styles.statsRow}>
        <StatItem icon="heart" count={stats.dhikr} label={t('dhikr_caps')} color="#FF5252" T={T} />
        <StatItem icon="book" count={stats.quran} label={t('quran_caps')} color="#4CAF50" T={T} />
        <StatItem icon="calendar" count={stats.prayer} label={t('prayer_caps')} color="#2196F3" T={T} />
      </View>
    </View>
  );
};

const StatItem = ({ icon, count, label, color, T }) => (
  <View style={styles.statItem}>
    <Ionicons name={icon} size={14} color={color} />
    <Text style={[styles.statCount, { color: T.ink }]}>{count.toLocaleString()}</Text>
    <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 22,
    marginTop: 26,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF5252',
    shadowColor: '#FF5252',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  title: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  live: {
    fontSize: 9,
    fontWeight: '800',
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  total: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 16,
  },
  actions: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
    paddingTop: 16,
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
