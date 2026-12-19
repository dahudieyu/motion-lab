/**
 * 文件作用：V2 统一过渡控制器，管理唯一活动的 GSAP 时间轴与全部模式切换。
 *
 * 职责：
 * - 保存实时场景参数 params，由 GSAP 时间轴修改，三维组件只读取。
 * - requestMode 打断旧过渡并从当前参数状态创建新时间轴；旧回调凭 transitionId 失效。
 * - 处理开场、跳过、重扫、暂停 / 继续扫描、速度倍率、复位与减少运动偏好。
 * - 把模式状态与节流后的扫描进度通过 observer 同步给 React UI。
 *
 * 同一属性只有一个写入者：GSAP 写 params，useFrame 只做独立自转与读取派生变换。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import { SCENE_CONFIG } from "@/config/scene";
import type {
  ControllerSnapshot,
  ExperienceObserver,
  SceneMode,
  SceneParams,
  TransitionSettings,
  TransitionStatus,
} from "@/types/spatial";
import { clamp, clamp01 } from "@/utils/math";
import { buildIntroTransition } from "./introTransition";
import { buildObserveTransition, buildSkipIntroTransition } from "./observeTransition";
import { buildParticleTransition } from "./particleTransition";
import { buildScanTransition } from "./scanTransition";
import { buildExplodeTransition } from "./explodeTransition";

/** 初始场景参数：等待开场时部件散开、空间参考隐藏、实体未显现。 */
export function createInitialSceneParams(): SceneParams {
  return {
    introOffset: 1,
    referenceOpacity: 0,
    solidOpacity: 0,
    wireOpacity: 0,
    pointOpacity: 0,
    pointSpread: 0,
    explodeAmount: 0,
    scanPlaneOpacity: 0,
    scanProgress: 0,
    scanReveal: 1,
    scanMask: 0,
    locatorOpacity: 0,
    cameraDistanceMix: 0,
  };
}

export class TransitionController {
  /** 三维组件每帧读取的实时参数。 */
  readonly params: SceneParams = createInitialSceneParams();

  private readonly observer: ExperienceObserver;
  private animation: gsap.core.Animation | null = null;
  private scanTimeline: gsap.core.Timeline | null = null;

  private activeMode: SceneMode = "observe";
  private targetMode: SceneMode = "observe";
  private status: TransitionStatus = "loading";
  private transitionId = 0;
  private scanProgress = 0;
  private isScanPaused = false;

  private attached = false;
  private introStarted = false;
  private introCompleted = false;
  private userActed = false;
  private lastScanReport = { value: -1, time: 0 };

  private settings: TransitionSettings = {
    spread: ANIMATION_CONFIG.defaultParticleSpread,
    explodeAmount: ANIMATION_CONFIG.defaultExplosion,
    wireframe: false,
    scanSpeed: ANIMATION_CONFIG.defaultScanSpeed,
    reducedMotion: false,
  };

  constructor(observer: ExperienceObserver) {
    this.observer = observer;
  }

  // ---------------------------------------------------------------- 场景生命周期

  /** 三维场景挂载完成后由 SpatialScene 调用：若用户尚未操作则开始短开场。 */
  attachScene() {
    if (this.attached) return;
    this.attached = true;
    if (this.userActed || this.introCompleted) return;
    if (this.settings.reducedMotion) {
      this.completeIntroInstant();
      return;
    }
    if (this.introStarted) return;
    this.startIntro();
  }

  /** SpatialScene 卸载时调用：若开场尚未完成，重置以便 React 严格模式重新挂载后再次开场。 */
  detachScene() {
    this.attached = false;
    if (!this.introCompleted && !this.userActed) {
      this.cancelCurrent();
      this.introStarted = false;
      Object.assign(this.params, createInitialSceneParams());
      this.status = "loading";
      this.scanProgress = 0;
      this.isScanPaused = false;
      this.notify({ status: "loading", scanProgress: 0, isScanPaused: false });
    }
  }

  /** useExperience 卸载清理：终止活动时间轴，避免卸载后继续写入参数。 */
  dispose() {
    this.cancelCurrent();
    this.attached = false;
    if (!this.introCompleted && !this.userActed) this.introStarted = false;
  }

  // ---------------------------------------------------------------- 对外操作

