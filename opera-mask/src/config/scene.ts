/**
 * 文件作用：千面 · 三维面具场景的几何、相机、灯光、光环与粒子配置。
 */

export const SCENE_CONFIG = {
  geometry: {
    /** 面具参数网格分段：s、t 均在 [-1, 1] 取值后映射到圆润脸型。 */
    segmentsU: 96,
    segmentsV: 96,
    /** 面具的纵向范围（世界单位）。 */
    yMin: -1.16,
    yMax: 1.16,
    /** 面具整体相对相机的高度偏移。 */
    modelY: 0,
    /** 背壳厚度（沿法线向内偏移）。 */
    thickness: 0.065,
  },

  camera: {
    /** 接近正面、略带侧俯的观察机位。 */
    position: [1.1, 0.32, 6.55] as [number, number, number],
    target: [0, 0.0, 0] as [number, number, number],
    fov: 33,
    near: 0.1,
    far: 70,
    /** 移动端拉远倍数，给上下 UI 留出空间。 */
    mobileDistanceScale: 1.45,
    minDistance: 3.4,
    maxDistance: 11.5,
    /** 允许几乎完整的水平环绕与较大的俯仰范围。 */
    minPolar: 0.42,
    maxPolar: 2.4,
  },

  controls: {
    dampingFactor: 0.07,
    rotateSpeed: 0.55,
    zoomSpeed: 0.7,
  },

  halo: {
    /** 月轮 / 光环三条同心圆半径与刻度数量。 */
    radii: [2.2, 2.52, 2.82],
    ticks: 60,
    tickInner: 2.86,
    tickOuter: 2.98,
  },

  particles: {
    desktopAmbient: 300,
    mobileAmbient: 160,
    burstCount: 320,
    ambientRadiusMin: 1.35,
    ambientRadiusMax: 3.6,
    seed: 20260316,
  },

  textures: {
    /** 脸谱贴图画布分辨率：宽高比与面具平面 UV 物理比例一致。 */
    width: 944,
    height: 1400,
  },

  renderer: {
    dpr: [1, 2] as [number, number],
  },
} as const;

/** 根据设备类型计算初始相机位置。 */
export function getInitialCameraPosition(isMobile: boolean): [number, number, number] {
  const [x, y, z] = SCENE_CONFIG.camera.position;
  const scale = isMobile ? SCENE_CONFIG.camera.mobileDistanceScale : 1;
  return [x * scale, y * scale, z * scale];
}

/** 三维场景基础色（与 theme.css 对应）。 */
export const SCENE_COLORS = {
  ink: "#0F0E0C",
  inkSoft: "#171512",
  paper: "#E8DFCB",
  gold: "#C9A15A",
  cinnabar: "#A62B22",
} as const;
