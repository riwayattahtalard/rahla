// Small UI glyphs drawn as SVG (the app uses Ionicons; these are look-alikes).
import React from "react";

type P = { size: number; color: string; style?: React.CSSProperties };

export const StarIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path
      d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"
      fill={color}
      strokeLinejoin="round"
    />
  </svg>
);

export const LockIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <rect x="5" y="10.5" width="14" height="10.5" rx="2.4" fill={color} />
    <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" stroke={color} strokeWidth="2.4" fill="none" />
  </svg>
);

export const TrophyIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M7 3h10v5.5a5 5 0 0 1-10 0z" fill={color} />
    <path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" stroke={color} strokeWidth="1.8" fill="none" />
    <path d="M10.5 13h3v3.5h-3zM8 17h8l.8 3.5H7.2z" fill={color} />
  </svg>
);

export const FlameIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path
      d="M12 2.5c.6 3.3 4.2 5.4 5.6 8.6 1.6 3.7-.6 9.4-5.6 9.4s-7.2-5.7-5.6-9.4c.6-1.3 1.6-2.4 2.3-3.3.3 1.4.9 2.4 1.9 3 0-3 .3-5.8 1.4-8.3z"
      fill={color}
    />
    <path d="M12 13.2c1.5 1.5 2.7 2.7 2.3 4.6-.3 1.2-1.2 1.9-2.3 1.9s-2-.7-2.3-1.9c-.4-1.9.8-3.1 2.3-4.6z" fill="#FFE2B8" />
  </svg>
);

export const MicIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill={color} />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5M8.5 21h7" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>
);

export const CheckIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const BackIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M19 12H5.5M11 5.5L4.5 12l6.5 6.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const BookIcon: React.FC<P> = ({ size, color, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}>
    <path d="M12 6.5C9.5 4.8 6.5 4.5 3 5v13.5c3.5-.5 6.5-.2 9 1.5 2.5-1.7 5.5-2 9-1.5V5c-3.5-.5-6.5-.2-9 1.5zM12 6.5V20" stroke={color} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
  </svg>
);

/** Android-style status bar icons: signal, wifi, battery. */
export const StatusIcons: React.FC<{ height: number; color: string }> = ({ height, color }) => (
  <svg height={height} width={height * 4.2} viewBox="0 0 84 20">
    <rect x="0" y="12" width="3.6" height="6" rx="1" fill={color} />
    <rect x="5.4" y="9" width="3.6" height="9" rx="1" fill={color} />
    <rect x="10.8" y="6" width="3.6" height="12" rx="1" fill={color} />
    <rect x="16.2" y="3" width="3.6" height="15" rx="1" fill={color} opacity="0.45" />
    <path d="M28 8.5a13 13 0 0 1 17 0M31 11.8a8.5 8.5 0 0 1 11 0M34.2 15a4 4 0 0 1 4.6 0" stroke={color} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    <rect x="52" y="4" width="26" height="12" rx="3.5" fill="#33D06A" />
    <rect x="79" y="7.5" width="2.6" height="5" rx="1" fill={color} />
  </svg>
);
