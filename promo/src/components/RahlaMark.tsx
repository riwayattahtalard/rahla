import { getLength, getPointAtLength } from "@remotion/paths";
import React, { useId } from "react";
import { khatamPoints } from "../geometry";

// The app icon (store/android/rahla-mark.svg) without its green square:
// a gold khatam star crossed by a winding road that ends on a glowing star.
const STAR = khatamPoints(512, 540, 370);
const ROAD = "M 330 800 C 330 640, 540 680, 530 540 S 640 400, 612 318";
const ROAD_LENGTH = getLength(ROAD);
const END_STAR = khatamPoints(612, 300, 50, 0.5);

type Props = {
  readonly size: number;
  /** 0 → 1: the star spins and grows in. */
  readonly star?: number;
  /** 0 → 1: the road draws itself from the bottom to the top. */
  readonly road?: number;
  /** 0 → 1: the star at the end of the road lights up. */
  readonly glint?: number;
  /** Slow rotation of the end star, in degrees. */
  readonly twinkle?: number;
  readonly style?: React.CSSProperties;
};

export const RahlaMark: React.FC<Props> = ({ size, star = 1, road = 1, glint = 1, twinkle = 0, style }) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const head = getPointAtLength(ROAD, ROAD_LENGTH * Math.min(1, Math.max(0, road)));
  const drawing = head !== null && road > 0.001 && road < 0.999;

  return (
    <svg width={size} height={size} viewBox="112 140 800 800" style={{ overflow: "visible", ...style }}>
      <defs>
        <linearGradient id={`gold${id}`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#F8E2A6" />
          <stop offset="0.5" stopColor="#E2B458" />
          <stop offset="1" stopColor="#A97820" />
        </linearGradient>
        <radialGradient id={`glow${id}`}>
          <stop offset="0" stopColor="#FFF6DA" />
          <stop offset="0.4" stopColor="#F6DB9A" stopOpacity="0.5" />
          <stop offset="1" stopColor="#F6DB9A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`halo${id}`}>
          <stop offset="0" stopColor="#E2B458" stopOpacity="0.35" />
          <stop offset="1" stopColor="#E2B458" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`k${id}`}>
          <polygon points={STAR} />
        </clipPath>
        <mask id={`m${id}`}>
          <path
            d={ROAD}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={72}
            strokeDasharray={`${ROAD_LENGTH} ${ROAD_LENGTH}`}
            strokeDashoffset={ROAD_LENGTH * (1 - road)}
          />
        </mask>
      </defs>

      <g
        transform={`translate(512 540) rotate(${(1 - star) * -90}) scale(${star}) translate(-512 -540)`}
        opacity={Math.min(1, star * 3)}
      >
        <circle cx={512} cy={540} r={560} fill={`url(#halo${id})`} />
        <polygon points={khatamPoints(512, 562, 370)} fill="#000000" opacity={0.28} />
        <polygon points={STAR} fill={`url(#gold${id})`} />
        <g clipPath={`url(#k${id})`} mask={`url(#m${id})`}>
          <path d={ROAD} fill="none" stroke="#0B4A3B" strokeWidth={64} strokeLinecap="round" />
          <path d={ROAD} fill="none" stroke="#F6DB9A" strokeWidth={10} strokeLinecap="round" strokeDasharray="3 36" />
        </g>
      </g>

      {drawing && head ? (
        <g>
          <circle cx={head.x} cy={head.y} r={70} fill={`url(#glow${id})`} />
          <circle cx={head.x} cy={head.y} r={12} fill="#FFF6DA" />
        </g>
      ) : null}

      <g
        transform={`translate(612 300) rotate(${twinkle}) scale(${glint}) translate(-612 -300)`}
        opacity={Math.min(1, glint * 2)}
      >
        <circle cx={612} cy={300} r={92 + 40 * (1 - Math.min(1, glint))} fill={`url(#glow${id})`} />
        <polygon points={END_STAR} fill="#FFF6DA" />
      </g>
    </svg>
  );
};
