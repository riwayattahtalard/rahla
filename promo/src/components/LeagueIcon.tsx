// League medallions, ported from mobile/src/path/LeagueIcon.js (react-native-svg → web SVG).
import React, { useId } from "react";
import { khatamPoints } from "../geometry";

export const LEAGUES = [
  { key: "seed", colors: ["#EBD3AC", "#A87C4F"], emblem: "#FFFFFF" },
  { key: "sprout", colors: ["#A6E8B7", "#2E9E63"], emblem: "#FFFFFF" },
  { key: "palm", colors: ["#86E0D2", "#137A72"], emblem: "#FFFFFF" },
  { key: "lantern", colors: ["#FFDB8E", "#D9731A"], emblem: "#FFFFFF" },
  { key: "crescent", colors: ["#C3CBFF", "#4A52C6"], emblem: "#FFFFFF" },
  { key: "star", colors: ["#3B4196", "#11143A"], emblem: "#FFD66B" },
] as const;

const Emblem: React.FC<{ tier: string; color: string; ink: string }> = ({ tier, color, ink }) => {
  const stroke = {
    stroke: color,
    strokeWidth: 4.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  switch (tier) {
    case "seed":
      return (
        <g>
          <path d="M50 30 C60 41 62 53 50 68 C38 53 40 41 50 30 Z" fill={color} />
          <path d="M50 37 L50 61" stroke={ink} strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
        </g>
      );
    case "sprout":
      return (
        <g>
          <path d="M50 70 L50 44" {...stroke} />
          <path d="M50 54 C40 54 33 46 33 36 C44 36 50 43 50 54 Z" fill={color} />
          <path d="M50 47 C59 47 67 40 67 30 C56 30 50 37 50 47 Z" fill={color} />
        </g>
      );
    case "palm":
      return (
        <g>
          <path d="M50 71 C48.5 61 48.5 52 51 43" {...stroke} strokeWidth={5.5} />
          <path d="M51 42 C44 34 36 34 29 40" {...stroke} />
          <path d="M51 42 C58 34 66 34 73 40" {...stroke} />
          <path d="M51 42 C46 33 41 29 34 29" {...stroke} />
          <path d="M51 42 C56 33 61 29 68 29" {...stroke} />
          <path d="M51 42 L51 26" {...stroke} />
          <path d="M33 73 Q50 67 67 73" {...stroke} strokeWidth={3.5} />
        </g>
      );
    default:
      return null;
  }
};

export const LeagueIcon: React.FC<{ tier: number; size: number; style?: React.CSSProperties }> = ({
  tier,
  size,
  style,
}) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const league = LEAGUES[tier];
  const [light, dark] = league.colors;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", ...style }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <polygon points={khatamPoints(50, 53, 47)} fill={dark} opacity={0.55} />
      <polygon
        points={khatamPoints(50, 50, 47)}
        fill={`url(#g${id})`}
        stroke="#FFFFFF"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="31" fill="#FFFFFF" opacity={0.12} />
      <Emblem tier={league.key} color={league.emblem} ink={dark} />
    </svg>
  );
};
