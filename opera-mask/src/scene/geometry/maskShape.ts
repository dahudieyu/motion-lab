/**
 * 文件作用：程序化生成戏曲面具的实体壳体（正面、背壳、侧壁）、金色包边与描金线。
 *
 * 拓扑：
 * - 方参数 (s, t) ∈ [-1, 1]² 先经椭圆网格映射压入圆盘（内部雅可比恒正、无折叠），
 *   再沿每条射线按「目标脸型轮廓 / 基础映射边界」比例缩放，得到圆润的鹅蛋脸轮廓。
 * - 映射严格单调、无折痕、法线朝外，轮廓边缘不会翻出。
 * - 平面 UV：u、v 与世界坐标 x、y 线性对应，Canvas 脸谱纹样不会被边缘挤压。
 */

import * as THREE from "three";
import { SCENE_CONFIG } from "@/config/scene";
import { clamp, lerp, smoothstep } from "@/utils/math";

/** 面具最大半宽与半高（世界单位）。 */
export const MASK_HALF_WIDTH = 0.783;
export const MASK_HALF_HEIGHT = 1.16;
/** UV 横向与纵向的半范围。 */
export const MASK_UV_HALF_WIDTH = MASK_HALF_WIDTH;
export const MASK_UV_HALF_HEIGHT = MASK_HALF_HEIGHT;
/** 椭圆网格映射强度；越大方形边角越圆。 */
const SQUIRCLE_K = 0.55;
const LUT_SIZE = 1024;
const TAU = Math.PI * 2;

const gauss = (value: number, center: number, width: number) =>
  Math.exp(-(((value - center) / width) ** 2));

/** 目标脸型轮廓采样点（世界坐标，顺时针从额顶到下颌再到左侧）。 */
const OUTLINE_POINTS: Array<[number, number]> = [
  [0, 1.16],
  [0.39, 0.985],
  [0.63, 0.7],
  [0.758, 0.36],
  [0.783, 0.02],
  [0.735, -0.31],
  [0.6, -0.64],
  [0.41, -0.93],
  [0.19, -1.115],
  [0, -1.16],
  [-0.19, -1.115],
  [-0.41, -0.93],
  [-0.6, -0.64],
  [-0.735, -0.31],
  [-0.783, 0.02],
  [-0.758, 0.36],
  [-0.63, 0.7],
  [-0.39, 0.985],
];

type PolarLut = Float32Array;

/** 把一组围绕原点的闭合边界点转换为按角度均匀采样的极径查找表。 */
function buildPolarLut(points: Array<{ x: number; y: number }>): PolarLut {
  const samples = points
    .map((point) => ({
      angle: (Math.atan2(point.y, point.x) + TAU) % TAU,
      radius: Math.hypot(point.x, point.y),
    }))
    .filter((sample) => sample.radius > 1e-6)
    .sort((a, b) => a.angle - b.angle);

  const count = samples.length;
  const lut = new Float32Array(LUT_SIZE);
  for (let i = 0; i < LUT_SIZE; i += 1) {
    const angle = (i / LUT_SIZE) * TAU;
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].angle < angle) lo = mid + 1;
      else hi = mid;
    }
    const next = samples[lo % count];
    const prev = samples[(lo - 1 + count) % count];
    let prevAngle = prev.angle;
    let nextAngle = next.angle;
    if (nextAngle < prevAngle) nextAngle += TAU;
    if (angle < prevAngle) prevAngle -= TAU;
    const span = nextAngle - prevAngle || 1;
    const k = clamp((angle - prevAngle) / span, 0, 1);
    lut[i] = lerp(prev.radius, next.radius, k);
  }
  return lut;
}

function sampleLut(lut: PolarLut, theta: number): number {
  const angle = ((theta % TAU) + TAU) % TAU;
  const position = (angle / TAU) * LUT_SIZE;
  const i0 = Math.floor(position) % LUT_SIZE;
  const i1 = (i0 + 1) % LUT_SIZE;
  return lerp(lut[i0], lut[i1], position - Math.floor(position));
}

/** 方形 → 圆盘的基础映射（椭圆网格映射，内部雅可比恒正）。 */
function mapSquircle(s: number, t: number): { dx: number; dy: number } {
  return {
    dx: s * Math.sqrt(Math.max(0, 1 - SQUIRCLE_K * t * t)),
    dy: t * Math.sqrt(Math.max(0, 1 - SQUIRCLE_K * s * s)),
  };
}

function buildLuts(): { outline: PolarLut; base: PolarLut } {
  const outlineCurve = new THREE.CatmullRomCurve3(
    OUTLINE_POINTS.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    true,
    "centripetal",
    0.5,
  );
  const outline = buildPolarLut(outlineCurve.getPoints(2048));

  const basePoints: Array<{ x: number; y: number }> = [];
  const edgeSteps = 512;
  for (let i = 0; i < edgeSteps; i += 1) {
    const v = -1 + (2 * i) / edgeSteps;
    const edges: Array<[number, number]> = [
      [1, v],
      [v, 1],
      [-1, v],
      [v, -1],
    ];
    for (const [s, t] of edges) {
      const { dx, dy } = mapSquircle(s, t);
      basePoints.push({ x: dx, y: dy });
    }
  }
  return { outline, base: buildPolarLut(basePoints) };
}

