import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Platform } from 'react-native';
import Animated, { Easing, FadeInDown, ZoomIn, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Touchable, Drift } from './motion';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IslamicPattern, Ornament } from './IslamicDesign';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, G } from 'react-native-svg';

export function AuthShell({ T, children }) {
  return (
    <View style={[styles.shell, { backgroundColor: T.page }]}>
      <Drift distance={60} duration={40000} style={styles.patternDrift}>
        <IslamicPattern color={T.accent} opacity={T.dark ? 0.05 : 0.07} size={60} />
      </Drift>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.delay(150).springify().damping(18)}>
            {children}
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

export function Field({ T, label, type = 'text', value, placeholder, trailing, onChangeText, secureTextEntry }) {
  const [focus, setFocus] = useState(false);
  // Border glides to the accent color on focus instead of snapping.
  const f = useSharedValue(0);
  useEffect(() => { f.value = withTiming(focus ? 1 : 0, { duration: 200 }); }, [focus]);
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(f.value, [0, 1], [T.hairlineStrong, T.accent]),
  }), [T.hairlineStrong, T.accent]);
  return (
    <View style={styles.fieldContainer}>
      <Text style={[styles.fieldLabel, { color: focus ? T.accentDeep : T.muted }]}>{label}</Text>
      <Animated.View style={[
        styles.fieldInputWrapper, 
        { backgroundColor: T.surface },
        borderStyle,
      ]}>
        <TextInput
          secureTextEntry={secureTextEntry}
          placeholder={placeholder}
          placeholderTextColor={T.subtle}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={[styles.input, { color: T.ink }]}
          autoCapitalize="none"
        />
        {trailing}
      </Animated.View>
    </View>
  );
}

export function Brand({ T }) {
  return (
    <View style={styles.brandContainer}>
      <Animated.View entering={ZoomIn.springify().damping(12)}>
      <SlowSpin>
      <Svg width="72" height="72" viewBox="0 0 72 72">
        <G fill="none" stroke={T.accent} strokeWidth="1">
          <Path d="M36 6 L43 21 L58 21 L50 36 L58 51 L43 51 L36 66 L29 51 L14 51 L22 36 L14 21 L29 21 Z" opacity="0.45" />
          <G transform="rotate(22.5 36 36)">
            <Path d="M36 13 L41 28 L56 28 L47 38 L52 52 L41 48 L36 60 L31 48 L20 52 L25 38 L16 28 L31 28 Z" opacity="0.7" />
          </G>
          <Circle cx="36" cy="36" r="11" />
        </G>
        <Circle cx="36" cy="36" r="2.5" fill={T.accent} />
      </Svg>
      </SlowSpin>
      </Animated.View>
      <Text style={[styles.brandArabic, { color: T.accent }]}>قُرآن</Text>
      <Text style={[styles.brandEnglish, { color: T.ink }]}>Quran</Text>
    </View>
  );
}

// The brand star turns very slowly, like a gently moving compass rose.
function SlowSpin({ children }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withRepeat(withTiming(360, { duration: 60000, easing: Easing.linear }), -1, false);
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  patternDrift: { position: 'absolute', top: -60, left: -60, right: 0, bottom: 0 },
  shell: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
  },
  fieldContainer: {
    marginTop: 14,
  },
  fieldLabel: {
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    fontWeight: '600',
    marginBottom: 6,
    paddingLeft: 4,
  },
  fieldInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  brandContainer: {
    alignItems: 'center',
  },
  brandArabic: {
    fontSize: 30,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Amiri' : 'serif',
    marginTop: 10,
  },
  brandEnglish: {
    fontSize: 30,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Cormorant Garamond' : 'serif',
    marginTop: -4,
  }
});
