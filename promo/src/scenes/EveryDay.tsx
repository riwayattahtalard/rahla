import { Audio } from "@remotion/media";
import React from "react";
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { StarIcon } from "../components/Icons";
import { SceneLayout } from "../components/SceneLayout";
import { COPY, Lang, VERSES } from "../copy";
import { ringDash } from "../geometry";
import { arabic, C, quran, sans, serif } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const GAP = 24;

type CardProps = { readonly at: number; readonly w: number; readonly h: number; readonly x: number; readonly y: number };

/** A dark app card that rises into the grid at frame `at`. */
const Card: React.FC<CardProps & { label: string; bg?: string; ink?: string; children: React.ReactNode }> = ({
  at,
  w,
  h,
  x,
  y,
  label,
  bg = C.surface,
  ink = C.gold,
  children,
}) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: 40,
        backgroundColor: bg,
        border: `2px solid ${C.line}`,
        boxShadow: "0 30px 60px rgba(0,0,0,0.3)",
        padding: "28px 30px",
        overflow: "hidden",
        opacity: interpolate(frame, [at, at + 10], [0, 1], clamp),
        translate: `0 ${interpolate(frame, [at, at + 20], [60, 0], { ...clamp, easing: EASE })}px`,
        scale: String(interpolate(frame, [at, at + 20], [0.92, 1], { ...clamp, easing: EASE })),
      }}
    >
      <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 24, letterSpacing: "0.16em", textTransform: "uppercase", color: ink }}>
        {label}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, bottom: 0 }}>{children}</div>
    </div>
  );
};

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** Everything else, every day: a grid of six live cards. */
export const EveryDay: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const v = height > width;
  const t = COPY[lang].everyday;

  // 2 × 3 grid (vertical) or 3 × 2 (landscape).
  const cols = v ? 2 : 3;
  const cw = 448;
  const ch = 360;
  const gridW = cols * cw + (cols - 1) * GAP;
  const gridH = (6 / cols) * ch + (6 / cols - 1) * GAP;
  const cell = (i: number) => ({ at: 8 + i * 6, w: cw, h: ch, x: (i % cols) * (cw + GAP), y: Math.floor(i / cols) * (ch + GAP) });

  const needle = spring({ frame: frame - 26, fps, config: { damping: 7, mass: 1.1 } });
  const count = Math.min(33, 27 + Math.floor(interpolate(frame, [36, 96], [0, 6], clamp)));
  const khatm = interpolate(frame, [44, 100], [0, 12 / 30], { ...clamp, easing: EASE });

  return (
    <SceneLayout
      kicker={t.kicker}
      title={t.title}
      em={t.em}
      backdrop={backdrop}
      visual={{ w: gridW, h: gridH, top: 560, scaleL: 0.73 }}
    >
      {/* Next prayer */}
      <Card {...cell(0)} label={t.prayer}>
        <div style={{ padding: "6px 30px" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: 96, lineHeight: 1, color: C.fg }}>Fajr</span>
            <span style={{ fontFamily: arabic, fontSize: 60, color: C.gold }}>الفجر</span>
          </div>
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 30, color: C.muted, marginTop: 14 }}>04:45 · Tunis</div>
          <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 28, color: C.gold, marginTop: 10 }}>{t.prayerIn}</div>
          <div style={{ height: 8, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.08)", marginTop: 26 }}>
            <div style={{ width: `${interpolate(frame, [14, 120], [8, 24], clamp)}%`, height: "100%", borderRadius: 8, backgroundColor: C.goldHi }} />
          </div>
        </div>
      </Card>

      {/* Qibla compass */}
      <Card {...cell(1)} label={t.qibla}>
        <div style={{ position: "absolute", left: "50%", top: 6, width: 230, height: 230, marginLeft: -115 }}>
          <svg width={230} height={230} viewBox="-115 -115 230 230">
            <circle r={108} fill="none" stroke={C.line} strokeWidth={3} />
            {new Array(36).fill(true).map((_, k) => (
              <line
                key={k}
                x1={0}
                y1={-100}
                x2={0}
                y2={k % 9 === 0 ? -84 : -92}
                stroke={k % 9 === 0 ? C.fg : C.muted}
                strokeWidth={k % 9 === 0 ? 4 : 2}
                transform={`rotate(${k * 10})`}
              />
            ))}
            <text x={0} y={-58} textAnchor="middle" fontFamily={sans} fontWeight={800} fontSize={24} fill={C.fg}>
              N
            </text>
            <g transform={`rotate(${-40 + needle * 158})`}>
              <path d="M0 -76 L13 0 L0 12 L-13 0 Z" fill={C.gold} />
              <path d="M0 12 L13 0 L0 50 L-13 0 Z" fill="rgba(239,231,214,0.25)" />
              <g transform="translate(0 -96)">
                <rect x={-13} y={-13} width={26} height={26} rx={3} fill="#111" stroke={C.gold} strokeWidth={2} />
                <rect x={-13} y={-6} width={26} height={5} fill={C.gold} />
              </g>
            </g>
            <circle r={9} fill={C.fg} />
          </svg>
        </div>
        <div style={{ position: "absolute", right: 30, bottom: 26, fontFamily: sans, fontWeight: 800, fontSize: 30, color: C.goldHi }}>
          {Math.round((((-40 + needle * 158) % 360) + 360) % 360)}°
        </div>
      </Card>

      {/* Morning azkar counter */}
      <Card {...cell(2)} label={t.azkar}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "6px 26px" }}>
          <div style={{ position: "relative", width: 170, height: 170, flexShrink: 0 }}>
            <svg width={170} height={170}>
              <circle cx={85} cy={85} r={74} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={12} />
              <circle
                cx={85}
                cy={85}
                r={74}
                fill="none"
                stroke={count >= 33 ? C.ok : C.gold}
                strokeWidth={12}
                strokeLinecap="round"
                strokeDasharray={ringDash(74, count / 33)}
                transform="rotate(-90 85 85)"
              />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: sans, fontWeight: 800, fontSize: 58, color: C.fg }}>
              {count}
            </div>
          </div>
          <div style={{ fontFamily: arabic, fontSize: 50, lineHeight: 1.5, color: C.goldHi, direction: "rtl" }}>سُبْحَانَ ٱللَّٰهِ</div>
        </div>
      </Card>

      {/* Mushaf page */}
      <Card {...cell(3)} label={t.mushaf}>
        <div
          style={{
            position: "absolute",
            left: 26,
            right: 26,
            top: 0,
            bottom: 24,
            borderRadius: 16,
            backgroundColor: "#FBF3E2",
            border: `5px double ${C.goldLo}`,
            padding: "12px 18px",
            textAlign: "center",
            direction: "rtl",
          }}
        >
          <div
            style={{
              margin: "0 auto 4px",
              padding: "0 18px",
              display: "inline-block",
              borderRadius: 30,
              border: `2px solid ${C.goldLo}`,
              fontFamily: arabic,
              fontWeight: 700,
              fontSize: 24,
              lineHeight: 1.6,
              color: "#6B4A12",
            }}
          >
            سورة الفاتحة
          </div>
          {VERSES.fatiha.map((line, k) => (
            <div
              key={k}
              style={{
                fontFamily: quran,
                fontSize: 27,
                lineHeight: 1.75,
                color: "#2A1D0C",
                whiteSpace: "nowrap",
                opacity: interpolate(frame, [30 + k * 10, 40 + k * 10], [0.15, 1], clamp),
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </Card>

      {/* Khatm plan */}
      <Card {...cell(4)} label={t.khatm}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, padding: "6px 30px" }}>
          <svg width={170} height={170} style={{ flexShrink: 0 }}>
            <circle cx={85} cy={85} r={72} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={16} />
            <circle
              cx={85}
              cy={85}
              r={72}
              fill="none"
              stroke={C.gold}
              strokeWidth={16}
              strokeLinecap="round"
              strokeDasharray={ringDash(72, khatm)}
              transform="rotate(-90 85 85)"
            />
          </svg>
          <div>
            <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, color: C.muted }}>{t.khatmDay}</div>
            <div style={{ fontFamily: serif, fontSize: 104, lineHeight: 1, color: C.fg }}>
              {Math.max(1, Math.round(khatm * 30))}
              <span style={{ fontSize: 50, color: C.muted }}> / 30</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Kids */}
      <Card {...cell(5)} label={t.kids} bg="#FFF4E2" ink="#E8711A">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 0 }}>
          <div
            style={{
              width: 170,
              height: 170,
              borderRadius: 170,
              backgroundColor: "#FF8A3D",
              border: "10px solid #FFC23D",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: arabic,
              fontWeight: 700,
              fontSize: 104,
              lineHeight: 1,
              color: "#FFFFFF",
              paddingBottom: 18,
              scale: String(interpolate(frame, [44, 50, 58], [1, 1.1, 1], clamp)),
            }}
          >
            ب
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
            {[0, 1, 2].map((k) => {
              const s = spring({ frame: frame - 54 - k * 7, fps, config: { damping: 9 } });
              return <StarIcon key={k} size={44} color="#FFC23D" style={{ scale: String(s), opacity: Math.min(1, s * 2) }} />;
            })}
          </div>
        </div>
      </Card>

      <Audio name="Cards in" src={staticFile("sfx/page-turn.wav")} from={8} volume={0.3} premountFor={fps} />
      <Audio name="Kids stars" src={staticFile("sfx/ding.wav")} from={68} volume={0.16} premountFor={fps} />
    </SceneLayout>
  );
};
