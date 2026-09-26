import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { useLanguage } from '../context/LanguageContext';

const { width } = Dimensions.get('window');

export default function SpiritualHeatmap({ data, T }) {
  const { t } = useLanguage();
  // data: [{ date: '2026-04-22', count: 5 }, ...]
  
  // Calculate grid for last 90 days
  const days = [];
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const match = data.find(item => item.date === dateStr);
    days.push({
      date: dateStr,
      count: match ? match.count : 0,
      isToday: i === 0
    });
  }

  const getOpacity = (count) => {
    if (count === 0) return 0.1;
    if (count < 5) return 0.4;
    if (count < 15) return 0.7;
    return 1;
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: T.ink }]}>{t('activity_90_caps')}</Text>
      <View style={styles.grid}>
        {days.map((day, idx) => (
          <View 
            key={idx} 
            style={[
              styles.cell, 
              { 
                backgroundColor: T.accent, 
                opacity: getOpacity(day.count),
                borderColor: day.isToday ? T.ink : 'transparent',
                borderWidth: day.isToday ? 0.5 : 0
              }
            ]} 
          />
        ))}
      </View>
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: T.muted }]}>{t('less')}</Text>
        {[0, 4, 14, 20].map((c, i) => (
          <View key={i} style={[styles.legendCell, { backgroundColor: T.accent, opacity: getOpacity(c) }]} />
        ))}
        <Text style={[styles.legendText, { color: T.muted }]}>{t('more')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 20,
    marginTop: 20,
  },
  title: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
    opacity: 0.6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  cell: {
    width: (width - 80) / 15, // Approx 6 columns of 15
    height: (width - 80) / 15,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 12,
    gap: 4,
  },
  legendCell: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 9,
    marginHorizontal: 4,
  }
});
