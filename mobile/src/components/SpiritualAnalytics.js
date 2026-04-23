import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { BarChart, PieChart } from 'react-native-chart-kit';

const { width } = Dimensions.get('window');

export default function SpiritualAnalytics({ journey, T }) {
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

  // 2. Category Data
  const pieData = journey.reading_stats?.map((s, i) => ({
    name: s.category,
    population: s.value,
    color: i === 0 ? T.accent : T.accentDeep,
    legendFontColor: T.ink,
    legendFontSize: 12
  })) || [];

  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>WEEKLY ACTIVITY</Text>
        <BarChart
          data={weeklyData}
          width={width - 70}
          height={220}
          yAxisLabel=""
          chartConfig={{
            backgroundColor: T.surface,
            backgroundGradientFrom: T.surface,
            backgroundGradientTo: T.surface,
            decimalPlaces: 0,
            color: (opacity = 1) => T.accent,
            labelColor: (opacity = 1) => T.muted,
            style: { borderRadius: 16 },
            propsForDots: {
              r: "6",
              strokeWidth: "2",
              stroke: T.accentDeep
            }
          }}
          verticalLabelRotation={0}
          style={{
            marginVertical: 8,
            borderRadius: 16
          }}
        />
      </View>

      <View style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline, marginTop: 16 }]}>
        <Text style={[styles.cardTitle, { color: T.ink }]}>ENGAGEMENT MIX</Text>
        <PieChart
          data={pieData}
          width={width - 70}
          height={180}
          chartConfig={{
            color: (opacity = 1) => T.accent,
          }}
          accessor={"population"}
          backgroundColor={"transparent"}
          paddingLeft={"15"}
          center={[10, 0]}
          absolute
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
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
  }
});
