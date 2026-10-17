import { Audio } from "@remotion/media";
import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  interpolateColors,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Backdrop } from "../components/Backdrop";
import { RiseWord } from "../components/Headline";
import { CheckIcon, MicIcon } from "../components/Icons";
import { RahlaMark } from "../components/RahlaMark";
import { COPY, Lang, VERSES } from "../copy";
import { arabic, C, quran, sans, serif } from "../theme";

const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// An-Nas 1 recited by Mishary Rashid Alafasy, from the surah file the app
// streams (public/audio, fetched by `npm run fetch-audio`). Word timings (ms)
// are the app's own (ayah_audio_sync), checked against the pauses in the audio.
// Each word lights up as it is recited and gets its check when it ends.
const RECITE = 6; // frame the recitation starts
const WORD_MS = [0, 330, 1230, 2050];
const WORD_END_MS = [330, 1230, 2050, 6085];
const AUDIO_MS = 6050; // the ayah ends here; ayah 2 starts at 6110
const msToFrame = (ms: number) => RECITE + (ms * 30) / 1000;
const WORD_AT = WORD_MS.map(msToFrame);
const WORD_OK = WORD_END_MS.map(msToFrame);

const DONE = 192; // recitation over: the mic turns into a check
const COLLAPSE = 204; // the verse gathers into a point of light
const STAR = 216; // the khatam star pops out of it
const ROAD = [232, 270]; // the road draws itself
const GLINT = 268; // the star at the end of the road lights up
const MOVE = [254, 282]; // the mark moves aside for the name
const NAME = 272;

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** Hook + logo: "Recite. Rahla listens." → the verse becomes the icon. */
export const Opening: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const v = height > width;
  const t = COPY[lang];

  const cx = width / 2;
  const verseY = v ? 880 : 470;
  const verseSize = v ? 128 : 112;

  const hookOut = interpolate(frame, [COLLAPSE - 6, COLLAPSE + 10], [1, 0], clamp);
  const collapse = interpolate(frame, [COLLAPSE, COLLAPSE + 16], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  const starIn = spring({ frame: frame - STAR, fps, config: { damping: 13, mass: 0.9 } });
  const road = interpolate(frame, ROAD, [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const glint = spring({ frame: frame - GLINT, fps, config: { damping: 9, mass: 0.6 } });
  const move = interpolate(frame, MOVE, [0, 1], { ...clamp, easing: EASE });

  const markFrom = { x: cx, y: verseY, size: v ? 560 : 440 };
  const markTo = v ? { x: cx, y: 700, size: 470 } : { x: 560, y: 540, size: 470 };
  const mark = {
    x: interpolate(move, [0, 1], [markFrom.x, markTo.x]),
    y: interpolate(move, [0, 1], [markFrom.y, markTo.y]),
    size: interpolate(move, [0, 1], [markFrom.size, markTo.size]),
  };

  const done = spring({ frame: frame - DONE, fps, config: { damping: 12 } });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {backdrop ? <Backdrop /> : null}

      {/* ── Hook ─────────────────────────────────────────────── */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: v ? 250 : 96,
          textAlign: "center",
          fontFamily: serif,
          fontSize: v ? 150 : 124,
          lineHeight: 1.04,
          letterSpacing: "-0.02em",
          color: C.fg,
          opacity: hookOut,
          translate: `0 ${(1 - hookOut) * -30}px`,
        }}
      >
        <RiseWord at={0}>{t.hook.a}</RiseWord>
        {v ? <br /> : " "}
        {t.hook.b.split(" ").map((w, i) => (
          <React.Fragment key={i}>
            <RiseWord at={40 + i * 4} italic color={C.goldHi}>
              {w}
            </RiseWord>{" "}
          </React.Fragment>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          left: cx,
          top: verseY,
          translate: "-50% -50%",
          display: "flex",
          direction: "rtl",
          gap: verseSize * 0.32,
          whiteSpace: "nowrap",
          fontFamily: quran,
          fontSize: verseSize,
          lineHeight: 1.9,
          scale: String((1 + 0.05 * Math.min(1, frame / DONE)) * (1 - collapse * 0.96)),
          opacity: 1 - collapse,
          filter: `blur(${collapse * 10}px)`,
        }}
      >
        {VERSES.nas1.words.map((w, i) => {
          const at = WORD_AT[i];
          const end = WORD_OK[i];
          // Bright while it is being recited (breathing on the long final madd), softer after.
          const glow =
            frame < end
              ? interpolate(frame, [at, at + 4], [0, 1], clamp) * (0.85 + 0.15 * Math.sin((frame - at) / 5))
              : interpolate(frame, [end, end + 12], [1, 0.4], clamp);
          const ok = spring({ frame: frame - end, fps, config: { damping: 11 } });
          return (
            <span key={i} style={{ position: "relative", display: "inline-block" }}>
              <span
                style={{
                  display: "inline-block",
                  color: interpolateColors(frame, [at, at + 8], ["rgba(239, 231, 214, 0.26)", C.goldHi]),
                  textShadow: `0 0 ${glow * 42}px rgba(246, 219, 154, ${glow * 0.75})`,
                  scale: String(interpolate(frame, [at, at + 5, at + 16], [1, 1.09, 1], clamp)),
                }}
              >
                {w}
              </span>
              <span
                style={{
                  position: "absolute",
                  left: "50%",
                  bottom: -verseSize * 0.2,
                  width: verseSize * 0.3,
                  height: verseSize * 0.3,
                  marginLeft: -verseSize * 0.15,
                  borderRadius: verseSize,
                  backgroundColor: C.ok,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  scale: String(ok),
                  opacity: Math.min(1, ok * 2),
                }}
              >
                <CheckIcon size={verseSize * 0.22} color="#06231A" />
              </span>
            </span>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: v ? 90 : 300,
          right: v ? 90 : 300,
          top: verseY + verseSize * 1.3,
          textAlign: "center",
          fontFamily: serif,
          fontStyle: "italic",
          fontSize: v ? 50 : 42,
          lineHeight: 1.3,
          color: C.muted,
          opacity: Math.min(interpolate(frame, [12, 26], [0, 1], clamp), hookOut),
        }}
      >
        {VERSES.nas1[lang]}
      </div>

      <div
        style={{
          position: "absolute",
          left: cx,
          top: v ? 1420 : 860,
          translate: "-50% -50%",
          opacity: hookOut,
          scale: String(interpolate(frame, [4, 18], [0.6, 1], { ...clamp, easing: EASE })),
        }}
      >
        {[0, 1, 2].map((k) => {
          const phase = (((frame - 6 + k * 14) % 42) + 42) % 42 / 42;
          const listening = frame >= 6 && frame < DONE;
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 999,
                border: `3px solid ${C.gold}`,
                scale: String(1 + phase * 1.4),
                opacity: listening ? (1 - phase) * 0.55 : 0,
              }}
            />
          );
        })}
        <div
          style={{
            position: "relative",
            width: v ? 168 : 132,
            height: v ? 168 : 132,
            borderRadius: 999,
            background: `linear-gradient(135deg, ${C.goldHi}, ${C.gold} 55%, ${C.goldLo})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 20px 60px rgba(226, 180, 88, 0.35)",
          }}
        >
          <MicIcon size={v ? 74 : 58} color="#0A120F" style={{ opacity: 1 - done, position: "absolute" }} />
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 999,
              backgroundColor: C.ok,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: done,
              scale: String(0.6 + done * 0.4),
            }}
          >
            <CheckIcon size={v ? 84 : 66} color="#06231A" />
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          ...(v ? { left: 0, right: 0, top: 1720, textAlign: "center" } : { right: 70, bottom: 50, textAlign: "right" }),
          fontFamily: sans,
          fontWeight: 600,
          fontSize: v ? 30 : 24,
          letterSpacing: "0.12em",
          color: C.muted,
          opacity: Math.min(interpolate(frame, [10, 24], [0, 0.8], clamp), hookOut),
        }}
      >
        {t.hook.reciter}
      </div>

      {/* ── Collapse into a point of light → icon → name ─────── */}
      <div
        style={{
          position: "absolute",
          left: cx,
          top: verseY,
          width: 40,
          height: 40,
          marginLeft: -20,
          marginTop: -20,
          borderRadius: 40,
          backgroundColor: "#FFF6DA",
          boxShadow: "0 0 60px 30px rgba(246, 219, 154, 0.7)",
          scale: String(interpolate(frame, [COLLAPSE + 4, COLLAPSE + 14, STAR + 6], [0, 1.4, 0], clamp)),
        }}
      />

      <div
        style={{
          position: "absolute",
          left: mark.x - mark.size / 2,
          top: mark.y - mark.size / 2,
          filter: "drop-shadow(0 40px 60px rgba(0, 0, 0, 0.45))",
        }}
      >
        <RahlaMark size={mark.size} star={starIn} road={road} glint={glint} twinkle={frame * 0.5} />
      </div>

      <div
        style={{
          position: "absolute",
          ...(v ? { left: 0, right: 0, top: 1010, textAlign: "center" } : { left: 880, right: 80, top: 330, textAlign: "left" }),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: v ? "center" : "flex-start",
            gap: 36,
          }}
        >
          <span style={{ fontFamily: serif, fontSize: v ? 200 : 190, lineHeight: 1.05, color: C.fg, letterSpacing: "-0.02em" }}>
            <RiseWord at={NAME}>Rahla</RiseWord>
          </span>
          <span style={{ fontFamily: arabic, fontWeight: 700, fontSize: v ? 150 : 140, lineHeight: 1.3, color: C.gold }}>
            <RiseWord at={NAME + 5}>رحلة</RiseWord>
          </span>
        </div>
        <div style={{ fontFamily: serif, fontSize: v ? 82 : 74, lineHeight: 1.1, color: C.goldHi, marginTop: v ? 6 : 0 }}>
          {t.logo.slogan.split(" ").map((w, i) => (
            <React.Fragment key={i}>
              <RiseWord at={NAME + 10 + i * 2} italic>
                {w}
              </RiseWord>{" "}
            </React.Fragment>
          ))}
        </div>
        <div
          style={{
            fontFamily: sans,
            fontWeight: 600,
            fontSize: v ? 32 : 30,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: C.muted,
            marginTop: v ? 44 : 40,
            opacity: interpolate(frame, [NAME + 20, NAME + 34], [0, 1], clamp),
          }}
        >
          {t.logo.verbs}
        </div>
      </div>

      {/* The recitation plays alone: no sound effect overlaps it. */}
      <Audio
        name="An-Nas 1 (Alafasy)"
        src={staticFile("audio/alafasy-114.mp3")}
        from={RECITE}
        durationInFrames={Math.ceil((AUDIO_MS * fps) / 1000)}
        volume={interpolate(frame, [msToFrame(AUDIO_MS) - 8, msToFrame(AUDIO_MS)], [1, 0], clamp)}
        premountFor={fps}
      />
      <Audio name="Gather" src={staticFile("sfx/whoosh.wav")} from={COLLAPSE + 2} volume={0.45} premountFor={fps} />
      <Audio name="Star lights" src={staticFile("sfx/ding.wav")} from={GLINT} volume={0.22} premountFor={fps} />
    </AbsoluteFill>
  );
};
