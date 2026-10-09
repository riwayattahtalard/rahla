import { Audio } from "@remotion/media";
import { getLength } from "@remotion/paths";
import React from "react";
import { Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BackIcon, CheckIcon, FlameIcon, LockIcon, StarIcon, TrophyIcon } from "../components/Icons";
import { LeagueIcon } from "../components/LeagueIcon";
import { Phone } from "../components/Phone";
import { SceneLayout } from "../components/SceneLayout";
import { COPY, Lang } from "../copy";
import { archPath, khatamPoints, smoothPath } from "../geometry";
import { arabic, C, sans } from "../theme";

const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const PHONE_W = 760;
const PHONE_H = 1500;
const MAP_W = 724;
const ROW = 250;
const R = 70;
const UNLOCK_AT = [30, 48, 66, 84, 102];
const GATE_AT = 124;

// The winding trail of the app's Path map (geometry.windingPositions).
const NODES = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: MAP_W / 2 + Math.sin(i * 0.9 + 0.9) * 150,
  y: 130 + i * ROW,
}));
const TRAIL = smoothPath(NODES);
const TRAIL_LENGTH = getLength(TRAIL);

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** The Path: lessons unlock one after another along the winding trail. */
export const PathScene: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[lang].path;

  const unlocked = UNLOCK_AT.filter((at) => frame >= at).length;
  const xp = unlocked * 15;
  // Trail progress: reaches node i when it unlocks, the gate at the end.
  const reach = interpolate(frame, [UNLOCK_AT[0] - 10, ...UNLOCK_AT.slice(1), GATE_AT], [0, ...UNLOCK_AT.slice(1).map((_, i) => (i + 1) / 5), 1], clamp);
  const gate = spring({ frame: frame - GATE_AT, fps, config: { damping: 11 } });

  return (
    <SceneLayout
      kicker={t.kicker}
      title={t.title}
      em={t.em}
      sub={t.sub}
      backdrop={backdrop}
      visual={{ w: PHONE_W, h: PHONE_H, top: 620, scaleL: 0.74, topL: 130 }}
    >
      <Phone
        width={PHONE_W}
        height={PHONE_H}
        screen={C.dawnBg}
        style={{
          opacity: interpolate(frame, [0, 14], [0, 1], clamp),
          translate: `0 ${interpolate(frame, [0, 26], [220, 0], { ...clamp, easing: EASE })}px`,
        }}
      >
        <div
          style={{
            position: "absolute",
            zIndex: 4,
            left: 0,
            right: 0,
            top: 0,
            height: 104,
            backgroundColor: "#0A120F",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 34px",
            fontFamily: sans,
            fontWeight: 800,
            fontSize: 34,
            color: "#FFFFFF",
          }}
        >
          <BackIcon size={44} color="#FFFFFF" />
          <span style={{ display: "flex", alignItems: "center", gap: 8, color: C.flame }}>
            <FlameIcon size={44} color={C.flame} />
            12
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                width: 50,
                height: 50,
                borderRadius: 50,
                border: `5px solid ${xp >= 20 ? "#2E9E6B" : "rgba(255,255,255,0.25)"}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {xp >= 20 ? <CheckIcon size={26} color="#2E9E6B" /> : null}
            </span>
            {xp}
            <span style={{ opacity: 0.55, fontSize: 26 }}>/20</span>
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LeagueIcon tier={2} size={52} />
            {t.league}
          </span>
        </div>

        <div
          style={{
            position: "absolute",
            left: 0,
            top: 104,
            width: MAP_W,
            height: 1700,
            translate: `0 ${interpolate(frame, [44, 136], [0, -500], { ...clamp, easing: Easing.inOut(Easing.cubic) })}px`,
          }}
        >
          <svg width={MAP_W} height={1700} style={{ position: "absolute", inset: 0 }}>
            <circle cx={MAP_W - 90} cy={150} r={60} fill={C.dawnAccent} opacity={0.12} />
            <path
              d={`M0 1560 Q${MAP_W * 0.3} 1490 ${MAP_W * 0.6} 1560 T${MAP_W} 1540 L${MAP_W} 1700 L0 1700 Z`}
              fill={C.dawnAccent}
              opacity={0.12}
            />
            <path d={TRAIL} fill="none" stroke="#EED9BD" strokeWidth={20} strokeLinecap="round" />
            <path
              d={TRAIL}
              fill="none"
              stroke="#F0B46A"
              strokeWidth={20}
              strokeLinecap="round"
              strokeDasharray={`${TRAIL_LENGTH} ${TRAIL_LENGTH}`}
              strokeDashoffset={TRAIL_LENGTH * (1 - reach)}
            />
          </svg>

          {t.units.map((u, i) => {
            const at = UNLOCK_AT[i];
            const pop = spring({ frame: frame - at, fps, config: { damping: 10, mass: 0.7 } });
            const open = frame >= at;
            const n = NODES[i];
            const box = R * 2 + 24;
            return (
              <div key={i} style={{ position: "absolute", left: n.x - box / 2, top: n.y - box / 2, width: box }}>
                <div
                  style={{
                    position: "relative",
                    width: box,
                    height: box,
                    scale: String(open ? 0.86 + pop * 0.14 : 0.94),
                  }}
                >
                  <svg width={box} height={box} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
                    {open ? (
                      <circle cx={box / 2} cy={box / 2} r={R + 22 * pop} fill="none" stroke={C.nodeGold} strokeWidth={6} opacity={(1 - pop) * 0.8} />
                    ) : null}
                    <polygon points={khatamPoints(box / 2, box / 2 + 6, R)} fill={open ? C.nodeGoldDeep : C.lockedDeep} />
                    <polygon
                      points={khatamPoints(box / 2, box / 2, R)}
                      fill={open ? C.nodeGold : C.locked}
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeOpacity={open ? 0.95 : 0.5}
                    />
                    <circle cx={box / 2} cy={box / 2} r={R * 0.52} fill="#FFFFFF" opacity={open ? 0.22 : 0.18} />
                  </svg>
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {open ? <StarIcon size={54 * pop} color="#FFFFFF" /> : <LockIcon size={40} color={C.lockedDeep} />}
                  </div>
                </div>
                <div style={{ textAlign: "center", marginTop: -2 }}>
                  <div style={{ fontFamily: arabic, fontWeight: 700, fontSize: 40, lineHeight: 1.25, color: C.dawnInk }}>{u.ar}</div>
                  <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 25, color: C.dawnMuted, whiteSpace: "nowrap", marginLeft: -60, marginRight: -60 }}>
                    {u.tr}
                  </div>
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: box - 6,
                    top: 20,
                    padding: "6px 16px",
                    borderRadius: 30,
                    backgroundColor: "#FFF1D6",
                    border: "2px solid #F2C46A",
                    fontFamily: sans,
                    fontWeight: 800,
                    fontSize: 26,
                    color: "#B07A06",
                    whiteSpace: "nowrap",
                    opacity: interpolate(frame, [at + 2, at + 6, at + 22, at + 30], [0, 1, 1, 0], clamp),
                    translate: `0 ${interpolate(frame, [at + 2, at + 30], [10, -46], clamp)}px`,
                  }}
                >
                  {t.xp}
                </div>
              </div>
            );
          })}

          <div style={{ position: "absolute", left: NODES[5].x - 60, top: NODES[5].y - 70, width: 120, textAlign: "center" }}>
            <div style={{ position: "relative", width: 120, height: 146, scale: String(0.9 + gate * 0.1) }}>
              <svg width={120} height={146} style={{ position: "absolute", inset: 0 }}>
                <path d={archPath(120, 138)} transform="translate(0 8)" fill={frame >= GATE_AT ? C.dawnDeep : C.lockedDeep} />
                <path d={archPath(120, 138)} fill={frame >= GATE_AT ? C.dawnAccent : C.locked} stroke="#FFFFFF" strokeWidth={3} />
                <path d={archPath(84, 106)} transform="translate(18 32)" fill="#FFFFFF" opacity={0.18} />
              </svg>
              <div style={{ position: "absolute", inset: 0, paddingTop: 26, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {frame >= GATE_AT ? <TrophyIcon size={50} color="#FFFFFF" /> : <LockIcon size={40} color={C.lockedDeep} />}
              </div>
            </div>
            <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 26, letterSpacing: 1, color: C.dawnInk, marginTop: 8 }}>{t.gate}</div>
          </div>
        </div>
      </Phone>

      <Audio name="Unlock 1" src={staticFile("sfx/switch.wav")} from={UNLOCK_AT[0]} volume={0.3} premountFor={fps} />
      <Audio name="Unlock 2" src={staticFile("sfx/switch.wav")} from={UNLOCK_AT[1]} volume={0.3} premountFor={fps} />
      <Audio name="Unlock 3" src={staticFile("sfx/switch.wav")} from={UNLOCK_AT[2]} volume={0.3} premountFor={fps} />
      <Audio name="Unlock 4" src={staticFile("sfx/switch.wav")} from={UNLOCK_AT[3]} volume={0.3} premountFor={fps} />
      <Audio name="Unlock 5" src={staticFile("sfx/switch.wav")} from={UNLOCK_AT[4]} volume={0.3} premountFor={fps} />
      <Audio name="Gate" src={staticFile("sfx/ding.wav")} from={GATE_AT} volume={0.25} premountFor={fps} />
    </SceneLayout>
  );
};
