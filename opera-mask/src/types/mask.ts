/**
 * 文件作用：戏曲面具交互体验的共享类型定义。
 */

/** 四面原创戏曲脸谱角色。 */
export type MaskId = "hong" | "mo" | "jin" | "shuang";

/** loading：等待画布；intro：入戏开场；idle：可交互；changing：变脸过渡中。 */
export type MaskPhase = "loading" | "intro" | "idle" | "changing";

/**
 * 三维场景的实时参数。
 * 只有 GSAP 过渡控制器会修改这份普通对象，三维组件在 useFrame 中只读取。
 */
export type MaskSceneParams = {
  /** 开场进度 0 → 1：面具显形、光环展开。 */
  intro: number;
  /** 开场附加旋转角（弧度），从侧向转到正面。 */
  introSpin: number;
  /** 变脸累计圈数；每完成一次变脸 +1，对应绕 Y 轴旋转 2π。 */
  flip: number;
  /** 面具缩放（变脸时轻微脉冲，开场从 0.84 → 1）。 */
  scale: number;
  /** 面具整体不透明度。 */
  maskOpacity: number;
  /** 背后月轮 / 光环显现权重 0 ~ 1。 */
  halo: number;
  /** 变脸金色闪光强度 0 ~ 1。 */
  flash: number;
  /** 变脸墨金粒子爆发进度 0 → 1。 */
  burst: number;
  /** 描金状态 0 ~ 1：金线网格、金边与金饰增强。 */
  gild: number;
};

/** 控制器向 React UI 回传的状态。 */
export type MaskObserver = {
  onPhase: (phase: MaskPhase) => void;
  /** 在变脸旋转到背面时切换当前三维面具与配色。 */
  onApplyMask: (id: MaskId) => void;
};

/** UI 状态。 */
export type MaskUiState = {
  selectedId: MaskId;
  sceneMaskId: MaskId;
  phase: MaskPhase;
  gilded: boolean;
  autoPlay: boolean;
  autoRotate: boolean;
  reducedMotion: boolean;
  aboutOpen: boolean;
};

/** 单个角色的视觉与文案配置。 */
export type MaskMeta = {
  id: MaskId;
  order: number;
  /** 单字印章，例如「赤」。 */
  surname: string;
  /** 角色名，例如「忠义」。 */
  name: string;
  /** 英文代号。 */
  code: string;
  /** 英文主题词。 */
  english: string;
  /** 一句题词。 */
  verse: string;
  /** 三条真实的脸谱纹样特征。 */
  traits: [string, string, string];
  /** 色谱名称，与 swatches 一一对应。 */
  swatchNames: [string, string, string, string];
  colors: {
    /** 二维 UI 主强调色。 */
    ui: string;
    /** 三维面具底色（用于背光、粒子与阴影参考）。 */
    aura: string;
    /** 面具金属边 / 饰件颜色。 */
    metal: string;
    /** 粒子 / 闪光颜色。 */
    spark: string;
  };
  /** 脸谱画布上的用色。 */
  paint: {
    base: string;
    baseDeep: string;
    secondary: string;
    accent: string;
    line: string;
    gold: string;
  };
};
