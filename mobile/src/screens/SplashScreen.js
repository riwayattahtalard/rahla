import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Text, Platform, Easing } from 'react-native';
import { Touchable } from '../components/motion';
import Svg, { G, Path, Circle } from 'react-native-svg';
import { IslamicPattern, Ornament } from '../components/IslamicDesign';
import { useLanguage } from '../context/LanguageContext';

export default function SplashScreen({ T, onDone }) {
  const { t } = useLanguage();
  // Animation Values
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.85)).current;
  const iconRotate = useRef(new Animated.Value(0)).current; // -30 to 0 deg
  
  const pulseOpacity = useRef(new Animated.Value(0)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;
  
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkTranslateY = useRef(new Animated.Value(12)).current;
  
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaTranslateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    // --- Phase 1: Icon Entrance (0ms) ---
    Animated.parallel([
      Animated.timing(iconOpacity, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
        easing: Easing.bezier(0.2, 0.7, 0.2, 1),
      }),
      Animated.timing(iconScale, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
        easing: Easing.bezier(0.2, 0.7, 0.2, 1),
      }),
      Animated.timing(iconRotate, {
        toValue: 1, // 1 represents 0 degrees (from -30)
        duration: 1200,
        useNativeDriver: true,
        easing: Easing.bezier(0.2, 0.7, 0.2, 1),
      })
    ]).start();

    // --- Phase 2: Wordmark & Pulse (900ms) ---
    setTimeout(() => {
      // Pulse Animation
      pulseOpacity.setValue(0.15);
      Animated.parallel([
        Animated.timing(pulseOpacity, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseScale, {
          toValue: 6,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]).start();

      // Wordmark Slide
      Animated.parallel([
        Animated.timing(wordmarkOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
          easing: Easing.bezier(0.2, 0.7, 0.2, 1),
        }),
        Animated.timing(wordmarkTranslateY, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
          easing: Easing.bezier(0.2, 0.7, 0.2, 1),
        }),
      ]).start();
    }, 900);

    // --- Phase 3: CTA Button (1700ms) ---
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(ctaOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(ctaTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start();
    }, 1700);

  }, []);

  const spin = iconRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-30deg', '0deg']
  });

  return (
    <View style={[styles.container, { backgroundColor: T.page }]}>
      <IslamicPattern color={T.accent} opacity={T.dark ? 0.07 : 0.09} size={68} />

      {/* Ornamental Mark */}
      <View style={styles.ornamentContainer}>
        <Animated.View style={{
          opacity: iconOpacity,
          transform: [{ scale: iconScale }, { rotate: spin }]
        }}>
          <Svg width="180" height="180" viewBox="0 0 180 180">
            <G fill="none" stroke={T.accent} strokeWidth="1">
              <Path d="M90 18 L108 54 L144 54 L126 90 L144 126 L108 126 L90 162 L72 126 L36 126 L54 90 L36 54 L72 54 Z" opacity="0.5" />
              <Path d="M90 30 L101 65 L136 65 L116 90 L136 115 L101 115 L90 150 L79 115 L44 115 L64 90 L44 65 L79 65 Z" />
              <Circle cx="90" cy="90" r="28" opacity="0.3" />
              <Circle cx="90" cy="90" r="18" />
            </G>
            <Circle cx="90" cy="90" r="4" fill={T.accent} />
          </Svg>
        </Animated.View>

        {/* Pulse effect */}
        <Animated.View style={[
          styles.pulse, 
          { 
            backgroundColor: T.accent, 
            opacity: pulseOpacity,
            transform: [{ scale: pulseScale }]
          }
        ]} />
      </View>

      {/* Wordmark */}
      <Animated.View style={[
        styles.wordmark, 
        { 
          opacity: wordmarkOpacity, 
          transform: [{ translateY: wordmarkTranslateY }] 
        }
      ]}>
        <Text style={[styles.arabicTitle, { color: T.accent }]}>قُرآن</Text>
        <Text style={[styles.englishTitle, { color: T.ink }]}>Quran</Text>
        <Ornament color={T.accent} width={90} style={{ marginVertical: 14 }} />
        <Text style={[styles.subtitle, { color: T.muted }]}>{t('islamic_companion_caps')}</Text>
      </Animated.View>

      {/* CTA */}
      <Animated.View style={[
        styles.cta, 
        { 
          opacity: ctaOpacity, 
          transform: [{ translateY: ctaTranslateY }] 
        }
      ]}>
        <Touchable onPress={onDone} style={[styles.button, { backgroundColor: T.ink }]}>
          <Text style={[styles.buttonText, { color: T.page }]}>{t('bismillah_begin_caps')}</Text>
        </Touchable>
        <Text style={[styles.bismillah, { color: T.muted }]}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ornamentContainer: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  wordmark: {
    alignItems: 'center',
    marginTop: 28,
  },
  arabicTitle: {
    fontSize: 44,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  },
  englishTitle: {
    fontSize: 44,
    fontWeight: '500',
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
    marginTop: 2,
  },
  subtitle: {
    fontSize: 10,
    letterSpacing: 3.5,
    fontWeight: '600',
  },
  cta: {
    position: 'absolute',
    bottom: 60,
    alignItems: 'center',
  },
  button: {
    paddingHorizontal: 44,
    paddingVertical: 14,
    borderRadius: 999,
    marginBottom: 12,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  bismillah: {
    fontSize: 16,
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
  }
});
