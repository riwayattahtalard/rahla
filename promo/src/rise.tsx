import type { TransitionPresentation, TransitionPresentationComponentProps } from "@remotion/transitions";
import React from "react";
import { AbsoluteFill } from "remotion";

type RiseProps = Record<string, never>;

/**
 * The scenes float over the shared backdrop: the old one drifts up and fades
 * out, then the new one rises in. The backdrop itself never cuts.
 */
const Rise: React.FC<TransitionPresentationComponentProps<RiseProps>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
}) => {
  const entering = presentationDirection === "entering";
  // One after the other, never both at once: out in the first half, in in the second.
  const out = Math.min(1, p * 2);
  const inn = Math.max(0, p * 2 - 1);
  return (
    <AbsoluteFill
      style={{
        opacity: entering ? inn : 1 - out,
        translate: entering ? `0 ${(1 - inn) * 60}px` : `0 ${-out * 60}px`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const rise = (): TransitionPresentation<RiseProps> => ({ component: Rise, props: {} });
