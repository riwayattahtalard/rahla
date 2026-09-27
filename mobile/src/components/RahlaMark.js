// The Rahla brand mark (same drawing as the app icon): a gold 8-pointed khatam
// star with a winding road leading to a small glowing star.
import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Polygon, Path, Circle, ClipPath, G } from 'react-native-svg';
import { khatamPoints } from '../path/geometry';

const ROAD = 'M 330 800 C 330 640, 540 680, 530 540 S 640 400, 612 318';

export default function RahlaMark({ size = 120, road = '#0B4A3B' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="120 150 784 784">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#F8E2A6" />
          <Stop offset="0.5" stopColor="#E2B458" />
          <Stop offset="1" stopColor="#A97820" />
        </LinearGradient>
        <RadialGradient id={`l${id}`}>
          <Stop offset="0" stopColor="#FFF6DA" />
          <Stop offset="0.4" stopColor="#F6DB9A" stopOpacity="0.5" />
          <Stop offset="1" stopColor="#F6DB9A" stopOpacity="0" />
        </RadialGradient>
        <ClipPath id={`k${id}`}>
          <Polygon points={khatamPoints(512, 540, 370)} />
        </ClipPath>
      </Defs>
      <Polygon points={khatamPoints(512, 540, 370)} fill={`url(#g${id})`} />
      <G clipPath={`url(#k${id})`}>
        <Path d={ROAD} fill="none" stroke={road} strokeWidth={64} strokeLinecap="round" />
        <Path d={ROAD} fill="none" stroke="#F6DB9A" strokeWidth={10} strokeLinecap="round" strokeDasharray="3 36" />
      </G>
      <Circle cx="612" cy="300" r="92" fill={`url(#l${id})`} />
      <Polygon points={khatamPoints(612, 300, 50, 0.5)} fill="#FFF6DA" />
    </Svg>
  );
}
