/**
 * 文件作用：四面原创戏曲脸谱的文案、色谱与三维配色。
 *
 * 所有脸谱均为原创设计，不复制任何具体剧目、文物或游戏素材。
 */

import type { MaskId, MaskMeta } from "@/types/mask";

export const MASK_ORDER: MaskId[] = ["hong", "mo", "jin", "shuang"];

export const MASK_META: Record<MaskId, MaskMeta> = {
  hong: {
    id: "hong",
    order: 0,
    surname: "赤",
    name: "忠义",
    code: "VERMILION",
    english: "LOYALTY",
    verse: "一声锣响，赤面登台；丹心照夜，肝胆如霜。",
    traits: ["朱砂罩面", "丹凤吊眼", "火焰额纹"],
    swatchNames: ["朱砂", "墨黑", "赤金", "月白"],
    colors: {
      ui: "#C5402E",
      aura: "#E45832",
      metal: "#D9AE63",
      spark: "#F4C56B",
    },
    paint: {
      base: "#96301F",
      baseDeep: "#4B0F0B",
      secondary: "#17110F",
      accent: "#E6C073",
      line: "#F3E4C8",
      gold: "#D9AE63",
    },
  },
  mo: {
    id: "mo",
    order: 1,
    surname: "墨",
    name: "刚正",
    code: "INK",
    english: "JUSTICE",
    verse: "铁面无私，月照公堂；一笔记尽，人间炎凉。",
    traits: ["玄墨底", "白眉入鬓", "额月金纹"],
    swatchNames: ["玄墨", "月白", "赤金", "黛青"],
    colors: {
      ui: "#D3B070",
      aura: "#5C8D7C",
      metal: "#D8B876",
      spark: "#C9E1D2",
    },
    paint: {
      base: "#1C1A17",
      baseDeep: "#070706",
      secondary: "#EBE2CE",
      accent: "#C9A15A",
      line: "#EBE2CE",
      gold: "#D8B876",
    },
  },
  jin: {
    id: "jin",
    order: 2,
    surname: "金",
    name: "神威",
    code: "GILT",
    english: "DIVINITY",
    verse: "金甲耀日，神目开天；云旗卷处，万籁肃然。",
    traits: ["泥金罩面", "三目神纹", "青绿云纹"],
    swatchNames: ["泥金", "朱砂", "石绿", "月白"],
    colors: {
      ui: "#D9B25B",
      aura: "#F0C467",
      metal: "#F0D38E",
      spark: "#FFE2A0",
    },
    paint: {
      base: "#B98C3F",
      baseDeep: "#614418",
      secondary: "#8F2B20",
      accent: "#3E7368",
      line: "#F5E7C6",
      gold: "#E7C67A",
    },
  },
  shuang: {
    id: "shuang",
    order: 3,
    surname: "霜",
    name: "机谋",
    code: "FROST",
    english: "INTRIGUE",
    verse: "粉面含霜，笑里藏锋；帘后一顾，满座无声。",
    traits: ["霜粉底", "剑眉斜飞", "面裂暗纹"],
    swatchNames: ["霜白", "墨黑", "胭脂", "冷金"],
    colors: {
      ui: "#B84233",
      aura: "#D9D2C2",
      metal: "#C4A46A",
      spark: "#EFE8D8",
    },
    paint: {
      base: "#DED7C8",
      baseDeep: "#938B7C",
      secondary: "#1B1917",
      accent: "#A12C25",
      line: "#2B2723",
      gold: "#C4A46A",
    },
  },
};

export const MASK_LIST: MaskMeta[] = MASK_ORDER.map((id) => MASK_META[id]);

export function getNextMaskId(id: MaskId): MaskId {
  const index = MASK_ORDER.indexOf(id);
  return MASK_ORDER[(index + 1) % MASK_ORDER.length];
}
