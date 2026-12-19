"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { getNextMood, MOOD_ORDER, SCENE_MOODS } from "@/config/lacquer";
import type {
  LacquerLandscapeStats,
  LacquerPaintingEngine,
} from "@/engine/LacquerPaintingEngine";
import { LacquerSoundscape } from "@/engine/soundscape";
import type { SceneMoodId } from "@/types/lacquer";
import { SceneBoundary } from "@/components/SceneBoundary";
import { TreeHeader } from "@/components/ui/TreeHeader";
import { ControlDock } from "@/components/ui/ControlDock";
import { NotesDrawer } from "@/components/ui/NotesDrawer";
import { ZenIcon } from "@/components/ui/Icons";
import styles from "@/styles/experience.module.css";

const LacquerCanvas = dynamic(
  () => import("@/components/LacquerCanvas").then((mod) => mod.LacquerCanvas),
  { ssr: false }
);

const INITIAL_MOOD: SceneMoodId = "moonlit";

function subscribeReducedMotion(callback: () => void): () => void {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function TreeExperience() {
  const [moodId, setMoodId] = useState<SceneMoodId>(INITIAL_MOOD);
  const [progress, setProgress] = useState<number>(0);
  const [isRevealing, setIsRevealing] = useState<boolean>(true);
  const [autoCycle, setAutoCycle] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [ready, setReady] = useState<boolean>(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [stats, setStats] = useState<LacquerLandscapeStats>({
    pineFans: 0,
    waterStreams: 0,
    blossoms: 0,
  });

  const engineRef = useRef<LacquerPaintingEngine | null>(null);
  const soundRef = useRef<LacquerSoundscape | null>(null);
  const moodRef = useRef<SceneMoodId>(moodId);
  const notesButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    moodRef.current = moodId;
  }, [moodId]);

  useEffect(() => {
    return () => {
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  const ensureSound = () => {
    if (!soundRef.current) {
      soundRef.current = new LacquerSoundscape();
    }
    return soundRef.current;
  };

  const handleSelectMood = useCallback((next: SceneMoodId, fromAuto = false) => {
    setMoodId(next);
    if (!fromAuto) {
      setAutoCycle(false);
    }
    engineRef.current?.setMood(next);
    soundRef.current?.playTempleBell(next);
  }, []);

  const handleReplayReveal = useCallback(() => {
    engineRef.current?.playReveal(true);
    soundRef.current?.playTempleBell(moodRef.current);
  }, []);

  const handleScrubProgress = useCallback((value: number) => {
    engineRef.current?.setProgressImmediate(value);
  }, []);

  const handlePulse = useCallback(() => {
    engineRef.current?.triggerSacredPulse();
    soundRef.current?.playTempleBell(moodRef.current);
  }, []);

  const handleExportPNG = useCallback(() => {
    const dataUrl = engineRef.current?.exportPNG();
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.download = `lacquer-landscape-${moodRef.current}.png`;
    link.href = dataUrl;
    link.click();
  }, []);

  const handleCanvasPulse = useCallback(() => {
    soundRef.current?.playTempleBell(moodRef.current);
  }, []);

  const handleToggleAutoCycle = useCallback(() => {
    setAutoCycle((prev) => !prev);
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabled;
    const active = ensureSound().setEnabled(next, moodRef.current);
    setSoundEnabled(active);
  }, [soundEnabled]);

  const handleToggleZen = useCallback(() => {
    setZenMode((prev) => {
      if (!prev) setNotesOpen(false);
      return !prev;
    });
  }, []);

  const handleCloseNotes = useCallback(() => {
    setNotesOpen(false);
    requestAnimationFrame(() => notesButtonRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      const next = getNextMood(moodRef.current);
      handleSelectMood(next, true);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [autoCycle, handleSelectMood]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }

      if (event.key === "1" || event.key === "2" || event.key === "3") {
        const idx = Number(event.key) - 1;
        const nextMood = MOOD_ORDER[idx];
        if (nextMood) {
          event.preventDefault();
          handleSelectMood(nextMood);
        }
        return;
      }

      switch (event.key) {
        case " ":
          event.preventDefault();
          handleReplayReveal();
          break;
        case "w":
        case "W":
          event.preventDefault();
          handlePulse();
          break;
        case "a":
        case "A":
          event.preventDefault();
          handleToggleAutoCycle();
          break;
        case "s":
        case "S":
          event.preventDefault();
          handleExportPNG();
          break;
        case "h":
        case "H":
          event.preventDefault();
          handleToggleZen();
          break;
        case "m":
        case "M":
          event.preventDefault();
          handleToggleSound();
          break;
        case "?":
          event.preventDefault();
          setNotesOpen((prev) => !prev);
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleExportPNG,
    handlePulse,
    handleReplayReveal,
    handleSelectMood,
    handleToggleAutoCycle,
    handleToggleSound,
    handleToggleZen,
  ]);

  const activePalette = SCENE_MOODS[moodId];
  const stageStyle = {
    "--season-accent": activePalette.accent,
    "--season-accent-soft": activePalette.accentSoft,
  } as CSSProperties;

  return (
    <main className={styles.stage} style={stageStyle}>
      <SceneBoundary>
        <LacquerCanvas
          initialMood={INITIAL_MOOD}
          reducedMotion={reducedMotion}
          onEngineChange={(eng) => {
            engineRef.current = eng;
          }}
          onProgressChange={(p, active) => {
            setProgress(p);
            setIsRevealing(active);
          }}
          onStatsChange={setStats}
          onPulse={handleCanvasPulse}
          onReady={() => setReady(true)}
        />
      </SceneBoundary>

      <div
        className={`${styles.loadingCue} ${ready ? styles.loadingCueDone : ""}`}
        aria-hidden={ready}
      >
        <span className={styles.loadingText}>大漆山水启屏中</span>
      </div>

      {zenMode && (
        <button
          type="button"
          className={styles.zenExit}
          onClick={handleToggleZen}
          aria-label="退出观屏模式"
          title="恢复界面 (H)"
        >
          <ZenIcon />
          <span>恢复界面</span>
        </button>
      )}

      <div className={`${styles.hudLayer} ${zenMode ? styles.hudHidden : ""}`}>
        <TreeHeader
          moodId={moodId}
          soundEnabled={soundEnabled}
          notesOpen={notesOpen}
          notesButtonRef={notesButtonRef}
          onToggleSound={handleToggleSound}
          onToggleZen={handleToggleZen}
          onToggleNotes={() => setNotesOpen((prev) => !prev)}
        />

        <ControlDock
          moodId={moodId}
          progress={progress}
          isRevealing={isRevealing}
          autoCycle={autoCycle}
          onSelectMood={handleSelectMood}
          onScrubProgress={handleScrubProgress}
          onReplayReveal={handleReplayReveal}
          onPulse={handlePulse}
          onToggleAutoCycle={handleToggleAutoCycle}
          onExportPNG={handleExportPNG}
        />
      </div>

      <NotesDrawer open={notesOpen} stats={stats} onClose={handleCloseNotes} />
    </main>
  );
}
