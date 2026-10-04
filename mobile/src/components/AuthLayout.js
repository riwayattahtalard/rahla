import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView } from 'react-native';
import Animated, { FadeInDown, ZoomIn, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Drift } from './motion';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IslamicPattern } from './IslamicDesign';
import RahlaMark from './RahlaMark';
import { FONTS } from '../fonts';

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

// What the keyboard and the password manager (autofill) need for each kind of field.
const FIELD_TYPES = {
  text: {},
  name: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' },
  email: { keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress' },
  password: { autoComplete: 'current-password', textContentType: 'password' },
  'new-password': { autoComplete: 'new-password', textContentType: 'newPassword' },
  code: { keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode', maxLength: 6 },
};

export function Field({ T, label, type = 'text', value, placeholder, trailing, onChangeText, secureTextEntry }) {
  const [focus, setFocus] = useState(false);
  // Border glides to the accent color on focus instead of snapping.
  const f = useSharedValue(0);
  useEffect(() => { f.value = withTiming(focus ? 1 : 0, { duration: 200 }); }, [f, focus]);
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
          autoCorrect={false}
          accessibilityLabel={label}
          {...(FIELD_TYPES[type] || {})}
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
      <RahlaMark size={76} />
      </Animated.View>
      <Text style={[styles.brandArabic, { color: T.accent }]}>رِحلة</Text>
      <Text style={[styles.brandEnglish, { color: T.ink }]}>Rahla</Text>
    </View>
  );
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
    fontFamily: FONTS.arabic,
    marginTop: 10,
  },
  brandEnglish: {
    fontSize: 30,
    fontFamily: FONTS.serifItalic,
    marginTop: -4,
  }
});
