import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { C, sans, serif } from "../theme";

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

/** One word sliding up out of its own mask, like the landing page titles. */
export const RiseWord: React.FC<{
  children: React.ReactNode;
  at: number;
  italic?: boolean;
  color?: string;
}> = ({ children, at, italic, color }) => {
  const frame = useCurrentFrame();
  return (
    <span
      style={{
        display: "inline-block",
        overflow: "hidden",
        verticalAlign: "top",
        padding: "0.08em 0.04em 0.16em",
        margin: "-0.08em -0.04em -0.16em",
      }}
    >
      <span
        style={{
          display: "inline-block",
          fontStyle: italic ? "italic" : "normal",
          color,
          translate: `0 ${interpolate(frame, [at, at + 20], [110, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: EASE,
          })}%`,
        }}
      >
        {children}
      </span>
    </span>
  );
};

type Props = {
  readonly kicker?: string;
  readonly title: string;
  readonly em?: string;
  readonly sub?: string;
  readonly align: "center" | "left";
  readonly size: number;
  readonly delay?: number;
  readonly style?: React.CSSProperties;
};

/**
 * Kicker + serif title whose last words are gold italic (the store screenshot
 * style), each word rising in turn, then an optional supporting line.
 */
export const Headline: React.FC<Props> = ({ kicker, title, em, sub, align, size, delay = 0, style }) => {
  const frame = useCurrentFrame();
  const words = [
    ...title.split(" ").map((w) => ({ w, em: false })),
    ...(em ? em.split(" ").map((w) => ({ w, em: true })) : []),
  ];
  const start = delay + (kicker ? 6 : 0);
  const afterTitle = start + words.length * 3 + 10;

  return (
    <div style={{ textAlign: align, ...style }}>
      {kicker ? (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: size * 0.14,
            fontFamily: sans,
            fontWeight: 700,
            fontSize: size * 0.26,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            color: C.gold,
            opacity: interpolate(frame, [delay, delay + 12], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <span
            style={{
              width: size * 0.3,
              height: 2,
              backgroundColor: C.gold,
              scale: `${interpolate(frame, [delay, delay + 16], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: EASE,
              })} 1`,
            }}
          />
          {kicker}
        </div>
      ) : null}
      <div
        style={{
          fontFamily: serif,
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: "-0.02em",
          color: C.fg,
          marginTop: kicker ? size * 0.22 : 0,
        }}
      >
        {words.map((x, i) =>
          x.em ? null : (
            <React.Fragment key={i}>
              <RiseWord at={start + i * 3}>{x.w}</RiseWord>{" "}
            </React.Fragment>
          ),
        )}
        {/* the gold words never break apart */}
        <span style={{ whiteSpace: "nowrap" }}>
          {words.map((x, i) =>
            x.em ? (
              <React.Fragment key={i}>
                <RiseWord at={start + i * 3} italic color={C.goldHi}>
                  {x.w}
                </RiseWord>
                {i < words.length - 1 ? " " : null}
              </React.Fragment>
            ) : null,
          )}
        </span>
      </div>
      {sub ? (
        <div
          style={{
            fontFamily: sans,
            fontWeight: 500,
            fontSize: size * 0.36,
            lineHeight: 1.35,
            color: C.muted,
            marginTop: size * 0.3,
            opacity: interpolate(frame, [afterTitle, afterTitle + 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: `0 ${interpolate(frame, [afterTitle, afterTitle + 18], [16, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: EASE,
            })}px`,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
};
