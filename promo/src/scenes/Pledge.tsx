import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop } from "../components/Backdrop";
import { RiseWord } from "../components/Headline";
import { COPY, Lang } from "../copy";
import { C, sans, serif } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Props = { readonly lang: Lang; readonly backdrop?: boolean };

/** "Free. No ads. No tracking." */
export const Pledge: React.FC<Props> = ({ lang, backdrop = false }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const v = height > width;
  const t = COPY[lang].promise;

  return (
    <AbsoluteFill style={{ overflow: "hidden", justifyContent: "center", alignItems: "center" }}>
      {backdrop ? <Backdrop /> : null}
      <div style={{ textAlign: "center", padding: "0 80px" }}>
        {t.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: serif,
              fontSize: v ? 156 : 132,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              color: i === t.lines.length - 1 ? C.goldHi : C.fg,
            }}
          >
            <RiseWord at={4 + i * 9} italic={i === t.lines.length - 1}>
              {line}
            </RiseWord>
          </div>
        ))}
        <div
          style={{
            fontFamily: sans,
            fontWeight: 500,
            fontSize: v ? 44 : 40,
            color: C.muted,
            marginTop: v ? 56 : 40,
            opacity: interpolate(frame, [34, 48], [0, 1], clamp),
          }}
        >
          {t.sub}
        </div>
      </div>
    </AbsoluteFill>
  );
};
