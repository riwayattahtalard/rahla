import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import React from "react";
import { AbsoluteFill, Easing, staticFile, useVideoConfig } from "remotion";
import { Backdrop } from "./components/Backdrop";
import { Lang } from "./copy";
import { rise } from "./rise";
import { Consistency } from "./scenes/Consistency";
import { Cta } from "./scenes/Cta";
import { EveryDay } from "./scenes/EveryDay";
import { Memorise } from "./scenes/Memorise";
import { Opening } from "./scenes/Opening";
import { PathScene } from "./scenes/PathScene";
import { Pledge } from "./scenes/Pledge";

// 315 + 150 + 130 + 125 + 150 + 80 + 85 = 1035 frames of scenes,
// minus 6 transitions × 15 frames = 945 frames = 31.5 s at 30 fps.
const T = 15;
const timing = linearTiming({ durationInFrames: T, easing: Easing.inOut(Easing.cubic) });

type Props = { readonly lang: Lang };

/** The 31-second promo: hook, logo, five features, promise, call to action. */
export const Promo: React.FC<Props> = ({ lang }) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill>
      <Backdrop />
      <TransitionSeries>
        <TransitionSeries.Sequence name="Opening" durationInFrames={315} premountFor={fps}>
          <Opening lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Path" durationInFrames={150} premountFor={fps}>
          <PathScene lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Memorise" durationInFrames={130} premountFor={fps}>
          <Memorise lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Consistency" durationInFrames={125} premountFor={fps}>
          <Consistency lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Every day" durationInFrames={150} premountFor={fps}>
          <EveryDay lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Pledge" durationInFrames={80} premountFor={fps}>
          <Pledge lang={lang} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={rise()} timing={timing} />
        <TransitionSeries.Sequence name="Call to action" durationInFrames={85} premountFor={fps}>
          <Cta lang={lang} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <Audio name="To Path" src={staticFile("sfx/whoosh.wav")} from={300} volume={0.18} premountFor={fps} />
      <Audio name="To Memorise" src={staticFile("sfx/whoosh.wav")} from={435} volume={0.18} premountFor={fps} />
      <Audio name="To Consistency" src={staticFile("sfx/whoosh.wav")} from={550} volume={0.18} premountFor={fps} />
      <Audio name="To Every day" src={staticFile("sfx/whoosh.wav")} from={660} volume={0.18} premountFor={fps} />
      <Audio name="To Pledge" src={staticFile("sfx/whoosh.wav")} from={795} volume={0.18} premountFor={fps} />
      <Audio name="To Call to action" src={staticFile("sfx/whoosh.wav")} from={860} volume={0.18} premountFor={fps} />
    </AbsoluteFill>
  );
};
