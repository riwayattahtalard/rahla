import { Audio } from "@remotion/media";
import React from "react";
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FlameIcon } from "../components/Icons";
import { LEAGUES, LeagueIcon } from "../components/LeagueIcon";
import { SceneLayout } from "../components/SceneLayout";
import { COPY, Lang } from "../copy";
import { C, sans, serif } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

const W = 920;
const DAY_AT = [14, 21, 28, 35, 42, 49, 56]; // the week fills, one goal-day at a time
const STREAK_AT = 62;
const LEAGUE_AT = [0, 74, 96]; // seed → sprout → palm

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** Leagues reward consistency: a full week, the streak ticks, the medallion grows. */
export const Consistency: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[lang].consistency;
  const tier = LEAGUE_AT.filter((at) => frame >= at).length - 1;
  const days = DAY_AT.filter((at) => frame >= at).length;
  const streakPop = spring({ frame: frame - STREAK_AT, fps, config: { damping: 9, mass: 0.6 } });
  const [light, dark] = LEAGUES[tier].colors;

  return (
    <SceneLayout
      kicker={t.kicker}
      title={t.title}
      em={t.em}
      backdrop={backdrop}
      visual={{ w: W, h: 1080, top: 640, scaleL: 0.86 }}
    >
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 420, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            position: "absolute",
            top: 10,
            width: 420,
            height: 420,
            borderRadius: 420,
            background: `radial-gradient(circle, ${light}55 0%, ${dark}00 68%)`,
          }}
        />
        {LEAGUES.slice(0, 3).map((_, i) => {
          const at = LEAGUE_AT[i];
          const next = LEAGUE_AT[i + 1];
          const pop = i === 0 ? interpolate(frame, [0, 22], [0, 1], { ...clamp, easing: EASE }) : spring({ frame: frame - at, fps, config: { damping: 10, mass: 0.7 } });
          const out = next === undefined ? 1 : interpolate(frame, [next - 6, next + 2], [1, 0], clamp);
          return (
            <LeagueIcon
              key={i}
              tier={i}
              size={340}
              style={{
                position: "absolute",
                top: 40,
                opacity: frame >= at ? Math.min(1, pop * 2) * out : 0,
                scale: String(0.6 + pop * 0.4 + (1 - out) * 0.15),
                rotate: `${(1 - pop) * -30}deg`,
              }}
            />
          );
        })}
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, top: 420, textAlign: "center" }}>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 26, letterSpacing: "0.2em", textTransform: "uppercase", color: C.muted }}>
          {t.yourLeague}
        </div>
        <div style={{ position: "relative", height: 110, fontFamily: serif, fontSize: 96, lineHeight: 1.1, color: C.fg }}>
          {t.leagues.map((name, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                opacity: tier === i ? interpolate(frame, [LEAGUE_AT[i], LEAGUE_AT[i] + 8], [0, 1], clamp) : 0,
                translate: `0 ${interpolate(frame, [LEAGUE_AT[i], LEAGUE_AT[i] + 14], [24, 0], { ...clamp, easing: EASE })}px`,
              }}
            >
              {name}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          top: 640,
          width: W,
          padding: "34px 40px 30px",
          borderRadius: 40,
          backgroundColor: C.surface,
          border: `2px solid ${C.line}`,
          opacity: interpolate(frame, [4, 16], [0, 1], clamp),
          translate: `0 ${interpolate(frame, [4, 26], [50, 0], { ...clamp, easing: EASE })}px`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: sans, fontWeight: 800, fontSize: 32, color: "#FFFFFF" }}>
          <span>{t.goal}</span>
          <span style={{ color: C.flame }}>{days}/7</span>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 26 }}>
          {t.week.map((d, i) => {
            const fill = interpolate(frame, [DAY_AT[i], DAY_AT[i] + 6], [0, 1], { ...clamp, easing: EASE });
            return (
              <div key={i} style={{ flex: 1, textAlign: "center" }}>
                <div style={{ height: 26, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                  <div style={{ width: `${fill * 100}%`, height: "100%", borderRadius: 26, backgroundColor: C.flame }} />
                </div>
                <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 24, color: C.muted, marginTop: 12 }}>{d}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 900,
          display: "flex",
          justifyContent: "center",
          opacity: interpolate(frame, [10, 22], [0, 1], clamp),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "18px 40px 18px 28px",
            borderRadius: 100,
            background: "linear-gradient(135deg, rgba(255,138,31,0.22), rgba(255,138,31,0.08))",
            border: "2px solid rgba(255,138,31,0.45)",
            fontFamily: sans,
            color: "#FFFFFF",
          }}
        >
          <FlameIcon size={72} color={C.flame} style={{ scale: String(1 + 0.25 * streakPop * (1 - Math.min(1, Math.max(0, (frame - STREAK_AT - 8) / 14)))) }} />
          <span style={{ position: "relative", display: "inline-block", width: 76, height: 80, overflow: "hidden", fontWeight: 800, fontSize: 64, lineHeight: "80px" }}>
            <span style={{ position: "absolute", left: 0, right: 0, translate: `0 ${-80 * Math.min(1, streakPop)}px` }}>11</span>
            <span style={{ position: "absolute", left: 0, right: 0, translate: `0 ${80 - 80 * Math.min(1, streakPop)}px`, color: C.flame }}>12</span>
          </span>
          <span style={{ fontWeight: 600, fontSize: 36, color: C.fg }}>{t.streak}</span>
        </div>
      </div>

      <Audio name="Streak" src={staticFile("sfx/ding.wav")} from={STREAK_AT} volume={0.25} premountFor={fps} />
      <Audio name="League up 1" src={staticFile("sfx/switch.wav")} from={LEAGUE_AT[1]} volume={0.35} premountFor={fps} />
      <Audio name="League up 2" src={staticFile("sfx/switch.wav")} from={LEAGUE_AT[2]} volume={0.35} premountFor={fps} />
    </SceneLayout>
  );
};
