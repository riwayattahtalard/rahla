// Shared motion kit built on Reanimated: every animation here runs on the UI
// thread, so it stays smooth even while JS is busy (fetching, audio, etc.).
// Layout animations respect the OS "Reduce motion" setting by default.
import React, { forwardRef, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const SPRING = { damping: 16, stiffness: 180, mass: 0.8 };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Drop-in replacement for TouchableOpacity: `style` lands on the touchable itself
 * (same layout), and pressing dims + gently scales it. `activeOpacity={1}` turns
 * feedback off, as with TouchableOpacity. Pass `haptic` for a selection tick.
 */
export const Touchable = forwardRef(function Touchable(
  { style, activeOpacity = 0.85, scaleTo = 0.97, haptic = false, onPressIn, onPressOut, onPress, children, ...rest },
  ref,
) {
  const pressed = useSharedValue(0);
  const flat = StyleSheet.flatten(style) || {};
  const baseOpacity = flat.opacity ?? 1;
  const feedback = activeOpacity < 1;
  // Don't clobber a transform the caller set; only animate opacity then.
  const canScale = feedback && !flat.transform;
  const animatedStyle = useAnimatedStyle(() => {
    const o = baseOpacity * interpolate(pressed.value, [0, 1], [1, feedback ? activeOpacity : 1]);
    return canScale
      ? { opacity: o, transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scaleTo]) }] }
      : { opacity: o };
  }, [baseOpacity, feedback, canScale, activeOpacity, scaleTo]);

  return (
    <AnimatedPressable
      ref={ref}
      {...rest}
      style={[style, animatedStyle]}
      onPressIn={(e) => { pressed.value = withTiming(1, { duration: 90 }); onPressIn?.(e); }}
      onPressOut={(e) => { pressed.value = withSpring(0, SPRING); onPressOut?.(e); }}
      onPress={onPress && ((e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress(e);
      })}
    >
      {children}
    </AnimatedPressable>
  );
});

/**
 * Fades + slides a block in. Pass `index` to stagger siblings. Items past `cap`
 * (usually off-screen) render immediately so long lists don't wait for seconds.
 */
export function Reveal({ index = 0, delay = 70, cap = 14, children, style }) {
  if (index >= cap) return <View style={style}>{children}</View>;
  const entering = FadeInDown.delay(index * delay).springify().damping(18).mass(0.9);
  // The fade-in animates opacity: a block that is itself translucent gets a
  // wrapper, or Reanimated would overwrite its opacity.
  if (StyleSheet.flatten(style)?.opacity !== undefined) {
    return <Animated.View entering={entering}><View style={style}>{children}</View></Animated.View>;
  }
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

/** Pressable that shrinks slightly under the finger, with optional haptic tick.
 *  `style` styles the animated content; `containerStyle` the outer touch target (e.g. flex: 1). */
export function PressableScale({ onPress, style, containerStyle, children, scaleTo = 0.96, haptic = 'light', disabled, ...rest }) {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, scaleTo]) }],
  }));

  return (
    <Pressable
      {...rest}
      style={containerStyle}
      disabled={disabled}
      onPressIn={() => { pressed.value = withSpring(1, SPRING); }}
      onPressOut={() => { pressed.value = withSpring(0, SPRING); }}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Gentle breathing scale loop — for live indicators (flame, "now" dot). */
export function Pulse({ children, to = 1.12, duration = 1400, style }) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withRepeat(
      withSequence(
        withTiming(to, { duration, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
  }, [to, duration, s]);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

/** Horizontal progress bar that animates to `progress` (0..1). */
export function ProgressBar({ progress, color, track, height = 4, style }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, progress || 0)), {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [p, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, fill]} />
    </View>
  );
}

/** Number that counts up to `value` (ease-out). */
export function CountUp({ value = 0, duration = 900, style, suffix = '' }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const target = Number(value) || 0;
    if (target === 0) { setShown(0); return; }
    let frame;
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      setShown(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <Text style={style}>{shown}{suffix}</Text>;
}

/** Placeholder block that softly pulses while content loads. */
export function Skeleton({ width = '100%', height = 16, radius = 10, color, style }) {
  const o = useSharedValue(0.45);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [o]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: color }, animatedStyle, style]} />
  );
}

/** Endless slow drift, used to make background patterns feel alive. */
export function Drift({ distance = 48, duration = 24000, style, children }) {
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withRepeat(withTiming(distance, { duration, easing: Easing.linear }), -1, false);
  }, [distance, duration, x]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: x.value }],
  }));
  return <Animated.View pointerEvents="none" style={[style, animatedStyle]}>{children}</Animated.View>;
}

/** Celebration burst: dots fly outward and fade each time `trigger` changes (ignores the first render). */
export function Burst({ trigger, color, count = 14, radius = 140, size = 7 }) {
  const t = useSharedValue(1);
  const first = React.useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    t.value = 0;
    t.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [t, trigger]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%' }}>
      {Array.from({ length: count }).map((_, i) => (
        <BurstDot key={i} t={t} angle={(i / count) * Math.PI * 2} radius={radius * (i % 2 ? 0.8 : 1)} color={color} size={i % 3 ? size : size * 1.5} />
      ))}
    </View>
  );
}

function BurstDot({ t, angle, radius, color, size }) {
  const style = useAnimatedStyle(() => ({
    opacity: t.value >= 1 ? 0 : interpolate(t.value, [0, 0.15, 1], [0, 1, 0]),
    transform: [
      { translateX: Math.cos(angle) * radius * t.value - size / 2 },
      { translateY: Math.sin(angle) * radius * t.value - size / 2 },
      { scale: interpolate(t.value, [0, 1], [1.2, 0.3]) },
    ],
  }));
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/**
 * Answer feedback wrapper: shakes when `state` becomes 'wrong', pops when it
 * becomes 'correct'. Put layout (width, flex…) on `style`.
 */
export function Feedback({ state, style, children }) {
  const x = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    if (state === 'wrong') {
      x.value = withSequence(
        withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }),
        withTiming(-7, { duration: 50 }), withTiming(7, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
    } else if (state === 'correct') {
      s.value = withSequence(withTiming(1.06, { duration: 120 }), withSpring(1, { damping: 8, stiffness: 220 }));
    }
  }, [s, state, x]);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: s.value }] }));
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
