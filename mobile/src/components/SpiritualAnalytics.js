import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { BarChart, PieChart, ProgressChart } from 'react-native-chart-kit';
import { useLanguage } from '../context/LanguageContext';

const { width } = Dimensions.get('window');

export default function SpiritualAnalytics({ journey, T }) {
  const { t } = useLanguage();
  if (!journey) return null;

  // 1. Weekly Data
  const last7Days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split('T')[0];
  });

  const weeklyData = {
    labels: last7Days.map(d => d.split('-')[2]),
    datasets: [{
      data: last7Days.map(d => {
        const entry = journey.activity_heatmap?.find(h => h.date === d);
        return entry ? entry.count : 0;
      })
    }]
  };

  // 2. Growth Mindset (Themes) - Filter out zeros so the pie chart doesn't look empty/broken
  const pieData = (journey.growth_mindset || [])
    .filter(s => s.value > 0)
    .map((s, i) => ({
      name: s.theme,
      population: s.value,
      color: [T.accent, T.accentDeep, '#B8860B', '#2E8B57', '#4682B4'][i % 5],
      legendFontColor: T.ink,
      legendFontSize: 10
    }));

  const rhythmLabels = (journey.spiritual_rhythm || []).map(r => r.window);
  const rhythmData = {
    labels: rhythmLabels.length > 0 ? rhythmLabels : ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
    datasets: [{
      data: (journey.spiritual_rhythm || []).map(r => {
        const val = Number(r.count);
        return isFinite(val) ? val : 0;
      })
    }]
  };
  
  // Ensure we have at least some 0s if data is empty to avoid NaN in axis
  if (rhythmData.datasets[0].data.length === 0) {
    rhythmData.datasets[0].data = [0, 0, 0, 0, 0];
  }

  // 4. Resilience & Depth
  const scoreData = {
    labels: [t('resilience'), 'Tadabbur'],
    data: [
        isFinite(journey.spiritual_resilience) ? (journey.spiritual_resilience / 100) : 0, 
        isFinite(journey.tadabbur_depth) ? (journey.tadabbur_depth / 100) : 0
    ]
  };

  const chartConfig = {
    backgroundColor: T.surface,
    backgroundGradientFrom: T.surface,
    backgroundGradientTo: T.surface,
    decimalPlaces: 0,
    color: (_opacity = 1) => T.accent,
    labelColor: (_opacity = 1) => T.muted,
    style: { borderRadius: 16 },
    propsForDots: {
      r: "4",
      strokeWidth: "2",
      stroke: T.accentDeep
    }
  };

  return (
    <View style={styles.container}>
      {/* 1. Activity Trends */}
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>{t('weekly_activity_caps')}</Text>
        <BarChart
          data={weeklyData}
          width={width - 70}
          height={180}
          chartConfig={chartConfig}
          verticalLabelRotation={0}
          style={{ marginVertical: 8, borderRadius: 16 }}
        />
      </View>

      {/* 2. Spiritual Rhythm */}
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline, marginTop: 16 }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>{t('spiritual_rhythm_caps')}</Text>
        <BarChart
          data={rhythmData}
          width={width - 70}
          height={180}
          fromZero={true}
          chartConfig={{
              ...chartConfig,
              color: (_opacity = 1) => T.accentDeep,
          }}
          verticalLabelRotation={0}
          style={{ marginVertical: 8, borderRadius: 16 }}
        />
      </View>

      {/* 3. Growth Mindset */}
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline, marginTop: 16 }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>{t('growth_themes_caps')}</Text>
        {pieData.length > 0 ? (
          <PieChart
            data={pieData}
            width={width - 70}
            height={160}
            chartConfig={chartConfig}
            accessor={"population"}
            backgroundColor={"transparent"}
            paddingLeft={"15"}
            center={[10, 0]}
            absolute
          />
        ) : (
          <View style={[styles.emptyChart, { backgroundColor: T.page + '40' }]}>
            <Text style={{ color: T.muted, fontSize: 12 }}>{t('explore_more_surahs')}</Text>
          </View>
        )}
      </View>

      {/* 4. Resilience & Depth */}
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline, marginTop: 16 }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>{t('depth_resilience_caps')}</Text>
        <ProgressChart
          data={scoreData}
          width={width - 70}
          height={160}
          strokeWidth={14}
          radius={36}
          chartConfig={{
            ...chartConfig,
            color: (_opacity = 1, i) => i === 0 ? T.accent : T.accentDeep,
          }}
          hideLegend={true}
        />
        <View style={styles.scoreInfo}>
            <View style={styles.scoreRow}>
                <View style={styles.labelGroup}>
                    <View style={[styles.dot, { backgroundColor: T.accent }]} />
                    <Text style={[styles.scoreLabel, { color: T.muted }]}>{t('resilience')}</Text>
                </View>
                <Text style={[styles.scoreVal, { color: T.ink }]}>
                    {Math.round(isFinite(journey.spiritual_resilience) ? journey.spiritual_resilience : 0)}%
                </Text>
            </View>
            <View style={styles.scoreRow}>
                <View style={styles.labelGroup}>
                    <View style={[styles.dot, { backgroundColor: T.accentDeep }]} />
                    <Text style={[styles.scoreLabel, { color: T.muted }]}>{t('tadabbur_index')}</Text>
                </View>
                <Text style={[styles.scoreVal, { color: T.ink }]}>
                    {Math.round(isFinite(journey.tadabbur_depth) ? journey.tadabbur_depth : 0)}%
                </Text>
            </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
    paddingBottom: 40,
  },
  card: {
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
  },
  cardTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
    textTransform: 'uppercase',
  },
  scoreInfo: {
      marginTop: 10,
      gap: 4,
  },
  scoreRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
  },
  scoreLabel: {
      fontSize: 12,
      fontWeight: '600',
  },
  labelGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
  },
  dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
  },
  scoreVal: {
      fontSize: 13,
      fontWeight: '700',
  },
  emptyChart: {
      height: 160,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 16,
      marginTop: 8,
  }
});
