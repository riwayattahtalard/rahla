import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, Image, Animated, TextInput, ActivityIndicator, Platform } from 'react-native';
import { Touchable } from '../components/motion';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Page, Typography } from '../theme';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { api } from '../api';

const { width } = Dimensions.get('window');

// --- SPIRITUAL GARDEN SCREEN ---
export const GardenScreen = ({ T }) => {
  const [garden, setGarden] = useState({
    water_level: 0,
    sunlight_level: 0,
    growth_stage: 0,
    oasis_score: 0
  });
  const [loading, setLoading] = useState(true);
  const fadeAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    api.getGardenState()
      .then(res => {
        if (res && res.water_level !== undefined) {
          setGarden(res);
        }
      })
      .finally(() => {
          setLoading(false);
          Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
      });
  }, []);

  if (loading) return <Page T={T}><View style={styles.center}><ActivityIndicator color={T.accent} /></View></Page>;

  return (
    <Page T={T} pad={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
            <View>
                <Text style={[styles.title, { color: T.ink }]}>Spiritual Garden</Text>
                <Text style={[styles.titleAr, { color: T.muted }]}>رَوْضَةُ الرُّوحِ</Text>
            </View>
            <Ionicons name="leaf-outline" size={24} color={T.accent} />
        </View>

        <View style={styles.heroWrapper}>
            <View style={[styles.gardenContainer, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
                <IslamicPattern color={T.accent} opacity={0.05} size={60} />
                <Animated.View style={[styles.gardenArt, { opacity: fadeAnim }]}>
                    <View style={[styles.gardenBase, { backgroundColor: T.dark ? '#3d2b1f' : '#8B451320' }]}>
                        {/* Dynamic Plants */}
                        {garden.growth_stage >= 1 && <Ionicons name="leaf" size={48} color={T.accent} style={styles.plant1} />}
                        {garden.growth_stage >= 2 && <Ionicons name="flower" size={42} color="#FF69B4" style={styles.plant2} />}
                        {garden.growth_stage >= 3 && <Ionicons name="rose" size={54} color="#FF0000" style={styles.plant3} />}
                        {garden.growth_stage >= 4 && <Ionicons name="water" size={64} color="#00BFFF" style={styles.fountain} />}
                    </View>
                </Animated.View>
                <Text style={[styles.gardenStatus, { color: T.muted }]}>
                    {garden.growth_stage === 0 ? "A seed of devotion is planted." : garden.growth_stage === 4 ? "Your spiritual oasis is in full bloom." : "Your garden is flourishing."}
                </Text>
            </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsGrid}>
            <StatCard label="Water" val={`${Math.round(garden.water_level)}%`} icon="water" color="#00BFFF" T={T} />
            <StatCard label="Sunlight" val={`${Math.round(garden.sunlight_level)}%`} icon="sunny" color="#FFD700" T={T} />
            <StatCard label="Oasis" val={garden.oasis_score} icon="star" color="#FFA500" T={T} />
        </View>

        <View style={styles.content}>
            <View style={[styles.tipCard, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
                <View style={[styles.tipIcon, { backgroundColor: T.accent + '15' }]}>
                    <Ionicons name="sparkles" size={20} color={T.accent} />
                </View>
                <View style={{ flex: 1, marginLeft: 16 }}>
                    <Text style={[styles.tipTitle, { color: T.ink }]}>Gardener's Insight</Text>
                    <Text style={[styles.tipDesc, { color: T.muted }]}>
                        {garden.water_level < 60 ? "Your garden needs nourishment. Reading the Quran provides the 'Water' it needs to thrive." : "Consistency is key. Keep your daily Dhikr to maintain the 'Sunlight' for your plants."}
                    </Text>
                </View>
            </View>
            
            <Ornament color={T.accent} width={100} style={{ alignSelf: 'center', marginTop: 40, opacity: 0.4 }} />
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </Page>
  );
};

// --- AI SPIRITUAL COMPASS SCREEN ---
export const CompassScreen = ({ T }) => {
  const [mood, setMood] = useState('');
  const [guidance, setGuidance] = useState([]);
  const [loading, setLoading] = useState(false);

  const getGuidance = (m) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoading(true);
    setMood(m);
    api.getCompassGuidance(m)
      .then(res => {
          setGuidance(Array.isArray(res) ? res : []);
      })
      .catch(err => {
          console.error(err);
          setGuidance([]);
      })
      .finally(() => setLoading(false));
  };

  return (
    <Page T={T} pad={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
            <View>
                <Text style={[styles.title, { color: T.ink }]}>Spiritual Compass</Text>
                <Text style={[styles.titleAr, { color: T.muted }]}>بُوصَلَةُ الهِدَايَة</Text>
            </View>
            <Ionicons name="compass-outline" size={24} color={T.accent} />
        </View>

        <View style={styles.content}>
            <Text style={[styles.sectionLabel, { color: T.muted }]}>HOW DOES YOUR HEART FEEL TODAY?</Text>
            
            <View style={styles.moodRow}>
                {['stressed', 'sad', 'anxious', 'grateful', 'lost', 'joy'].map(m => (
                    <Touchable 
                      key={m} 
                      onPress={() => getGuidance(m)}
                      style={[
                          styles.moodButton, 
                          { 
                              backgroundColor: mood === m ? T.accent : T.surface, 
                              borderColor: mood === m ? 'transparent' : T.hairline,
                              borderWidth: 1 
                          }
                      ]}
                    >
                        <Text style={[styles.moodLabel, { color: mood === m ? '#fff' : T.ink }]}>{m.toUpperCase()}</Text>
                    </Touchable>
                ))}
            </View>

            {loading ? (
                <View style={styles.loader}>
                    <ActivityIndicator color={T.accent} />
                    <Text style={[styles.loaderText, { color: T.muted }]}>Consulting the heart of wisdom...</Text>
                </View>
            ) : (
                <View style={{ marginTop: 24 }}>
                    {guidance.length > 0 ? guidance.map((item, i) => (
                        <View key={i} style={[styles.guidanceItem, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
                            <View style={[styles.badge, { backgroundColor: T.accent + '15' }]}>
                                <Text style={[styles.badgeText, { color: T.accent }]}>{item.type.toUpperCase()}</Text>
                            </View>
                            <Text style={[styles.guidanceBody, { color: T.ink }]}>{item.content}</Text>
                            <View style={styles.guidanceFooter}>
                                <Ornament color={T.accent} width={40} opacity={0.3} />
                                <Text style={[styles.guidanceRef, { color: T.muted }]}>{item.ref}</Text>
                            </View>
                        </View>
                    )) : mood !== '' && (
                        <View style={styles.emptyState}>
                            <Ionicons name="sparkles-outline" size={48} color={T.muted} opacity={0.3} />
                            <Text style={[styles.emptyText, { color: T.muted }]}>
                                No specific guidance found for this state yet. Try reflecting on Allah's mercy and reciting Surat Al-Fatiha.
                            </Text>
                        </View>
                    )}
                    {mood === '' && (
                        <View style={styles.emptyState}>
                            <Ionicons name="heart-half-outline" size={48} color={T.muted} opacity={0.3} />
                            <Text style={[styles.emptyText, { color: T.muted }]}>Select a state above to receive guidance tailored to your soul.</Text>
                        </View>
                    )}
                </View>
            )}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </Page>
  );
};

const StatCard = ({ label, val, icon, color, T }) => (
    <View style={[styles.statCard, { backgroundColor: T.surface, borderColor: T.hairline, borderWidth: 1 }]}>
        <View style={[styles.statIcon, { backgroundColor: color + '15' }]}>
            <Ionicons name={icon} size={18} color={color} />
        </View>
        <Text style={[styles.statVal, { color: T.ink }]}>{val}</Text>
        <Text style={[styles.statLabel, { color: T.muted }]}>{label}</Text>
    </View>
);

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 22, paddingTop: 64, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  titleAr: { fontSize: 16, fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif', marginTop: -4 },
  heroWrapper: { paddingHorizontal: 22, marginTop: 24 },
  gardenContainer: { height: 320, borderRadius: 32, overflow: 'hidden', padding: 20, justifyContent: 'space-between' },
  gardenArt: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  gardenBase: { width: '100%', height: 120, borderTopLeftRadius: 100, borderTopRightRadius: 100, position: 'relative' },
  plant1: { position: 'absolute', top: -30, left: 40 },
  plant2: { position: 'absolute', top: -35, right: 50 },
  plant3: { position: 'absolute', top: -50, left: '45%' },
  fountain: { position: 'absolute', top: -70, left: '40%' },
  gardenStatus: { textAlign: 'center', fontSize: 12, fontStyle: 'italic', opacity: 0.8 },
  statsGrid: { flexDirection: 'row', paddingHorizontal: 22, gap: 10, marginTop: 20 },
  statCard: { flex: 1, padding: 16, borderRadius: 24, alignItems: 'center' },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statVal: { fontSize: 18, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  statLabel: { fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 },
  content: { paddingHorizontal: 22, marginTop: 24 },
  tipCard: { padding: 20, borderRadius: 24, flexDirection: 'row', alignItems: 'center' },
  tipIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tipTitle: { fontSize: 16, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  tipDesc: { fontSize: 13, lineHeight: 20, marginTop: 4 },
  sectionLabel: { fontSize: 10, letterSpacing: 1.5, fontWeight: '700', marginBottom: 16 },
  moodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moodButton: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  moodLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  loader: { marginTop: 60, alignItems: 'center' },
  loaderText: { fontSize: 12, marginTop: 12, fontStyle: 'italic' },
  guidanceItem: { padding: 24, borderRadius: 32, marginBottom: 16 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginBottom: 16 },
  badgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  guidanceBody: { fontSize: 20, lineHeight: 32, fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif' },
  guidanceFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 },
  guidanceRef: { fontSize: 11, opacity: 0.6 },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  emptyText: { textAlign: 'center', fontSize: 13, lineHeight: 22, marginTop: 20, fontStyle: 'italic' }
});
