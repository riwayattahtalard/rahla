// League medallions: an 8-pointed khatam star in the tier's colours with its
// emblem drawn inside. Vector (react-native-svg): crisp at any size, no assets.
//
//   seed 🌱 → sprout → palm 🌴 → lantern 🏮 → crescent 🌙 → star ⭐
import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Stop, Polygon, Circle, Path, G } from 'react-native-svg';
import { khatamPoints } from './geometry';

export const LEAGUES = [
  { key: 'seed', colors: ['#EBD3AC', '#A87C4F'], emblem: '#FFFFFF' },
  { key: 'sprout', colors: ['#A6E8B7', '#2E9E63'], emblem: '#FFFFFF' },
  { key: 'palm', colors: ['#86E0D2', '#137A72'], emblem: '#FFFFFF' },
  { key: 'lantern', colors: ['#FFDB8E', '#D9731A'], emblem: '#FFFFFF' },
  { key: 'crescent', colors: ['#C3CBFF', '#4A52C6'], emblem: '#FFFFFF' },
  { key: 'star', colors: ['#3B4196', '#11143A'], emblem: '#FFD66B' },
];

const LOCKED = { colors: ['#D9D6D0', '#A9A49B'], emblem: '#F4F2EE' };

// Emblems in a 100×100 box, centred on (50, 50).
function Emblem({ tier, color, ink }) {
  const stroke = { stroke: color, strokeWidth: 4.5, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  switch (tier) {
    case 'seed':
      return (
        <G>
          <Path d="M50 30 C60 41 62 53 50 68 C38 53 40 41 50 30 Z" fill={color} />
          <Path d="M50 37 L50 61" stroke={ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        </G>
      );
    case 'sprout':
      return (
        <G>
          <Path d="M50 70 L50 44" {...stroke} />
          <Path d="M50 54 C40 54 33 46 33 36 C44 36 50 43 50 54 Z" fill={color} />
          <Path d="M50 47 C59 47 67 40 67 30 C56 30 50 37 50 47 Z" fill={color} />
        </G>
      );
    case 'palm':
      return (
        <G>
          <Path d="M50 71 C48.5 61 48.5 52 51 43" {...stroke} strokeWidth={5.5} />
          <Path d="M51 42 C44 34 36 34 29 40" {...stroke} />
          <Path d="M51 42 C58 34 66 34 73 40" {...stroke} />
          <Path d="M51 42 C46 33 41 29 34 29" {...stroke} />
          <Path d="M51 42 C56 33 61 29 68 29" {...stroke} />
          <Path d="M51 42 L51 26" {...stroke} />
          <Path d="M33 73 Q50 67 67 73" {...stroke} strokeWidth={3.5} />
        </G>
      );
    case 'lantern':
      return (
        <G>
          <Circle cx="50" cy="27" r="3" stroke={color} strokeWidth={2.5} fill="none" />
          <Path d="M44 35 L56 35 L53 30.5 L47 30.5 Z" fill={color} />
          <Path d="M41 37 L59 37 L63 50 L59 63 L41 63 L37 50 Z" fill={color} />
          <Path d="M50 39 L50 61 M39.5 50 L60.5 50" stroke={ink} strokeWidth={2.2} opacity={0.5} />
          <Path d="M45 63 L55 63 L52.5 69 L47.5 69 Z" fill={color} />
        </G>
      );
    case 'crescent':
      return (
        <G>
          <Path d="M56 31 A20 20 0 1 0 56 69 A15.5 15.5 0 1 1 56 31 Z" fill={color} />
          <Polygon points={khatamPoints(65, 41, 6.5, 0.5)} fill={color} />
        </G>
      );
    default: // star
      return (
        <G>
          <Polygon points={khatamPoints(50, 50, 23)} fill={color} />
          <Circle cx="50" cy="50" r="8" fill={ink} />
          <Circle cx="50" cy="50" r="3.5" fill={color} />
        </G>
      );
  }
}

/**
 * <LeagueIcon tier={2} size={64} /> — `tier` is an index into LEAGUES (or a
 * key). `locked` draws the tier greyed out (not reached yet).
 */
export default function LeagueIcon({ tier = 0, size = 48, locked = false }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const league = typeof tier === 'string' ? LEAGUES.find((l) => l.key === tier) || LEAGUES[0] : LEAGUES[tier] || LEAGUES[0];
  const look = locked ? LOCKED : league;
  const [light, dark] = look.colors;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {/* depth: the same star, darker, a little lower */}
      <Polygon points={khatamPoints(50, 53, 47)} fill={dark} opacity={0.55} />
      <Polygon points={khatamPoints(50, 50, 47)} fill={`url(#g${id})`} stroke="#FFFFFF" strokeWidth={2.5} strokeLinejoin="round" />
      <Circle cx="50" cy="50" r="31" fill="#FFFFFF" opacity={0.12} />
      <Emblem tier={league.key} color={look.emblem} ink={dark} />
    </Svg>
  );
}
