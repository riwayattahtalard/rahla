// The three home-screen widgets, drawn with react-native-android-widget
// primitives (rendered natively by Android, not by React Native).
import React from 'react';
import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';
import { khatamPoints } from '../path/geometry';

const FLAME = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
<path fill="#FFFFFF" d="M12.8 2.2c.6 3.1-1.3 4.9-2.6 6.6-1 1.3-1.5 2.6-.9 3.9.5 1 1.6 1.4 2.5 1 1.2-.5 1.5-2 1-3.4 2.4 1.5 3.9 3.8 3.9 6.3 0 3.3-2.6 5.4-5.7 5.4-3.4 0-6-2.4-6-5.9 0-3.2 1.9-5.3 3.5-7.2 1.7-2 3.3-3.9 4.3-6.7z"/></svg>`;

const star = (color, opacity) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
<polygon points="${khatamPoints(50, 50, 48)}" fill="${color}" fill-opacity="${opacity}"/></svg>`;

const Bar = ({ progress, color, track, height = 6 }) => (
  <FlexWidget style={{ width: 'match_parent', height, backgroundColor: track, borderRadius: height / 2, flexDirection: 'row' }}>
    <FlexWidget style={{ flex: Math.max(0.001, progress), height, backgroundColor: color, borderRadius: height / 2 }} />
    <FlexWidget style={{ flex: Math.max(0.001, 1 - progress), height }} />
  </FlexWidget>
);

export function StreakWidget({ model }) {
  if (model.empty) {
    return (
      <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, padding: 12, justifyContent: 'center', alignItems: 'center', backgroundGradient: { from: '#FF9A3D', to: '#E0561B', orientation: 'TL_BR' } }}>
        <SvgWidget svg={FLAME} style={{ width: 34, height: 34 }} />
        <TextWidget text={model.title} style={{ fontSize: 12, color: '#FFFFFF', textAlign: 'center', marginTop: 6 }} />
      </FlexWidget>
    );
  }
  const bg = model.met ? { from: '#34B278', to: '#138A5C' } : { from: '#FF9A3D', to: '#E0561B' };
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, padding: 14, justifyContent: 'space-between', backgroundGradient: { ...bg, orientation: 'TL_BR' } }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <SvgWidget svg={FLAME} style={{ width: 30, height: 30 }} />
        <TextWidget text={String(model.streak)} style={{ fontSize: 34, fontWeight: 'bold', color: '#FFFFFF', marginLeft: 6 }} />
      </FlexWidget>
      <TextWidget text={model.daysLabel} style={{ fontSize: 12, color: '#FFFFFF', fontWeight: '600' }} />
      <FlexWidget style={{ width: 'match_parent' }}>
        <Bar progress={model.progress} color="#FFFFFF" track="#FFFFFF55" />
        <TextWidget text={model.goalLabel} style={{ fontSize: 11, color: '#FFFFFF', marginTop: 5 }} maxLines={1} />
      </FlexWidget>
    </FlexWidget>
  );
}

export function PrayerWidget({ model }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, padding: 14, flexDirection: 'row', backgroundGradient: { from: '#127A66', to: '#0A3D33', orientation: 'TL_BR' } }}>
      <FlexWidget style={{ flex: 1, height: 'match_parent', justifyContent: 'space-between' }}>
        <TextWidget text={model.title.toUpperCase()} style={{ fontSize: 10, color: '#FFFFFFB3', letterSpacing: 1, fontWeight: 'bold' }} />
        <FlexWidget>
          <TextWidget text={model.name} style={{ fontSize: 20, color: '#FFFFFF', fontWeight: 'bold' }} maxLines={1} />
          <TextWidget text={model.time} style={{ fontSize: 30, color: '#F4C24F', fontWeight: 'bold' }} />
        </FlexWidget>
        <TextWidget text={`${model.in}${model.city ? ` · ${model.city}` : ''}`} style={{ fontSize: 11, color: '#FFFFFFCC' }} maxLines={1} />
      </FlexWidget>
      <FlexWidget style={{ height: 'match_parent', justifyContent: 'space-between', marginLeft: 12 }}>
        {model.day.map((p) => (
          <FlexWidget key={p.key} style={{ flexDirection: 'row', justifyContent: 'space-between', width: 104, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: p.next ? '#FFFFFF26' : '#00000000' }}>
            <TextWidget text={p.name} style={{ fontSize: 12, color: p.passed ? '#FFFFFF73' : '#FFFFFF' }} maxLines={1} />
            <TextWidget text={p.time} style={{ fontSize: 12, color: p.passed ? '#FFFFFF73' : '#FFFFFF', fontWeight: p.next ? 'bold' : 'normal' }} />
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  );
}

export function VerseWidget({ model }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, padding: 14, backgroundColor: '#FBF6EC', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <SvgWidget svg={star('#B98309', 0.9)} style={{ width: 14, height: 14 }} />
        <TextWidget text={model.title.toUpperCase()} style={{ fontSize: 10, color: '#8B6536', letterSpacing: 1, fontWeight: 'bold', marginLeft: 6 }} />
      </FlexWidget>
      {model.empty ? (
        <TextWidget text={model.hint} style={{ fontSize: 13, color: '#6B5A45' }} />
      ) : (
        <FlexWidget style={{ width: 'match_parent' }}>
          <TextWidget text={model.text} style={{ fontSize: 19, color: '#2C2620', fontFamily: 'Amiri_400Regular', textAlign: 'right', width: 'match_parent' }} maxLines={3} truncate="END" />
          {!!model.translation && (
            <TextWidget text={model.translation} style={{ fontSize: 11, color: '#6B5A45', marginTop: 4 }} maxLines={2} truncate="END" />
          )}
        </FlexWidget>
      )}
      {!model.empty && <TextWidget text={model.ref} style={{ fontSize: 10, color: '#8B6536', fontWeight: 'bold' }} />}
    </FlexWidget>
  );
}
