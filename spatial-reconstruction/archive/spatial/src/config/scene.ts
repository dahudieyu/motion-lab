/**
 * 文件作用：集中管理 V2 三维场景的原创几何、点云、解构、扫描、相机、灯光与颜色参数。
 *
 * 三维颜色与 src/styles/theme.css 中的 CSS 变量一一对应：
 * background / ink / muted / grid / scan / accent。
 * 修改主题色时请两处同步。
 */

import type { SceneMode } from "@/types/spatial";

/** Three.js 使用的颜色（与 theme.css 对应）。 */
export const THREE_COLORS = {
  background: "#E2E1D8", // --color-background
  ink: "#F6F6FF", // --color-ink
  muted: "#929292", // --color-muted（比初始值略深，保证小字号对比度）
  grid: "#CDD0C4", // --color-grid
  scan: "#ffbc72", // --color-scan
  accent: "#ffbd62", // --color-accent 略加深，保持米灰背景上的可读性
  ceramic: "#7C867A", // 哑光陶瓷实体主色
  ceramicShadow: "#4F5952", // 实体暗部辅助色（灯光与材质不直接使用，供调色参考）
} as const;

/** 四个主模式的 UI 文案；键必须覆盖 SceneMode。 */
export const MODE_META: Record<SceneMode, { label: string; code: string; description: string }> = {
  observe: {
    label: "初生",
    code: "Bloom",
    description: "完整实体或线框，观察整体结构",
  },
  particles: {
    label: "流萤",
    code: "Fireflies",
    description: "表面采样点云与扩散控制",
  },
  scan: {
    label: "拾光",
    code: "Light",
    description: "局部扫描平面逐层重建几何",
  },
  explode: {
    label: "离枝",
    code: "Drift",
    description: "结构部件有序分离与展开观察",
  },
};

/** 主模式按钮与快捷键顺序（键盘 1–4）。 */
export const MODE_ORDER: SceneMode[] = ["observe", "particles", "scan", "explode"];

export const SCENE_CONFIG = {
  geometry: {
    branches: 14,
    roots: 15,
  },

  pointCloud: {
    desktopCount: 18000,
    mobileCount: 8500,
    /** 固定随机种子：刷新页面后采样点、散开方向完全一致。 */
    seed: 20261216,
    size: 0.031,
    sizeJitter: 0.55,
    /** spread = 1 时采样点沿散开方向的最大位移（世界单位）。 */
    scatterDistance: 0.74,
    /** 散开方向中随机分量与表面法线分量的混合比例。 */
    scatterRandomMix: 0.24,
    /** 扫描前沿高亮半宽（世界单位）。 */
    frontWidth: 0.045,
  },

  wireframe: {
    /** 结构观测线框透明度。 */
    observeOpacity: 0.9,
    /** 解构模式中部件真实边线的辅助透明度。 */
    explodeOpacity: 0.32,
    /** 扫描重建线框透明度。 */
    scanOpacity: 0.88,
    /** 扫描前沿软边宽度（归一化局部 X 坐标）。 */
    buildEdge: 0.012,
  },

  scan: {
    /** 扫描平面在模型包围盒外额外留出的边距。 */
    padding: 0.09,
    gridDivisions: 12,
    fillOpacity: 0.018,
    gridOpacity: 0.025,
    borderOpacity: 0.09,
    /** 未扫描区域点云幽灵透明度。 */
    ghostOpacity: 0.07,
  },

  explode: {
    /** 完全展开时结构部件向外分离的距离。 */
    distance: 0.68,
    /** 有序分离的延迟窗口比例：0 为同时运动，0.35 表示按索引滞后。 */
    stagger: 0.35,
    /** 开场聚合时部件从局部偏移位置回到原位的距离。 */
    introDistance: 0.52,
    introStagger: 0.35,
    /** 部件展开时附加的局部旋转角度（弧度）。 */
    rotationAngle: 0.85,
  },

  camera: {
    /** 默认相机位置：略带俯视的斜角，展示体系深度。 */
    position: [0, 0.22, 6.6] as [number, number, number],
    target: [0, -0.04, 0] as [number, number, number],
    fov: 36,
    near: 0.1,
    far: 80,
    /** 移动端竖屏拉远倍数。 */
    mobileDistanceScale: 1,
    minDistance: 3.4,
    maxDistance: 19,
    /** 解构模式相机额外后移比例（0.16 = 16%）。 */
    explodePullback: 0.18,
  },

  controls: {
    dampingFactor: 0.07,
    rotateSpeed: 0.65,
    zoomSpeed: 0.7,
    minPolarAngle: 0.2,
    maxPolarAngle: Math.PI - 0.2,
  },

  reference: {
    gridSize: 11,
    gridDivisions: 22,
    floorY: -2.55,
    axisLength: 2.45,
    tickStep: 0.5,
    ringRadius: 2.95,
    ringTicks: 60,
  },

  renderer: {
    dpr: [1, 2] as [number, number],
  },
} as const;

/** 根据设备类型计算初始相机位置：移动端竖屏适当拉远。 */
export function getInitialCameraPosition(isMobile: boolean): [number, number, number] {
  const [x, y, z] = SCENE_CONFIG.camera.position;
  const scale = isMobile ? SCENE_CONFIG.camera.mobileDistanceScale : 1;
  return [x * scale, y * scale, z * scale];
}
