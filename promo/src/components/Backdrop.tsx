import React from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import { arabic, C } from "../theme";

const DUST = 46;

/**
 * The night-green field behind every scene: a glow from the top (as on the
 * store screenshots), the outlined رحلة of the feature graphic, drifting gold
 * dust, grain and a vignette. Rendered once under the whole video so it
 * never cuts between scenes.
 */
export const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = height > width;

  return (
    <AbsoluteFill style={{ backgroundColor: C.night, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: vertical
            ? "radial-gradient(130% 62% at 50% 0%, #17735B 0%, #0E5A47 24%, #083528 52%, #04140F 82%)"
            : "radial-gradient(90% 120% at 70% 0%, #17735B 0%, #0E5A47 26%, #083528 55%, #04140F 85%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: vertical ? -width * 0.18 : -width * 0.04,
          bottom: vertical ? height * 0.02 : -height * 0.22,
          fontFamily: arabic,
          fontWeight: 700,
          fontSize: vertical ? width * 0.95 : height * 1.05,
          lineHeight: 1,
          color: "transparent",
          WebkitTextStroke: "2px rgba(226, 180, 88, 0.075)",
          translate: `${-frame * 0.12}px ${-frame * 0.05}px`,
          whiteSpace: "nowrap",
        }}
      >
        رحلة
      </div>
      {new Array(DUST).fill(true).map((_, i) => {
        const size = 2 + random(`s${i}`) * 4;
        const speed = 0.25 + random(`v${i}`) * 0.6;
        const x = random(`x${i}`) * width + Math.sin((frame + i * 40) / 90) * 14;
        const y = (((random(`y${i}`) * height - frame * speed) % height) + height) % height;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame / (24 + random(`t${i}`) * 40) + i));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: size,
              backgroundColor: C.goldHi,
              opacity: twinkle * (0.25 + random(`o${i}`) * 0.45),
              boxShadow: `0 0 ${size * 3}px ${C.gold}`,
            }}
          />
        );
      })}
      <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "overlay" }}>
        <svg width={width} height={height}>
          <filter id="grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          </filter>
          <rect width={width} height={height} filter="url(#grain)" />
        </svg>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(0, 0, 0, 0.5) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
