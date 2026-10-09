import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop } from "../components/Backdrop";
import { RiseWord } from "../components/Headline";
import { RahlaMark } from "../components/RahlaMark";
import { COPY, Lang } from "../copy";
import { arabic, C, sans, serif } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** Closing card: icon, name, slogan, "coming soon on Google Play". */
export const Cta: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const v = height > width;
  const t = COPY[lang];
  const markIn = spring({ frame, fps, config: { damping: 14 } });
  const glint = spring({ frame: frame - 16, fps, config: { damping: 8, mass: 0.6 } });

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        justifyContent: "center",
        alignItems: "center",
        flexDirection: v ? "column" : "row",
        gap: v ? 30 : 80,
      }}
    >
      {backdrop ? <Backdrop /> : null}
      <div style={{ filter: "drop-shadow(0 40px 60px rgba(0, 0, 0, 0.45))", scale: String(0.8 + markIn * 0.2), opacity: Math.min(1, markIn * 1.5) }}>
        <RahlaMark size={v ? 420 : 440} glint={glint} twinkle={frame * 0.5} />
      </div>
      <div style={{ position: "relative", textAlign: v ? "center" : "left" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: v ? "center" : "flex-start", gap: 36 }}>
          <span style={{ fontFamily: serif, fontSize: v ? 190 : 180, lineHeight: 1.05, color: C.fg, letterSpacing: "-0.02em" }}>
            <RiseWord at={4}>Rahla</RiseWord>
          </span>
          <span style={{ fontFamily: arabic, fontWeight: 700, fontSize: v ? 140 : 132, lineHeight: 1.3, color: C.gold }}>
            <RiseWord at={9}>رحلة</RiseWord>
          </span>
        </div>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: v ? 78 : 70, lineHeight: 1.1, color: C.goldHi }}>
          {t.logo.slogan}
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 18,
            marginTop: v ? 70 : 54,
            padding: v ? "26px 46px" : "22px 40px",
            borderRadius: 100,
            background: `linear-gradient(135deg, ${C.goldHi}, ${C.gold} 55%, ${C.goldLo})`,
            boxShadow: "0 20px 50px rgba(226, 180, 88, 0.3)",
            fontFamily: sans,
            fontWeight: 800,
            fontSize: v ? 44 : 38,
            color: C.night,
            opacity: interpolate(frame, [18, 30], [0, 1], clamp),
            translate: `0 ${interpolate(frame, [18, 36], [30, 0], { ...clamp, easing: EASE })}px`,
          }}
        >
          <svg width={v ? 34 : 30} height={v ? 38 : 34} viewBox="0 0 17 19">
            <path d="M1 1.2v16.6c0 .8.9 1.3 1.6.9l14-8.3c.7-.4.7-1.4 0-1.8L2.6.3C1.9-.1 1 .4 1 1.2z" fill={C.night} />
          </svg>
          {t.cta.store}
        </div>
      </div>
      <Audio name="Final glint" src={staticFile("sfx/ding.wav")} from={16} volume={0.3} premountFor={fps} />
    </AbsoluteFill>
  );
};
