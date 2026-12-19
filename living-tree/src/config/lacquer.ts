import type { SceneMoodId, SceneMoodPalette } from "@/types/lacquer";

export const MOOD_ORDER: SceneMoodId[] = ["moonlit", "jade", "nijin"];

export const SCENE_MOODS: Record<SceneMoodId, SceneMoodPalette> = {
  moonlit: {
    id: "moonlit",
    name: "月夜金瀑",
    swatch: "#17100a",
    swatchRim: "#eab95a",
    subtitle: "MOONLIT URUSHI & GOLD",
    verse: "玄漆夜空悬金月，青绿峭崖倚古松，飞瀑流金入静湖",
    accent: "#ebc067",
    accentSoft: "rgba(235, 192, 103, 0.17)",
    chimeBaseHz: 261.63,
  },
  jade: {
    id: "jade",
    name: "螺钿玄青",
    swatch: "#12343b",
    swatchRim: "#96e0d8",
    subtitle: "AZURITE & SILVER MOON",
    verse: "玄青螺钿映银月，寒山冷瀑沉寂清辉",
    accent: "#9adcd8",
    accentSoft: "rgba(154, 220, 216, 0.17)",
    chimeBaseHz: 329.63,
  },
  nijin: {
    id: "nijin",
    name: "黑漆泥金",
    swatch: "#0d0b09",
    swatchRim: "#e6be65",
    subtitle: "IMPERIAL BLACK & GOLD",
    verse: "极简玄黑大漆，通幅唯余泥金古松、飞瀑与金云",
    accent: "#e8c068",
    accentSoft: "rgba(232, 192, 104, 0.16)",
    chimeBaseHz: 246.94,
  },
};

export function getNextMood(current: SceneMoodId): SceneMoodId {
  const idx = MOOD_ORDER.indexOf(current);
  return MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
}
