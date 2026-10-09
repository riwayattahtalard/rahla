import { Audio } from "@remotion/media";
import React from "react";
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneLayout } from "../components/SceneLayout";
import { COPY, Lang, VERSES } from "../copy";
import { C, quran, sans, serif } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

const W = 920;
const GRAPH_TOP = 400;
const GW = 840; // plot width
const GH = 470; // plot height
const PAD_L = 60;
const DRAW = [24, 118]; // the curve draws left → right over these frames

// Spaced repetition: reviews on day 1, 3, 7 and 21. Memory drops fast after
// each review, then levels off, a little higher each time, always above the
// forgetting line when the next review comes.
const SEGMENT_X = [0, 0.17, 0.36, 0.57, 0.86, 1]; // where each review sits on the axis
const LOW_BEFORE_REVIEW = [0.5, 0.57, 0.65, 0.74, 0.86];
const reviewX = (k: number) => PAD_L + SEGMENT_X[k] * GW;
const memY = (m: number) => GH - m * (GH - 30);
const FORGET = 0.36;

const CURVE = (() => {
  const pts: string[] = [];
  const e3 = Math.exp(-3);
  LOW_BEFORE_REVIEW.forEach((low, k) => {
    for (let s = 0; s <= 30; s++) {
      const f = s / 30;
      const x = reviewX(k) + (reviewX(k + 1) - reviewX(k)) * f;
      const m = low + ((1 - low) * (Math.exp(-3 * f) - e3)) / (1 - e3);
      pts.push(`${pts.length ? "L" : "M"}${x.toFixed(1)} ${memY(m).toFixed(1)}`);
    }
  });
  return pts.join(" ");
})();

// Frame at which the drawing head reaches each review.
const REVIEW_AT = [1, 2, 3, 4].map((k) => DRAW[0] + SEGMENT_X[k] * (DRAW[1] - DRAW[0]));

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** Spaced repetition: the forgetting curve, reset by each review. */
export const Memorise: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[lang].memorise;
  const progress = interpolate(frame, DRAW, [0, 1], clamp);
  const done = REVIEW_AT.filter((at) => frame >= at).length;
  const mastery = REVIEW_AT.reduce(
    (m, at) => m + 0.23 * interpolate(frame, [at, at + 10], [0, 1], { ...clamp, easing: EASE }),
    0.08,
  );

  return (
    <SceneLayout
      kicker={t.kicker}
      title={t.title}
      em={t.em}
      sub={t.sub}
      backdrop={backdrop}
      visual={{ w: W, h: 1000, top: 660, scaleL: 0.92 }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: W,
          padding: "34px 44px 36px",
          borderRadius: 44,
          backgroundColor: C.surface,
          border: `2px solid ${C.line}`,
          boxShadow: "0 40px 80px rgba(0,0,0,0.35)",
          opacity: interpolate(frame, [0, 14], [0, 1], clamp),
          translate: `0 ${interpolate(frame, [0, 24], [60, 0], { ...clamp, easing: EASE })}px`,
          scale: String(interpolate(frame, REVIEW_AT.flatMap((at) => [at, at + 4, at + 11]), REVIEW_AT.flatMap(() => [1, 1.025, 1]), clamp)),
        }}
      >
        <div style={{ fontFamily: quran, fontSize: 88, lineHeight: 1.7, color: C.fg, textAlign: "center", direction: "rtl" }}>
          {VERSES.ikhlas1.text}
        </div>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 40, color: C.muted, textAlign: "center", marginTop: -6 }}>
          {VERSES.ikhlas1[lang]}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 26, fontFamily: sans, fontWeight: 700, fontSize: 28, color: C.muted }}>
          <span style={{ letterSpacing: "0.16em", textTransform: "uppercase" }}>{t.mastery}</span>
          <div style={{ flex: 1, height: 14, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div
              style={{
                width: `${mastery * 100}%`,
                height: "100%",
                borderRadius: 14,
                background: `linear-gradient(90deg, ${C.goldLo}, ${C.goldHi})`,
              }}
            />
          </div>
          <span style={{ color: C.goldHi, width: 80, textAlign: "right" }}>{done}/4</span>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          top: GRAPH_TOP,
          width: W,
          height: GH + 120,
          opacity: interpolate(frame, [10, 24], [0, 1], clamp),
        }}
      >
        <svg width={W} height={GH + 120} style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="memFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={C.gold} stopOpacity="0.28" />
              <stop offset="1" stopColor={C.gold} stopOpacity="0" />
            </linearGradient>
            <clipPath id="memDraw">
              <rect x={0} y={-40} width={PAD_L + GW * progress} height={GH + 80} />
            </clipPath>
          </defs>
          <line x1={PAD_L} y1={GH} x2={PAD_L + GW} y2={GH} stroke={C.line} strokeWidth={2} />
          <line x1={PAD_L} y1={memY(FORGET)} x2={PAD_L + GW} y2={memY(FORGET)} stroke="#D96B5B" strokeWidth={3} strokeDasharray="10 12" opacity={0.75} />
          <g clipPath="url(#memDraw)">
            <path d={`${CURVE} L${reviewX(5)} ${GH} L${PAD_L} ${GH} Z`} fill="url(#memFill)" />
            <path d={CURVE} fill="none" stroke={C.goldHi} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
          </g>
          {[1, 2, 3, 4].map((r, k) => {
            const pop = spring({ frame: frame - REVIEW_AT[k], fps, config: { damping: 10, mass: 0.6 } });
            return (
              <g key={r} opacity={Math.min(1, pop * 2)}>
                <line x1={reviewX(r)} y1={memY(1)} x2={reviewX(r)} y2={GH} stroke={C.gold} strokeWidth={2} strokeDasharray="4 8" opacity={0.5} />
                <circle cx={reviewX(r)} cy={memY(1)} r={12 + 22 * (1 - pop)} fill="none" stroke={C.goldHi} strokeWidth={3} opacity={1 - pop} />
                <circle cx={reviewX(r)} cy={memY(1)} r={13 * pop} fill={C.goldHi} />
              </g>
            );
          })}
          <circle cx={reviewX(0)} cy={memY(1)} r={11} fill={C.goldHi} />
        </svg>
        <div style={{ position: "absolute", left: 0, top: -6, fontFamily: sans, fontWeight: 700, fontSize: 24, letterSpacing: "0.16em", textTransform: "uppercase", color: C.muted }}>
          {t.memory}
        </div>
        <div style={{ position: "absolute", right: 0, top: memY(FORGET) + 12, fontFamily: sans, fontWeight: 700, fontSize: 24, letterSpacing: "0.16em", textTransform: "uppercase", color: "#E58A7C" }}>
          {t.forget}
        </div>
        {[t.today, ...t.reviews].map((label, k) => (
          <div
            key={k}
            style={{
              position: "absolute",
              left: reviewX(k) - 70,
              width: 140,
              top: GH + 18,
              textAlign: "center",
              fontFamily: sans,
              fontWeight: 800,
              fontSize: k === 0 ? 24 : 30,
              color: k === 0 ? C.muted : C.goldHi,
              opacity: k === 0 ? 1 : interpolate(frame, [REVIEW_AT[k - 1], REVIEW_AT[k - 1] + 8], [0, 1], clamp),
            }}
          >
            {label}
          </div>
        ))}
      </div>

      {REVIEW_AT.map((at, k) => (
        <Audio key={k} name={`Review ${k + 1}`} src={staticFile("sfx/ding.wav")} from={Math.round(at)} volume={0.14} premountFor={fps} />
      ))}
    </SceneLayout>
  );
};
