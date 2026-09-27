// Circular progress ring (daily goal, unit strength).
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ringDash } from './geometry';

export default function Ring({ size = 44, stroke = 5, progress = 0, color, track, children }) {
  const r = (size - stroke) / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={ringDash(r, progress)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}