  /** 用户或快捷键请求切换主模式；连续点击正在进入的同一模式会被忽略。 */
  requestMode(mode: SceneMode) {
    if (this.status === "intro" && mode === "observe") {
      this.skipIntro();
      return;
    }
    if (this.status === "transitioning" && this.targetMode === mode) return;
    if (this.status === "ready" && this.activeMode === mode && this.targetMode === mode) return;

    this.userActed = true;
    this.introCompleted = true;
    this.cancelCurrent();

    const id = ++this.transitionId;
    this.targetMode = mode;
    this.status = "transitioning";
    this.isScanPaused = false;
    this.scanProgress = 0;
    this.lastScanReport = { value: -1, time: 0 };

    this.notify({
      targetMode: mode,
      status: "transitioning",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });

    const timeline = this.createModeTimeline(mode, false);
    if (mode === "scan") this.scanTimeline = timeline;
    this.playTimeline(timeline, id, () => this.commitMode(mode, id));
  }

  /** 跳过开场：快速收拢到完整结构观测。 */
  skipIntro() {
    if (this.status !== "intro") return;
    this.userActed = true;
    this.introCompleted = true;
    this.cancelCurrent();
    const id = ++this.transitionId;
    this.targetMode = "observe";
    this.status = "transitioning";
    this.isScanPaused = false;
    this.notify({
      targetMode: "observe",
      status: "transitioning",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });
    const timeline = buildSkipIntroTransition(this.params, {
      reducedMotion: this.settings.reducedMotion,
    });
    this.playTimeline(timeline, id, () => this.commitMode("observe", id));
  }

  /** 复位：取消当前过渡与扫描，恢复默认模式参数并回到完整实体观测。 */
  resetAll() {
    this.userActed = true;
    this.introCompleted = true;
    this.cancelCurrent();
    const id = ++this.transitionId;
    this.targetMode = "observe";
    this.status = "transitioning";
    this.isScanPaused = false;
    this.scanProgress = 0;
    this.lastScanReport = { value: -1, time: 0 };
    this.settings.spread = ANIMATION_CONFIG.defaultParticleSpread;
    this.settings.explodeAmount = ANIMATION_CONFIG.defaultExplosion;
    this.settings.wireframe = false;
    this.settings.scanSpeed = ANIMATION_CONFIG.defaultScanSpeed;

    this.notify({
      targetMode: "observe",
      status: "transitioning",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });

    const timeline = buildObserveTransition(this.params, {
      wireframe: false,
      reducedMotion: this.settings.reducedMotion,
    });
    this.playTimeline(timeline, id, () => this.commitMode("observe", id));
  }

  /** 扫描暂停 / 继续：冻结同一条活动时间轴与当前进度，继续时从原进度恢复。 */
  toggleScanPause() {
    if (this.targetMode !== "scan") return;
    const timeline = this.scanTimeline;
    if (!timeline || this.animation !== timeline) return;
    if (this.status === "ready" || timeline.progress() >= 0.999) return;

    if (this.isScanPaused) {
      timeline.play();
      this.isScanPaused = false;
    } else {
      timeline.pause();
      this.isScanPaused = true;
    }
    this.notify({ isScanPaused: this.isScanPaused });
  }

  /** 重扫：取消当前扫描，回到起点重新执行扫描（沿用当前扫描速度）。 */
  rescanScan() {
    if (this.targetMode !== "scan" && this.activeMode !== "scan") return;
    this.userActed = true;
    this.introCompleted = true;
    this.cancelCurrent();
    const id = ++this.transitionId;
    this.targetMode = "scan";
    this.status = "transitioning";
    this.isScanPaused = false;
    this.scanProgress = 0;
    this.lastScanReport = { value: -1, time: 0 };

    // 重置扫描显现，让点云 / 线框回到未扫描起点，再由新时间轴重新推进
    this.params.scanProgress = 0;
    this.params.scanReveal = 0;
    this.params.scanMask = 1;

    this.notify({
      targetMode: "scan",
      status: "transitioning",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });

    const timeline = this.createModeTimeline("scan", true);
    this.scanTimeline = timeline;
    this.playTimeline(timeline, id, () => this.commitMode("scan", id));
  }

  // ---------------------------------------------------------------- 参数设置