const LUTS = buildLuts();

/** 参数 (s, t) → 无折叠的脸型平面坐标；xn, yn 为圆盘归一化坐标，边界处半径为 1。 */
export function maskPlanPoint(s: number, t: number): { x: number; y: number; xn: number; yn: number } {
  const { dx, dy } = mapSquircle(s, t);
  const radius = Math.hypot(dx, dy);
  if (radius < 1e-7) return { x: 0, y: 0, xn: 0, yn: 0 };
  const theta = Math.atan2(dy, dx);
  const baseRadius = sampleLut(LUTS.base, theta) || 1;
  const targetRadius = sampleLut(LUTS.outline, theta);
  const scale = targetRadius / baseRadius;
  return { x: dx * scale, y: dy * scale, xn: dx / baseRadius, yn: dy / baseRadius };
}

/** 面具正面曲面：圆润壳体 + 克制的鼻梁、鼻尖、眉弓、眼窝、颧骨、嘴唇与下巴起伏。 */
export function maskSurfacePoint(s: number, t: number): THREE.Vector3 {
  const { x, y, xn, yn } = maskPlanPoint(s, t);
  const ax = Math.abs(x);

  // 壳体弧度：中心前凸，轮廓边缘自然回到 z ≈ 0
  const r = Math.min(1, Math.hypot(xn, yn));
  let z = 0.47 * Math.pow(1 - r * r, 0.68);

  // 眉弓
  z += 0.045 * gauss(y, 0.4, 0.1) * (0.45 + 0.55 * gauss(ax, 0.34, 0.26));
  // 眼窝浅凹
  z -= 0.032 * gauss(ax, 0.29, 0.16) * gauss(y, 0.2, 0.085);

  // 鼻梁
  const bridgeWindow = smoothstep(-0.35, -0.12, y) * (1 - smoothstep(0.36, 0.52, y));
  z += 0.165 * gauss(x, 0, 0.09 + 0.02 * (1 - smoothstep(-0.2, 0.3, y))) * bridgeWindow;
  // 鼻尖与鼻翼
  z += 0.078 * gauss(x, 0, 0.12) * gauss(y, -0.27, 0.075);
  z += 0.034 * gauss(ax, 0.115, 0.055) * gauss(y, -0.3, 0.06);
  // 颧骨
  z += 0.035 * gauss(ax, 0.46, 0.2) * gauss(y, 0.03, 0.14);
  // 嘴唇与唇缝
  z += 0.045 * gauss(x, 0, 0.2) * gauss(y, -0.53, 0.05);
  z -= 0.012 * gauss(x, 0, 0.16) * gauss(y, -0.555, 0.015);
  // 下巴
  z += 0.035 * gauss(x, 0, 0.25) * gauss(y, -0.93, 0.12);
  // 额头中央轻微前凸
  z += 0.02 * gauss(x, 0, 0.4) * gauss(y, 0.8, 0.15);

  return new THREE.Vector3(x, y, z);
}

/** 世界平面坐标 → 贴图 UV（与 Canvas 画布宽高比匹配）。 */
export function maskUvForPoint(x: number, y: number): [number, number] {
  const physicalAspect = (MASK_UV_HALF_WIDTH * 2) / (MASK_UV_HALF_HEIGHT * 2);
  const canvasAspect = SCENE_CONFIG.textures.width / SCENE_CONFIG.textures.height;
  const u = 0.5 + (x / (MASK_UV_HALF_WIDTH * 2)) * (canvasAspect / physicalAspect);
  const v = 0.5 + y / (MASK_UV_HALF_HEIGHT * 2);
  return [clamp(u, 0, 1), clamp(v, 0, 1)];
}

/** 由有限差分求参数点处的朝外单位法线。 */
export function maskSurfaceNormal(s: number, t: number): THREE.Vector3 {
  const eps = 0.008;
  const p = maskSurfacePoint(s, t);
  const ds = maskSurfacePoint(clamp(s + eps, -1, 1), t).sub(p);
  const dt = maskSurfacePoint(s, clamp(t + eps, -1, 1)).sub(p);
  return new THREE.Vector3().crossVectors(ds, dt).normalize();
}

export type MaskGeometries = {
  surface: THREE.BufferGeometry;
  back: THREE.BufferGeometry;
  side: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  gild: THREE.BufferGeometry;
};

/** 按顺序返回参数网格的边界顶点索引 [i, j]，首尾相接。 */
function buildBoundaryLoop(segU: number, segV: number): Array<[number, number]> {
  const loop: Array<[number, number]> = [];
  for (let i = 0; i <= segU; i += 1) loop.push([i, segV]);
  for (let j = segV - 1; j >= 0; j -= 1) loop.push([segU, j]);
  for (let i = segU - 1; i >= 0; i -= 1) loop.push([i, 0]);
  for (let j = 1; j < segV; j += 1) loop.push([0, j]);
  return loop;
}

