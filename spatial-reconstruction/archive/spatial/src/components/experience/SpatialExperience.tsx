"use client";

/**
 * 文件作用：V2 空间重构交互页面的客户端主体验。
 *
 * 职责：
 * - 检测 WebGL、移动端视口与 prefers-reduced-motion。
 * - 调用 useExperience 获得统一交互状态与操作入口。
 * - 通过 next/dynamic（ssr:false）在客户端加载三维场景，处理加载占位、超时与错误边界。
 * - 组合顶部状态、左侧模式指令、中央视口、右侧参数面板、底部控制栏与操作说明浮层。
 * - 注册键盘快捷键：1–4 切换模式、R 复位、Esc 关闭说明（输入控件编辑时不触发）。
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { palettes, transitions } from "@/scene/treeMorph";
import { useGallery } from "./useGallery";
import { SCENE_CONFIG } from "@/config/scene";
import { useExperience } from "@/hooks/useExperience";
import { ExperienceHeader } from "@/components/ui/ExperienceHeader";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { MetricsPanel } from "@/components/ui/MetricsPanel";
import { ModeNavigation } from "@/components/ui/ModeNavigation";
import { SceneControls } from "@/components/ui/SceneControls";
import { SceneBoundary } from "./SceneBoundary";
import styles from "@/styles/experience.module.css";

type Capability = "checking" | "ready" | "unavailable";

// ---------- 浏览器外部数据源：移动端 / 减少运动 / WebGL ----------
const MOBILE_MEDIA_QUERY = "(max-width: 900px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMobile(callback: () => void) {
  const query = window.matchMedia(MOBILE_MEDIA_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getMobileSnapshot() {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

let webglSupportCache: boolean | null = null;
function getWebglSnapshot(): boolean {
  if (webglSupportCache === null) {
    try {
      const canvas = document.createElement("canvas");
      webglSupportCache = Boolean(
        canvas.getContext("webgl2") ||
          canvas.getContext("webgl") ||
          canvas.getContext("experimental-webgl"),
      );
    } catch {
      webglSupportCache = false;
    }
  }
  return webglSupportCache;
}
function subscribeWebgl() {
  return () => {};
}

// 三维场景只在浏览器侧初始化；loading 占位保持与最终 Canvas 相同尺寸，避免布局跳动
const SpatialScene = dynamic(() => import("@/scene/SpatialScene").then((mod) => mod.SpatialScene), {
  ssr: false,
  loading: () => <ScenePlaceholder label="INITIALIZING / 正在构建三维几何" />,
});

function ScenePlaceholder({ label }: { label: string }) {
  return (
    <div className={styles.scenePlaceholder}>
      <span className={styles.placeholderText}>{label}</span>
      <span className={styles.placeholderBar} aria-hidden="true" />
    </div>
  );
}

function WebglFallback() {
  return (
    <div className={styles.webglFallback} role="alert">
      <p className={styles.fallbackCode}>WEBGL UNAVAILABLE</p>
      <h2 className={styles.fallbackTitle}>当前浏览器无法初始化 WebGL</h2>
      <p className={styles.fallbackText}>
        请在浏览器设置中开启硬件加速，或改用支持 WebGL 的现代浏览器后重新打开本页面。
        左侧模式指令与说明仍然可用。
      </p>
    </div>
  );
}

export function SpatialExperience() {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const experience = useExperience(reducedMotion);
  const {
    state,
    controller,
    requestMode,
    skipIntro,
    setSpread,
    setExplodeAmount,
    setWireframe,
    setScanSpeed,
    toggleScanPause,
    rescanScan,
    toggleAutoRotate,
    resetView,
    resetAll,
    toggleMetrics,
    toggleHelp,
    closeHelp,
    viewResetToken,
  } = experience;

  const showTree = useCallback(() => {
    if (state.wireframe) setWireframe(false);
    requestMode("observe");
  }, [requestMode, setWireframe, state.wireframe]);
  const gallery = useGallery(toggleAutoRotate,showTree,state.helpOpen);
  const { style, setTour, zen, tools } = gallery;
  const webglSupported = useSyncExternalStore<boolean | null>(
    subscribeWebgl,
    getWebglSnapshot,
    () => null,
  );
  const capability: Capability =
    webglSupported === null ? "checking" : webglSupported ? "ready" : "unavailable";
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, () => false);

  const [sceneStatus, setSceneStatus] = useState<"waiting" | "ready" | "timeout" | "failed">(
    "waiting",
  );
  const markSceneReady = useCallback(() => setSceneStatus("ready"), []);
  const markSceneFailed = useCallback(() => setSceneStatus("failed"), []);

  // 若 Canvas 在 12 秒内仍未就绪，给出可操作的排查提示，避免无限停留加载占位
  useEffect(() => {
    if (capability !== "ready" || sceneStatus !== "waiting") return;
    const timer = window.setTimeout(() => setSceneStatus("timeout"), 12000);
    return () => window.clearTimeout(timer);
  }, [capability, sceneStatus]);

  useEffect(() => {
    if(!state.helpOpen) return;
    function escape(event: KeyboardEvent) { if(event.key==="Escape") closeHelp(); }
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  }, [state.helpOpen,closeHelp]);

  const pointCount = isMobile
    ? SCENE_CONFIG.pointCloud.mobileCount
    : SCENE_CONFIG.pointCloud.desktopCount;
  const isScanRunning =
    state.targetMode === "scan" &&
    state.status === "transitioning" &&
    state.scanProgress > 0 &&
    state.scanProgress < 0.999 &&
    !state.isScanPaused;

  return (
    <main className={styles.experience} data-zen={zen} data-tools={tools} onPointerDown={gallery.activity} onWheel={gallery.activity} onPointerMove={e=>{if(e.buttons)gallery.activity();}} data-status={state.status} data-mode={state.targetMode}>
      <ExperienceHeader
        activeMode={state.activeMode}
        targetMode={state.targetMode}
        status={state.status}
        isScanRunning={isScanRunning}
        helpOpen={state.helpOpen}
        onOpenHelp={toggleHelp}
        onSkipIntro={skipIntro}
      />

      {zen && <button className={styles.restore} onClick={()=>gallery.setZen(false)}>退出沉浸</button>}
      {!zen && !tools && <nav className={styles.materials} aria-label="树的材质">
        {palettes.map(([label, title],i)=><button key={title} aria-pressed={style.palette===i}
          onClick={()=>gallery.select(i)}><i />{label}</button>)}
      </nav>}
      {!zen && <button className={styles.more} onClick={()=>{gallery.setTools(!tools);setTour(false);if(tools)showTree();}}>
        {tools ? "返回作品" : "更多玩法"}
      </button>}
      {!zen && !tools && <div className={styles.galleryBar}>
        <label>舒展 <input type="range" min="0" max="100" value={Math.round(style.bloom*100)}
          onChange={e=>gallery.setStyle({...style,bloom:Number(e.target.value)/100})}/></label>
        <button onClick={()=>gallery.select(5)}>重组</button>
        <label>过场<select aria-label="过场" value={gallery.effect} onChange={e=>gallery.setEffect(Number(e.target.value))}>
          {transitions.map((label,i)=><option key={label} value={i}>{label}</option>)}
        </select></label>
        <button aria-pressed={gallery.tour} onClick={()=>setTour(!gallery.tour)}>{gallery.tour?"暂停巡展":"巡展"}</button>
        <button aria-pressed={state.autoRotate} onClick={toggleAutoRotate}>自转</button>
        <button aria-pressed={gallery.sound} onClick={gallery.toggleSound}>声景</button>
        {gallery.sound && <input type="range" aria-label="音量" min="0" max="1" step=".01" value={gallery.volume} onChange={e=>gallery.setVolume(Number(e.target.value))}/>}
        <button onClick={gallery.snap}>截图</button>
        <button onClick={()=>gallery.setZen(true)}>沉浸</button>
      </div>}
      <div className={styles.stage}>
        {tools && !zen && <ModeNavigation
          activeMode={state.activeMode}
          targetMode={state.targetMode}
          status={state.status}
          onSelect={(mode) => { setTour(false); requestMode(mode); }}
        />}

        <section
          className={styles.viewport}
          aria-label="三维几何核心视口"
          aria-busy={
            capability === "checking" || (capability === "ready" && sceneStatus === "waiting")
          }
        >
          {capability === "unavailable" && <WebglFallback />}
          {capability === "checking" && (
            <ScenePlaceholder label="CHECKING WEBGL / 正在检测三维支持" />
          )}
          {capability === "ready" && (
            <SceneBoundary onError={markSceneFailed}>
              <SpatialScene
                style={style}
                controller={controller}
                isMobile={isMobile}
                autoRotate={state.autoRotate}
                reducedMotion={state.reducedMotion}
                viewResetToken={viewResetToken}
                onSceneReady={markSceneReady}
              />
            </SceneBoundary>
          )}
          {capability === "ready" && sceneStatus === "timeout" && (
            <div className={styles.loadingHint} role="alert">
              <p className={styles.loadingHintTitle}>三维场景加载时间较长</p>
              <p className={styles.loadingHintText}>
                请按 F12 查看浏览器控制台中的错误，确认已开启 WebGL 与硬件加速，然后重新加载页面。
              </p>
              <button
                type="button"
                className={styles.fallbackButton}
                onClick={() => window.location.reload()}
              >
                重新加载页面
              </button>
            </div>
          )}

          {!zen && !tools && <div key={style.revision} className={styles.viewportLabels}>
            <span>0{style.palette+1}　/　06</span>
            <strong>{palettes[style.palette][0]}</strong>
            <span>{palettes[style.palette][1]}</span>
            {style.revision>0 && <small>{transitions[style.effect]}</small>}
          </div>}
        </section>

        {tools && !zen && <MetricsPanel state={state} pointCount={pointCount} onToggle={toggleMetrics} />}
      </div>

      {tools && !zen && <footer className={styles.controlBar} onPointerDownCapture={() => setTour(false)} onClickCapture={() => setTour(false)}>
        <SceneControls
          state={state}
          onSpread={setSpread}
          onExplodeAmount={setExplodeAmount}
          onWireframe={setWireframe}
          onScanSpeed={setScanSpeed}
          onToggleScanPause={toggleScanPause}
          onRescan={rescanScan}
          onToggleAutoRotate={toggleAutoRotate}
          onResetView={resetView}
          onResetAll={resetAll}
        />
      </footer>}

      <HelpPanel open={state.helpOpen} onClose={closeHelp} />
    </main>
  );
}