  /** 调整扫描速度倍率；正在进行的扫描时间轴立即应用新速度。 */
  setScanSpeed(value: number) {
    this.settings.scanSpeed = clamp(
      value,
      ANIMATION_CONFIG.scanSpeedMin,
      ANIMATION_CONFIG.scanSpeedMax,
    );
    if (this.scanTimeline && this.animation === this.scanTimeline) {
      this.scanTimeline.timeScale(this.settings.scanSpeed);
    }
  }

  /** 调整点云扩散度：仅在粒子模式稳定状态下直接更新真实点云位置。 */
  setParticleSpread(value: number) {
    this.settings.spread = clamp01(value);
    if (this.activeMode === "particles" && this.status === "ready") {
      this.params.pointSpread = this.settings.spread;
    }
  }

  /** 调整解构展开度：仅在解构模式稳定状态下直接更新部件位置。 */
  setExplodeAmount(value: number) {
    this.settings.explodeAmount = clamp01(value);
    if (this.activeMode === "explode" && this.status === "ready") {
      this.params.explodeAmount = this.settings.explodeAmount;
    }
  }

  /** 结构观测中切换实体 / 线框：0.55 秒交叉显现，相机位置不变。 */
  setWireframe(enabled: boolean) {
    this.settings.wireframe = enabled;
    if (
      this.activeMode !== "observe" ||
      this.targetMode !== "observe" ||
      this.status !== "ready"
    ) {
      return;
    }
    this.cancelCurrent();
    const scale = this.settings.reducedMotion ? 0.05 : 1;
    const tween = gsap.to(this.params, {
      solidOpacity: enabled ? 0 : 1,
      wireOpacity: enabled ? SCENE_CONFIG.wireframe.observeOpacity : 0,
      duration: ANIMATION_CONFIG.wireframeDuration * scale,
      ease: "power2.inOut",
    });
    this.animation = tween;
    tween.eventCallback("onComplete", () => {
      if (this.animation === tween) this.animation = null;
    });
  }

  /** 响应系统减少运动偏好：跳过开场，后续过渡使用极短时长。 */
  setReducedMotion(reduced: boolean) {
    this.settings.reducedMotion = reduced;
    if (!reduced) return;
    if (this.status === "loading" || this.status === "intro") {
      this.userActed = true;
      this.completeIntroInstant();
    }
  }

  // ---------------------------------------------------------------- 内部实现

  private startIntro() {
    this.cancelCurrent();
    Object.assign(this.params, createInitialSceneParams());
    const id = ++this.transitionId;
    this.introStarted = true;
    this.introCompleted = false;
    this.status = "intro";
    this.activeMode = "observe";
    this.targetMode = "observe";
    this.scanProgress = 0;
    this.isScanPaused = false;
    this.lastScanReport = { value: -1, time: 0 };

    this.notify({
      status: "intro",
      activeMode: "observe",
      targetMode: "observe",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });

    const timeline = buildIntroTransition(this.params, { reducedMotion: false });
    this.playTimeline(timeline, id, () => {
      this.introCompleted = true;
      this.status = "ready";
      this.activeMode = "observe";
      this.targetMode = "observe";
      this.notify({
        status: "ready",
        activeMode: "observe",
        targetMode: "observe",
        scanProgress: this.scanProgress,
        isScanPaused: false,
      });
    });
  }

  private completeIntroInstant() {
    this.cancelCurrent();
    this.introStarted = true;
    this.introCompleted = true;
    Object.assign(this.params, this.observeFinal(false));
    const id = ++this.transitionId;
    this.status = "ready";
    this.activeMode = "observe";
    this.targetMode = "observe";
    this.scanProgress = 0;
    this.isScanPaused = false;
    this.notify({
      status: "ready",
      activeMode: "observe",
      targetMode: "observe",
      transitionId: id,
      scanProgress: 0,
      isScanPaused: false,
    });
  }

  private createModeTimeline(mode: SceneMode, isRescan: boolean): gsap.core.Timeline {
    const reducedMotion = this.settings.reducedMotion;
    switch (mode) {
      case "observe":
        return buildObserveTransition(this.params, {
          wireframe: this.settings.wireframe,
          reducedMotion,
        });
      case "particles":
        return buildParticleTransition(this.params, {
          spread: this.settings.spread,
          reducedMotion,
        });
      case "explode":
        return buildExplodeTransition(this.params, {
          explodeAmount: this.settings.explodeAmount,
          reducedMotion,
        });
      case "scan":
      default: {
        const timeline = buildScanTransition(this.params, {
          reducedMotion,
          isRescan,
          onProgress: (progress) => this.reportScanProgress(progress),
        });
        timeline.timeScale(this.settings.scanSpeed);
        return timeline;
      }
    }
  }

