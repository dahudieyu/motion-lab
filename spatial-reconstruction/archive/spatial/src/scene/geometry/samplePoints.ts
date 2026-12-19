/**
 * 文件作用：固定种子的表面点云采样工具。
 *
 * 职责：
 * - 提供可复现的 Mulberry32 随机数发生器。
 * - 按三角面面积为几何表面均匀采样，并返回采样点的局部坐标与面法线。
 *
 * 不依赖 React、DOM 或页面状态。
 */

import * as THREE from "three";

/** 生成可复现的伪随机数发生器（返回 0 ~ 1）。 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SurfaceSamples = {
  /** 采样点在几何局部坐标系中的位置，长度 = count * 3。 */
  localPositions: Float32Array;
  /** 采样点所在三角面的单位法线，长度 = count * 3。 */
  localNormals: Float32Array;
};

/**
 * 在三角网格表面按面积均匀采样。
 * 相同几何与相同随机数序列会得到完全一致的结果。
 */
export function sampleSurfacePoints(
  geometry: THREE.BufferGeometry,
  count: number,
  random: () => number,
): SurfaceSamples {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const index = geometry.getIndex();
  const triangleCount = index ? index.count / 3 : position.count / 3;

  // 展开三角面顶点坐标并计算累计面积，便于按面积随机抽取
  const triangles = new Float32Array(triangleCount * 9);
  const normalsPerFace = new Float32Array(triangleCount * 3);
  const cumulative = new Float32Array(triangleCount);
  let totalArea = 0;

  for (let t = 0; t < triangleCount; t += 1) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const ax = position.getX(i0), ay = position.getY(i0), az = position.getZ(i0);
    const bx = position.getX(i1), by = position.getY(i1), bz = position.getZ(i1);
    const cx = position.getX(i2), cy = position.getY(i2), cz = position.getZ(i2);
    triangles.set([ax, ay, az, bx, by, bz, cx, cy, cz], t * 9);

    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const length = Math.hypot(nx, ny, nz);
    // Degenerate triangles must contribute zero probability.
    if (length === 0) {
      cumulative[t] = totalArea;
      continue;
    }
    normalsPerFace[t * 3] = nx / length;
    normalsPerFace[t * 3 + 1] = ny / length;
    normalsPerFace[t * 3 + 2] = nz / length;

    totalArea += 0.5 * length;
    cumulative[t] = totalArea;
  }

  const localPositions = new Float32Array(count * 3);
  const localNormals = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const targetArea = random() * totalArea;
    // 二分查找累计面积，定位命中的三角面
    let low = 0;
    let high = Math.max(0, triangleCount - 1);
    while (low < high) {
      const mid = (low + high) >> 1;
      if (cumulative[mid] <= targetArea) low = mid + 1;
      else high = mid;
    }
    const offset = low * 9;
    const r1 = random();
    const r2 = random();
    const sx = Math.sqrt(r1);
    const w0 = 1 - sx;
    const w1 = sx * (1 - r2);
    const w2 = sx * r2;

    localPositions[i * 3] = triangles[offset] * w0 + triangles[offset + 3] * w1 + triangles[offset + 6] * w2;
    localPositions[i * 3 + 1] = triangles[offset + 1] * w0 + triangles[offset + 4] * w1 + triangles[offset + 7] * w2;
    localPositions[i * 3 + 2] = triangles[offset + 2] * w0 + triangles[offset + 5] * w1 + triangles[offset + 8] * w2;

    localNormals[i * 3] = normalsPerFace[low * 3];
    localNormals[i * 3 + 1] = normalsPerFace[low * 3 + 1];
    localNormals[i * 3 + 2] = normalsPerFace[low * 3 + 2];
  }

  return { localPositions, localNormals };
}
