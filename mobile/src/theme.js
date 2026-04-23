import React from 'react';
import { View, Text, StyleSheet, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const THEMES = {
  rose: {
    name: 'Rose',
    page: '#FAF2EC',
    surface: '#FFF7F1',
    surfaceDeep: '#F3E6DC',
    ink: '#3B2A26',
    muted: '#8A7068',
    subtle: '#B89D93',
    accent: '#C99A8F',
    accentDeep: '#A8776A',
    hairline: 'rgba(59,42,38,0.08)',
    hairlineStrong: 'rgba(59,42,38,0.14)',
    dark: false,
  },
  neutral: {
    name: 'Sand',
    page: '#F4EEE4',
    surface: '#FBF6EC',
    surfaceDeep: '#E8DFCE',
    ink: '#2C2620',
    muted: '#7A6F5F',
    subtle: '#A89A84',
    accent: '#B88A5C',
    accentDeep: '#8B6536',
    hairline: 'rgba(44,38,32,0.08)',
    hairlineStrong: 'rgba(44,38,32,0.14)',
    dark: false,
  },
  emerald: {
    name: 'Emerald',
    page: '#0A120F', // Deeper black-emerald
    surface: '#121F1A', 
    surfaceDeep: '#050A08',
    ink: '#F1F1F1',
    muted: '#8A9A93',
    subtle: '#4D5E57',
    accent: '#E6C17A', // More vibrant gold
    accentDeep: '#C29D55',
    hairline: 'rgba(255,255,255,0.05)',
    hairlineStrong: 'rgba(255,255,255,0.12)',
    dark: true,
  },

  blue: {
    name: 'Serene',
    page: '#ECF0F2',
    surface: '#F7FAFB',
    surfaceDeep: '#DDE5E8',
    ink: '#23323A',
    muted: '#6C8088',
    subtle: '#9FB1B8',
    accent: '#6F98A8',
    accentDeep: '#4A7686',
    hairline: 'rgba(35,50,58,0.08)',
    hairlineStrong: 'rgba(35,50,58,0.14)',
    dark: false,
  },
};

export function Page({ T, children, pad = true, scroll = true }) {
  const containerStyle = { flex: 1, backgroundColor: T.page };
  
  if (!scroll) {
    return (
      <SafeAreaView style={containerStyle}>
        {children}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={containerStyle}>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: 100,
          paddingTop: pad ? 20 : 0,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Typography({ children, style, variant = 'body', T }) {
  const baseStyle = {
    color: T.ink,
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'sans-serif',
  };

  const variants = {
    title: { fontSize: 32, fontWeight: '500', fontStyle: 'italic' },
    heading: { fontSize: 22, fontWeight: '500' },
    body: { fontSize: 16 },
    caption: { fontSize: 12, color: T.muted },
    arabic: { fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif', fontSize: 24, textAlign: 'right' },
  };

  return <Text style={[baseStyle, variants[variant], style]}>{children}</Text>;
}
