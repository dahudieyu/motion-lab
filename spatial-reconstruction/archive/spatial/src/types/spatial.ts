/**
 * 文件作用：V2 空间重构实验的共享领域类型。
 *
 * 职责：
 * - 定义四种主模式、过渡状态、UI 状态与三维场景参数。
 * - 作为 useExperience、过渡控制器、UI 组件与三维组件之间的统一契约。
 *
 * 不负责具体动画计算或 Three.js 对象创建。
 */

/** 四个主要交互模式。 */
export type SceneMode = "observe" | "particles" | "scan" | "explode";

/** loading：等待场景；intro：短开场；transitioning：模式过渡中；ready：稳定状态。 */
export type TransitionStatus = "loading" | "intro" | "transitioning" | "ready";

/** 结构观测模式下的两种显示形式。 */
export type DisplayForm = "solid" | "wireframe";

/**
 * 三维场景的实时参数对象。
 * GSAP 时间轴只修改这份普通对象；三维组件在 useFrame 中只读取它，
 * 因此每个属性只有一个动画写入者，避免属性争夺。
 */
export type SceneParams = {
  /** 开场聚合偏移：1 = 部件散开，0 = 完整结构。 */
  introOffset: number;
  /** 空间参考网格 / 坐标轴显现权重 0 ~ 1。 */
  referenceOpacity: number;
  /** 实体雕塑透明度 0 ~ 1。 */
  solidOpacity: number;
  /** 线框透明度 0 ~ 1（观测线框、解构边线、扫描重建线框共用）。 */
  wireOpacity: number;
  /** 点云透明度 0 ~ 1。 */
  pointOpacity: number;
  /** 点云扩散度 0 ~ 1，0 贴合模型表面，1 最大程度散开。 */
  pointSpread: number;
  /** 部件展开度 0 ~ 1，0 完整结构，1 完全分离。 */
  explodeAmount: number;
  /** 扫描平面（面 + 网格 + 边框）透明度 0 ~ 1。 */
  scanPlaneOpacity: number;
  /** 扫描进度 0 ~ 1，与 UI 和扫描平面位置同步。 */
  scanProgress: number;
  /** 着色器扫描显现进度 0 ~ 1（扫描遮罩关闭时不影响可见性）。 */
  scanReveal: number;
  /** 扫描遮罩权重 0 ~ 1：0 表示不裁切，1 表示按局部 X 坐标显现。 */
  scanMask: number;
  /** 解构定位线透明度 0 ~ 1。 */
  locatorOpacity: number;
  /** 解构时相机后移混合量 0 ~ 1。 */
  cameraDistanceMix: number;
};

/** 控制器向 React UI 回传的状态片段。 */
export type ControllerSnapshot = {
  activeMode: SceneMode;
  targetMode: SceneMode;
  status: TransitionStatus;
  transitionId: number;
  scanProgress: number;
  isScanPaused: boolean;
};

/** React UI 完整状态：控制器快照 + 用户可调参数 + 面板开关。 */
export type ExperienceUiState = ControllerSnapshot & {
  autoRotate: boolean;
  spread: number;
  explodeAmount: number;
  wireframe: boolean;
  scanSpeed: number;
  metricsOpen: boolean;
  helpOpen: boolean;
  reducedMotion: boolean;
};

/** 过渡控制器观察者：只通过回调通知模式、状态与扫描进度。 */
export type ExperienceObserver = {
  onSnapshot: (patch: Partial<ControllerSnapshot>) => void;
};

/** 控制器在创建模式过渡时读取的设置快照。 */
export type TransitionSettings = {
  spread: number;
  explodeAmount: number;
  wireframe: boolean;
  scanSpeed: number;
  reducedMotion: boolean;
};