  private playTimeline(timeline: gsap.core.Timeline, id: number, onComplete: () => void) {
    this.animation = timeline;
    timeline.eventCallback("onComplete", () => {
      // 只有当前时间轴且 transitionId 仍然有效时才能提交稳定状态
      if (this.animation !== timeline || this.transitionId !== id) return;
      this.animation = null;
      this.scanTimeline = null;
      onComplete();
    });
    timeline.play(0);
  }

  private commitMode(mode: SceneMode, id: number) {
    if (this.transitionId !== id) return;
    this.activeMode = mode;
    this.targetMode = mode;
    this.status = "ready";
    this.isScanPaused = false;
    this.scanTimeline = null;
    this.scanProgress = mode === "scan" ? 1 : 0;

    // 对齐精确最终值，避免浮点误差或残留属性造成幽灵元素
    Object.assign(this.params, this.finalParamsFor(mode));
    this.notify({
      activeMode: mode,
      targetMode: mode,
      status: "ready",
      transitionId: id,
      scanProgress: this.scanProgress,
      isScanPaused: false,
    });
  }

  private reportScanProgress(progress: number) {
    const now = performance.now();
    const { scanProgressReportIntervalMs } = ANIMATION_CONFIG;
    if (
      now - this.lastScanReport.time < scanProgressReportIntervalMs &&
      Math.abs(progress - this.lastScanReport.value) < 0.02
    ) {
      return;
    }
    this.lastScanReport = { value: progress, time: now };
    this.scanProgress = clamp01(progress);
    if (this.status === "transitioning" && this.targetMode === "scan") {
      this.notify({ scanProgress: this.scanProgress });
    }
  }

  private cancelCurrent() {
    if (this.animation) {
      this.animation.kill();
      this.animation = null;
    }
    this.scanTimeline = null;
  }

  private notify(patch: Partial<ControllerSnapshot>) {
    this.observer.onSnapshot(patch);
  }

  private observeFinal(wireframe: boolean): SceneParams {
    return {
      introOffset: 0,
      referenceOpacity: 1,
      solidOpacity: wireframe ? 0 : 1,
      wireOpacity: wireframe ? SCENE_CONFIG.wireframe.observeOpacity : 0,
      pointOpacity: 0,
      pointSpread: 0,
      explodeAmount: 0,
      scanPlaneOpacity: 0,
      scanProgress: 0,
      scanReveal: 1,
      scanMask: 0,
      locatorOpacity: 0,
      cameraDistanceMix: 0,
    };
  }

  private finalParamsFor(mode: SceneMode): SceneParams {
    switch (mode) {
      case "particles":
        return {
          introOffset: 0,
          referenceOpacity: 1,
          solidOpacity: 0,
          wireOpacity: 0,
          pointOpacity: 1,
          pointSpread: this.settings.spread,
          explodeAmount: 0,
          scanPlaneOpacity: 0,
          scanProgress: 0,
          scanReveal: 1,
          scanMask: 0,
          locatorOpacity: 0,
          cameraDistanceMix: 0,
        };
      case "scan":
        return {
          introOffset: 0,
          referenceOpacity: 1,
          solidOpacity: 0,
          wireOpacity: SCENE_CONFIG.wireframe.scanOpacity,
          pointOpacity: 1,
          pointSpread: 0,
          explodeAmount: 0,
          scanPlaneOpacity: 0,
          scanProgress: 1,
          scanReveal: 1,
          scanMask: 1,
          locatorOpacity: 0,
          cameraDistanceMix: 0,
        };
      case "explode":
        return {
          introOffset: 0,
          referenceOpacity: 1,
          solidOpacity: 1,
          wireOpacity: SCENE_CONFIG.wireframe.explodeOpacity,
          pointOpacity: 0,
          pointSpread: 0,
          explodeAmount: this.settings.explodeAmount,
          scanPlaneOpacity: 0,
          scanProgress: 0,
          scanReveal: 1,
          scanMask: 0,
          locatorOpacity: 0.55,
          cameraDistanceMix: 1,
        };
      case "observe":
      default:
        return this.observeFinal(this.settings.wireframe);
    }
  }
}
