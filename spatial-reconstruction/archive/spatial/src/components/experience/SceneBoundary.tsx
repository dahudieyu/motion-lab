"use client";

/**
 * 文件作用：捕获三维场景在渲染或动态加载时抛出的错误，避免页面长期停在加载占位。
 *
 * 职责：
 * - 使用 React ErrorBoundary 捕获 SpatialScene 子树错误。
 * - 显示可理解的错误信息与“重新加载页面”按钮，并提示查看浏览器控制台。
 */

import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import styles from "@/styles/experience.module.css";

type SceneBoundaryProps = {
  children: ReactNode;
  /** 通知父组件加载已失败，避免超时提示覆盖真正的错误说明。 */
  onError?: () => void;
};
type SceneBoundaryState = { hasError: boolean };

export class SceneBoundary extends Component<SceneBoundaryProps, SceneBoundaryState> {
  state: SceneBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("三维场景渲染失败：", error, info);
    this.props.onError?.();
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className={styles.webglFallback} role="alert">
        <p className={styles.fallbackCode}>SCENE ERROR</p>
        <h2 className={styles.fallbackTitle}>三维场景初始化失败</h2>
        <p className={styles.fallbackText}>
          页面二维界面仍然可用。请按 F12 查看浏览器控制台中的具体错误，确认浏览器已开启 WebGL
          与硬件加速，然后重新加载页面。
        </p>
        <button
          type="button"
          className={styles.fallbackButton}
          onClick={() => window.location.reload()}
        >
          重新加载页面
        </button>
      </div>
    );
  }
}
