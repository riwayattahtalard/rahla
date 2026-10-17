import { Composition, Folder } from "remotion";
import { Promo } from "./Promo";
import { Consistency } from "./scenes/Consistency";
import { Cta } from "./scenes/Cta";
import { EveryDay } from "./scenes/EveryDay";
import { Memorise } from "./scenes/Memorise";
import { Opening } from "./scenes/Opening";
import { PathScene } from "./scenes/PathScene";
import { Pledge } from "./scenes/Pledge";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Promo">
        {/* Reels, TikTok, Shorts, WhatsApp status */}
        <Composition
          id="Rahla-Vertical-FR"
          component={Promo}
          durationInFrames={945}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr" }}
        />
        {/* YouTube → Play Store promo video, landing page */}
        <Composition
          id="Rahla-Landscape-FR"
          component={Promo}
          durationInFrames={945}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ lang: "fr" }}
        />
      </Folder>
      <Folder name="Scenes">
        <Composition
          id="Opening"
          component={Opening}
          durationInFrames={315}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="Path"
          component={PathScene}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="Memorise"
          component={Memorise}
          durationInFrames={130}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="Consistency"
          component={Consistency}
          durationInFrames={125}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="EveryDay"
          component={EveryDay}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="Pledge"
          component={Pledge}
          durationInFrames={80}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
        <Composition
          id="CallToAction"
          component={Cta}
          durationInFrames={85}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ lang: "fr", backdrop: true }}
        />
      </Folder>
    </>
  );
};
