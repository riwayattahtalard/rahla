// Each section of the Path is a landscape: dawn dunes, an oasis, dusk with
// lanterns, then a starry night. The themes cycle for longer programmes.
import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path, Circle, G, Polygon, Line } from 'react-native-svg';
import { khatamPoints } from './geometry';

export const SECTION_THEMES = [
  { key: 'dawn', bg: '#FFF1DC', band: '#FFE3C4', accent: '#E07A2F', onAccent: '#FFFFFF', deep: '#B35A18', ink: '#4A2E14', muted: '#9A7657', locked: '#E4D5C3', lockedDeep: '#C7B49E' },
  { key: 'oasis', bg: '#E4F5EC', band: '#CDEBDC', accent: '#159A78', onAccent: '#FFFFFF', deep: '#0C6F56', ink: '#12382C', muted: '#4F7D6C', locked: '#CFE0D7', lockedDeep: '#AFC6BA' },
  { key: 'dusk', bg: '#F1E6FF', band: '#E2D0F8', accent: '#8A55E8', onAccent: '#FFFFFF', deep: '#6231BA', ink: '#2F1B52', muted: '#7A68A0', locked: '#DDD3EC', lockedDeep: '#BFB1D6' },
  { key: 'night', bg: '#1C2146', band: '#141834', accent: '#F4C24F', onAccent: '#1C2146', deep: '#C69420', ink: '#F3EEDD', muted: '#A5A9CE', locked: '#353B6B', lockedDeep: '#262B55' },
];

export const sectionTheme = (index) => SECTION_THEMES[index % SECTION_THEMES.length];

// A palm silhouette, anchored at its foot (0,0), ~60 tall.
function Palm({ x, y, scale = 1, color }) {
  const s = { stroke: color, strokeWidth: 4, strokeLinecap: 'round', fill: 'none' };
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 0 C-2 -18 -1 -34 3 -48" {...s} strokeWidth={6} />
      <Path d="M3 -48 C-8 -58 -22 -58 -32 -50" {...s} />
      <Path d="M3 -48 C14 -58 28 -58 38 -50" {...s} />
      <Path d="M3 -48 C-4 -62 -12 -68 -22 -68" {...s} />
      <Path d="M3 -48 C10 -62 18 -68 28 -68" {...s} />
      <Path d="M3 -48 L4 -70" {...s} />
    </G>
  );
}

function Lantern({ x, len, color }) {
  return (
    <G>
      <Line x1={x} y1={0} x2={x} y2={len} stroke={color} strokeWidth={1.5} />
      <G transform={`translate(${x} ${len})`}>
        <Path d="M-6 0 L6 0 L4 -4 L-4 -4 Z" fill={color} />
        <Path d="M-9 2 L9 2 L12 14 L9 26 L-9 26 L-12 14 Z" fill={color} />
        <Path d="M-4 26 L4 26 L2 31 L-2 31 Z" fill={color} />
      </G>
    </G>
  );
}

/** Decorations behind a section: absolutely positioned, never intercepting touches. */
export function Scenery({ theme, width, height }) {
  const c = theme.accent;
  const soft = 0.16;
  let content = null;
  switch (theme.key) {
    case 'dawn':
      content = (
        <G opacity={soft}>
          <Circle cx={width - 56} cy={90} r={34} fill={c} />
          <Path d={`M0 ${height - 70} Q${width * 0.3} ${height - 120} ${width * 0.6} ${height - 70} T${width} ${height - 80} L${width} ${height} L0 ${height} Z`} fill={c} />
          <Path d={`M0 ${height - 30} Q${width * 0.45} ${height - 80} ${width} ${height - 30} L${width} ${height} L0 ${height} Z`} fill={theme.deep} />
        </G>
      );
      break;
    case 'oasis':
      content = (
        <G opacity={soft + 0.04}>
          {Array.from({ length: Math.ceil(height / 260) }, (_, i) => (
            <G key={i}>
              <Palm x={26} y={170 + i * 260} scale={0.9} color={c} />
              <Palm x={width - 28} y={300 + i * 260} scale={0.75} color={theme.deep} />
            </G>
          ))}
          <Path d={`M0 ${height - 40} Q${width / 2} ${height - 70} ${width} ${height - 40} L${width} ${height} L0 ${height} Z`} fill={c} />
        </G>
      );
      break;
    case 'dusk':
      content = (
        <G opacity={soft + 0.06}>
          {Array.from({ length: Math.ceil(height / 300) }, (_, i) => (
            <G key={i} transform={`translate(0 ${i * 300})`}>
              <Lantern x={24} len={120} color={c} />
              <Lantern x={52} len={70} color={theme.deep} />
              <Lantern x={width - 30} len={150} color={c} />
            </G>
          ))}
        </G>
      );
      break;
    default: // night
      content = (
        <G>
          <Path d="M58 58 A26 26 0 1 0 58 110 A20 20 0 1 1 58 58 Z" fill={c} opacity={0.35} />
          {Array.from({ length: Math.ceil(height / 28) }, (_, i) => {
            // deterministic scatter: the sky doesn't change between renders
            const x = (i * 97.3) % width;
            const y = (i * 61.7) % height;
            const r = 1 + ((i * 7) % 3) * 0.7;
            return i % 5 === 0
              ? <Polygon key={i} points={khatamPoints(x, y, r * 3, 0.5)} fill={c} opacity={0.45} />
              : <Circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.35} />;
          })}
        </G>
      );
  }
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {content}
    </Svg>
  );
}
