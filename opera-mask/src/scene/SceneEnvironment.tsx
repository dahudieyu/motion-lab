"use client";

/**
 * 文件作用：为场景挂载程序化生成的暖调暗场环境贴图，给漆面与金属提供柔和反射。
 *
 * 使用 <primitive attach="environment"> 把贴图挂到 Canvas 的 Scene 上，
 * 不在 React 组件里直接改写 hook 返回的 Scene 对象。
 */

import { useEffect, useMemo } from "react";
import { createEnvironmentTexture } from "./maskTextures";

export function SceneEnvironment() {
  const texture = useMemo(() => createEnvironmentTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive object={texture} attach="environment" />;
}
