/**
 * 文件作用：统一管理「千面」三维面具的 GSAP 过渡时间轴与实时场景参数。
 *
 * 职责：
 * - params 是唯一由 GSAP 写入的场景参数对象。
 * - 入戏开场、变脸（旋转 + 背面换相 + 金光 + 粒子爆发）、描金与减少运动偏好。
 * - 所有可取消的过渡在重建前 kill 旧时间轴，并从当前参数值继续。
 */

import gsap from "gsap";
import { ANIMATION_CONFIG } from "@/config/animation";
import type { MaskId, MaskObserver, MaskPhase, MaskSceneParams } from "@/types/mask";

/** 开场初始状态：面具未显形，略微侧转并缩在远处。 */
export function createInitialMaskParams(): MaskSceneParams {
  return {
    intro: 0,
    introSpin: ANIMATION_CONFIG.introSpin,
    flip: 0,
    scale: 0.84,
    maskOpacity: 0,
    halo: 0,
    flash: 0,
    burst: 0,
    gild: 0,
  };
}

export class MaskTransitionController {
  readonly params: MaskSceneParams = createInitialMaskParams();

  private readonly observer: MaskObserver;
  private timeline: gsap.core.Timeline | null = null;
  private gildTween: gsap.core.Tween | null = null;
  private currentId: MaskId = "hong";
  private phase: MaskPhase = "loading";
  private introStarted = false;
  private introDone = false;
  private reducedMotion = false;

  constructor(observer: MaskObserver) {
    this.observer = observer;
  }

  /** 场景挂载后启动入戏开场；重复调用安全。 */
  startIntro() {
    if (this.introStarted) return;
    this.introStarted = true;
    if (this.reducedMotion) {
      this.finishIntroInstant();
      return;
    }

    this.killTimeline();
    Object.assign(this.params, createInitialMaskParams());
    this.setPhase("intro");

    const duration = ANIMATION_CONFIG.introDuration;
    const tl = gsap.timeline({
      onComplete: () => {
        if (this.timeline !== tl) return;
        this.timeline = null;
        this.introDone = true;
        this.setPhase("idle");
      },
    });
    tl.to(this.params, { intro: 1, duration, ease: "power2.inOut" }, 0);
    tl.to(this.params, { introSpin: 0, duration: duration * 0.92, ease: "power3.out" }, 0);
    tl.to(this.params, { maskOpacity: 1, duration: duration * 0.4, ease: "power2.out" }, 0.05);
    tl.to(this.params, { halo: 1, duration: duration * 0.65, ease: "power2.out" }, 0.15);
    tl.to(this.params, { scale: 1, duration: duration * 0.85, ease: "power3.out" }, 0.1);
    tl.set(
      this.params,
      { intro: 1, introSpin: 0, maskOpacity: 1, halo: 1, scale: 1, flash: 0, burst: 0 },
      duration,
    );
    this.timeline = tl;
    tl.play(0);
  }

  /** 跳过开场：立即进入稳定的正面观相状态。 */
  skipIntro() {
    if (this.introDone || this.phase !== "intro") return;
    this.finishIntroInstant();
  }

  /** 请求切换到指定脸谱；连续点击同一目标不会重复启动动画。 */
  selectMask(id: MaskId) {
    if (this.introDone && !this.timeline && this.phase === "idle" && id === this.currentId) return;
    if (this.timeline && this.phase === "changing" && id === this.currentId) return;

    if (!this.introDone) {
      // 开场尚未完成时直接回到稳定状态，再开始变脸
      this.finishIntroInstant(false);
    }
    this.killTimeline();
    this.currentId = id;
    this.setPhase("changing");

    const startFlip = this.params.flip;
    const reduced = this.reducedMotion;
    const duration = reduced ? 0.22 : ANIMATION_CONFIG.faceChangeDuration;
    const spinDelta = reduced ? 0 : 1;

    const tl = gsap.timeline({
      onComplete: () => {
        if (this.timeline !== tl) return;
        this.timeline = null;
        Object.assign(this.params, { flash: 0, burst: 0, scale: 1 });
        this.setPhase("idle");
      },
    });

    // 在旋转接近半圈（背面）时切换贴图与配色；只触发一次
    let applied = false;
    const applyMask = () => {
      if (applied) return;
      applied = true;
      this.observer.onApplyMask(id);
    };

    // 完整旋转一圈，在背面瞬间换相；中途被打断时从当前 flip 继续
    tl.to(
      this.params,
      {
        flip: startFlip + spinDelta,
        duration,
        ease: reduced ? "power1.inOut" : "power3.inOut",
        onUpdate: () => {
          if (!reduced && this.params.flip >= startFlip + 0.5) applyMask();
        },
      },
      0,
    );
    // 轻微缩放脉冲
    tl.to(this.params, { scale: 1.045, duration: duration * 0.45, ease: "power2.out" }, 0);
    tl.to(this.params, { scale: 1, duration: duration * 0.55, ease: "power2.inOut" }, duration * 0.45);
    // 金光爆发
    tl.to(this.params, { flash: reduced ? 0.28 : 0.86, duration: duration * 0.3, ease: "power2.out" }, duration * 0.2);
    tl.to(this.params, { flash: 0, duration: duration * 0.45, ease: "power2.in" }, duration * 0.5);
    // 墨金粒子向外扩散并淡出
    tl.to(this.params, { burst: 1, duration: duration * 0.95, ease: "power2.out" }, 0);
    // 减少运动偏好时不做旋转，在过渡中点直接换相
    if (reduced) tl.call(applyMask, [], duration * 0.4);
    tl.set(this.params, { flash: 0, burst: 0, scale: 1 }, duration);
    // 极端情况下兜底，保证贴图一定切换
    tl.call(applyMask, [], duration);
    this.timeline = tl;
    tl.play(0);
  }

  /** 描金开关：独立补间，不影响变脸时间轴。 */
  setGilded(enabled: boolean) {
    this.gildTween?.kill();
    const duration = this.reducedMotion ? 0.08 : ANIMATION_CONFIG.gildDuration;
    this.gildTween = gsap.to(this.params, {
      gild: enabled ? 1 : 0,
      duration,
      ease: "power2.out",
      onComplete: () => {
        this.gildTween = null;
      },
    });
  }

  /** 系统减少动态偏好：跳过开场；之后变脸改为极短交叉过渡，不做整圈旋转。 */
  setReducedMotion(value: boolean) {
    this.reducedMotion = value;
    if (value && !this.introDone) {
      this.introStarted = true;
      this.finishIntroInstant();
    }
  }

  dispose() {
    this.killTimeline();
    this.gildTween?.kill();
    this.gildTween = null;
  }

  private finishIntroInstant(notify = true) {
    this.killTimeline();
    this.introStarted = true;
    this.introDone = true;
    Object.assign(this.params, {
      intro: 1,
      introSpin: 0,
      maskOpacity: 1,
      halo: 1,
      scale: 1,
      flash: 0,
      burst: 0,
    });
    if (notify) this.setPhase("idle");
  }

  private killTimeline() {
    if (this.timeline) {
      this.timeline.kill();
      this.timeline = null;
    }
  }

  private setPhase(phase: MaskPhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.observer.onPhase(phase);
  }
}
