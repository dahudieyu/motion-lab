"use client";

/** 文件作用：捕获三维场景初始化错误，避免戏台区域白屏。 */

import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import styles from "@/styles/experience.module.css";

type SceneBoundaryProps = { children: ReactNode; onError?: () => void };
type SceneBoundaryState = { hasError: boolean };

export class SceneBoundary extends Component<SceneBoundaryProps, SceneBoundaryState> {
  state: SceneBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("戏台三维场景渲染失败：", error, info);
    this.props.onError?.();
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className={styles.fallback} role="alert">
        <p className={styles.fallbackCode}>STAGE ERROR</p>
        <h2 className={styles.fallbackTitle}>戏台未能开启</h2>
        <p className={styles.fallbackText}>
          请按 F12 查看控制台错误，确认浏览器已开启 WebGL 与硬件加速，然后重新载入页面。
        </p>
        <button
          type="button"
          className={styles.fallbackButton}
          onClick={() => window.location.reload()}
        >
          重新载入
        </button>
      </div>
    );
  }
}
