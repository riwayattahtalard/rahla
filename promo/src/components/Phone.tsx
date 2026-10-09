import React from "react";
import { sans } from "../theme";
import { StatusIcons } from "./Icons";

type Props = {
  readonly width: number;
  readonly height: number;
  readonly screen?: string;
  readonly bar?: string;
  readonly barInk?: string;
  readonly children: React.ReactNode;
  readonly style?: React.CSSProperties;
};

/**
 * A plain Android phone: dark bezel, rounded screen, status bar. The screen
 * content is drawn in code (not screenshots) so it stays sharp and animatable.
 */
export const Phone: React.FC<Props> = ({
  width,
  height,
  screen = "#0A120F",
  bar = "#0A120F",
  barInk = "#FFFFFF",
  children,
  style,
}) => {
  const bezel = width * 0.024;
  const radius = width * 0.115;
  const barH = width * 0.085;
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        padding: bezel,
        borderRadius: radius,
        background: "linear-gradient(160deg, #2A2F2D, #141716 40%, #1D2220)",
        boxShadow:
          "0 0 0 2px rgba(255,255,255,0.06), 0 60px 120px rgba(0,0,0,0.55), 0 0 160px rgba(226,180,88,0.16)",
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: radius - bezel,
          overflow: "hidden",
          backgroundColor: screen,
        }}
      >
        <div
          style={{
            position: "absolute",
            zIndex: 5,
            left: 0,
            right: 0,
            top: 0,
            height: barH,
            backgroundColor: bar,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: `0 ${width * 0.07}px`,
            fontFamily: sans,
            fontWeight: 600,
            fontSize: barH * 0.4,
            color: barInk,
          }}
        >
          <span>9:41</span>
          <StatusIcons height={barH * 0.32} color={barInk} />
        </div>
        <div style={{ position: "absolute", top: barH, left: 0, right: 0, bottom: 0 }}>{children}</div>
      </div>
    </div>
  );
};
