export type SceneMoodId = "moonlit" | "jade" | "nijin";

export interface SceneMoodPalette {
  id: SceneMoodId;
  name: string;
  swatch: string;
  swatchRim: string;
  subtitle: string;
  verse: string;
  accent: string;
  accentSoft: string;
  chimeBaseHz: number;
}