/** 创建面具全部共享几何（正面、背壳、侧壁、金边、描金线）。 */
export function createMaskGeometries(): MaskGeometries {
  const { segmentsU, segmentsV, thickness } = SCENE_CONFIG.geometry;
  const cols = segmentsU + 1;
  const rows = segmentsV + 1;
  const vertexCount = cols * rows;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let j = 0; j < rows; j += 1) {
    const t = -1 + (2 * j) / segmentsV;
    for (let i = 0; i < cols; i += 1) {
      const s = -1 + (2 * i) / segmentsU;
      const point = maskSurfacePoint(s, t);
      const vertex = j * cols + i;
      positions.set([point.x, point.y, point.z], vertex * 3);
      const [u, v] = maskUvForPoint(point.x, point.y);
      uvs.set([u, v], vertex * 2);
    }
  }

  for (let j = 0; j < segmentsV; j += 1) {
    for (let i = 0; i < segmentsU; i += 1) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  surface.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  const normals = surface.getAttribute("normal") as THREE.BufferAttribute;

  // 背壳：沿正面法线向内偏移 thickness
  const backPositions = new Float32Array(vertexCount * 3);
  for (let k = 0; k < vertexCount; k += 1) {
    backPositions[k * 3] = positions[k * 3] - normals.getX(k) * thickness;
    backPositions[k * 3 + 1] = positions[k * 3 + 1] - normals.getY(k) * thickness;
    backPositions[k * 3 + 2] = positions[k * 3 + 2] - normals.getZ(k) * thickness;
  }
  const back = new THREE.BufferGeometry();
  back.setAttribute("position", new THREE.BufferAttribute(backPositions, 3));
  back.setIndex(indices);
  back.computeVertexNormals();

  // 边界环：前缘点、法线与后缘点
  const loop = buildBoundaryLoop(segmentsU, segmentsV);
  const loopCount = loop.length;
  const boundaryFront: THREE.Vector3[] = [];
  const boundaryNormals: THREE.Vector3[] = [];
  const sidePositions = new Float32Array(loopCount * 2 * 3);
  for (let k = 0; k < loopCount; k += 1) {
    const [i, j] = loop[k];
    const vertex = j * cols + i;
    const front = new THREE.Vector3(positions[vertex * 3], positions[vertex * 3 + 1], positions[vertex * 3 + 2]);
    const normal = new THREE.Vector3(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex));
    const rear = front.clone().addScaledVector(normal, -thickness);
    boundaryFront.push(front);
    boundaryNormals.push(normal);
    sidePositions.set([front.x, front.y, front.z], k * 6);
    sidePositions.set([rear.x, rear.y, rear.z], k * 6 + 3);
  }

  // 侧壁
  const sideIndices: number[] = [];
  for (let k = 0; k < loopCount; k += 1) {
    const next = (k + 1) % loopCount;
    const f0 = k * 2;
    const b0 = f0 + 1;
    const f1 = next * 2;
    const b1 = f1 + 1;
    sideIndices.push(f0, f1, b1, f0, b1, b0);
  }
  const side = new THREE.BufferGeometry();
  side.setAttribute("position", new THREE.BufferAttribute(sidePositions, 3));
  side.setIndex(sideIndices);
  side.computeVertexNormals();

  // 金色包边
  const rimPoints = boundaryFront.map((point, index) =>
    point.clone().addScaledVector(boundaryNormals[index], 0.005),
  );
  const borderCurve = new THREE.CatmullRomCurve3(rimPoints, true, "centripetal", 0.5);
  const rim = new THREE.TubeGeometry(borderCurve, 320, 0.012, 6, true);
  rim.computeVertexNormals();

  // 描金线
  const gildPositions: number[] = [];
  const addPolyline = (points: THREE.Vector3[]) => {
    for (let i = 0; i < points.length - 1; i += 1) {
      gildPositions.push(
        points[i].x, points[i].y, points[i].z,
        points[i + 1].x, points[i + 1].y, points[i + 1].z,
      );
    }
  };
  const sample = 36;
  const surfaceOffset = (s: number, t: number) =>
    maskSurfacePoint(s, t).addScaledVector(maskSurfaceNormal(s, t), 0.007);

  const horizontalLevels = [-0.82, -0.66, -0.5, -0.34, -0.18, -0.02, 0.14, 0.3, 0.46, 0.62, 0.78];
  for (const t of horizontalLevels) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= sample; i += 1) points.push(surfaceOffset(-0.97 + (1.94 * i) / sample, t));
    addPolyline(points);
  }
  const verticalLevels = [-0.86, -0.64, -0.42, -0.21, 0.21, 0.42, 0.64, 0.86];
  for (const s of verticalLevels) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= sample; i += 1) points.push(surfaceOffset(s, -0.93 + (1.86 * i) / sample));
    addPolyline(points);
  }

  const gild = new THREE.BufferGeometry();
  gild.setAttribute("position", new THREE.Float32BufferAttribute(gildPositions, 3));

  return { surface, back, side, rim, gild };
}


