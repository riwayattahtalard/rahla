import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { Backdrop } from "./Backdrop";
import { Headline } from "./Headline";

type Props = {
  readonly kicker?: string;
  readonly title: string;
  readonly em?: string;
  readonly sub?: string;
  readonly backdrop?: boolean;
  /** Design size of the visual, laid out for the 1080-wide vertical frame. */
  readonly visual: { w: number; h: number; top?: number; scaleL?: number; topL?: number };
  readonly children: React.ReactNode;
};

/**
 * Feature scene frame. Vertical: headline on top, visual below (like the store
 * screenshots). Landscape: headline on the left, visual on the right, scaled.
 */
export const SceneLayout: React.FC<Props> = ({ kicker, title, em, sub, backdrop, visual, children }) => {
  const { width, height } = useVideoConfig();
  const v = height > width;
  const scale = v ? 1 : (visual.scaleL ?? Math.min(1, 960 / visual.h));
  const left = v ? (width - visual.w) / 2 : 1390 - (visual.w * scale) / 2;
  const top = v ? (visual.top ?? 600) : (visual.topL ?? (height - visual.h * scale) / 2);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {backdrop ? <Backdrop /> : null}
      <Headline
        kicker={kicker}
        title={title}
        em={em}
        sub={sub}
        align={v ? "center" : "left"}
        size={v ? 112 : 96}
        style={
          v
            ? { position: "absolute", left: 70, right: 70, top: 150 }
            : { position: "absolute", left: 130, width: 700, top: "50%", translate: "0 -50%" }
        }
      />
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: visual.w,
          height: visual.h,
          scale: String(scale),
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
