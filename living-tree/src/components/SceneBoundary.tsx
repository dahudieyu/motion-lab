"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import styles from "@/styles/experience.module.css";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class SceneBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "三维渲染初始化时发生异常。",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Tree scene error:", error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className={styles.fallbackOverlay} role="alert">
          <h2 className={styles.fallbackTitle}>画布暂未能唤醒</h2>
          <p className={styles.fallbackCopy}>
            {this.state.message} 请确认浏览器已启用 WebGL 硬件加速，或刷新页面重试。
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
