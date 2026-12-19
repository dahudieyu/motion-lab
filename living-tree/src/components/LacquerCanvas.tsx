"use client";

import { useEffect, useRef } from "react";
import {
  LacquerPaintingEngine,
  type LacquerLandscapeStats,
} from "@/engine/LacquerPaintingEngine";
import type { SceneMoodId } from "@/types/lacquer";
import styles from "@/styles/experience.module.css";

export interface LacquerCanvasProps {
  initialMood: SceneMoodId;
  reducedMotion: boolean;
  onEngineChange: (engine: LacquerPaintingEngine | null) => void;
  onProgressChange: (progress: number, isRevealing: boolean) => void;
  onStatsChange: (stats: LacquerLandscapeStats) => void;
  onPulse: () => void;
  onReady: () => void;
}

export function LacquerCanvas({
  initialMood,
  reducedMotion,
  onEngineChange,
  onProgressChange,
  onStatsChange,
  onPulse,
  onReady,
}: LacquerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const callbacksRef = useRef({
    onEngineChange,
    onProgressChange,
    onStatsChange,
    onPulse,
    onReady,
  });

  useEffect(() => {
    callbacksRef.current = {
      onEngineChange,
      onProgressChange,
      onStatsChange,
      onPulse,
      onReady,
    };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new LacquerPaintingEngine({
      canvas,
      initialMood,
      reducedMotion,
      onProgressChange: (p, active) => callbacksRef.current.onProgressChange(p, active),
      onStatsChange: (s) => callbacksRef.current.onStatsChange(s),
      onPulse: () => callbacksRef.current.onPulse(),
      onReady: () => callbacksRef.current.onReady(),
    });
    callbacksRef.current.onEngineChange(engine);

    return () => {
      callbacksRef.current.onEngineChange(null);
      engine.dispose();
    };
  }, [initialMood, reducedMotion]);

  return (
    <div className={styles.canvasHost}>
      <canvas
        ref={canvasRef}
        className={styles.paintCanvas}
        aria-label="金月松亭瀑泉图中国传统大漆动态画布"
        role="img"
      />
    </div>
  );
}
