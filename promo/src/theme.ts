// Rahla brand, same tokens as landing/styles.css and the store visuals.
import { loadFont as loadAmiri } from "@remotion/google-fonts/Amiri";
import { loadFont as loadAmiriQuran } from "@remotion/google-fonts/AmiriQuran";
import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";

export const C = {
  night: "#04140F",
  deep: "#0B4A3B",
  green: "#17735B",
  gold: "#E2B458",
  goldHi: "#F6DB9A",
  goldLo: "#A97820",
  cream: "#F7F0E1",
  fg: "#EFE7D6",
  muted: "rgba(239, 231, 214, 0.62)",
  line: "rgba(239, 231, 214, 0.14)",
  // App surfaces (emerald theme) and Path colours.
  surface: "#121F1A",
  surfaceHi: "#18291F",
  page: "#0A120F",
  ok: "#4CC38A",
  flame: "#FF8A1F",
  nodeGold: "#F2B92C",
  nodeGoldDeep: "#B98309",
  dawnBg: "#FFF1DC",
  dawnInk: "#4A2E14",
  dawnMuted: "#9A7657",
  dawnAccent: "#E07A2F",
  dawnDeep: "#B35A18",
  locked: "#E4D5C3",
  lockedDeep: "#C7B49E",
};

export const GOLD_GRADIENT = `linear-gradient(135deg, ${C.goldHi}, ${C.gold} 55%, ${C.goldLo})`;

const latin: ("latin" | "latin-ext")[] = ["latin", "latin-ext"];

export const serif = loadInstrumentSerif("normal", { weights: ["400"], subsets: latin }).fontFamily;
loadInstrumentSerif("italic", { weights: ["400"], subsets: latin });
export const sans = loadManrope("normal", { weights: ["500", "600", "700", "800"], subsets: latin }).fontFamily;
export const arabic = loadAmiri("normal", { weights: ["400", "700"], subsets: ["arabic"] }).fontFamily;
export const quran = loadAmiriQuran("normal", { weights: ["400"], subsets: ["arabic"] }).fontFamily;
