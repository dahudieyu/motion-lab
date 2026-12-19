/**
 * 文件作用：完全程序化绘制四面原创戏曲脸谱贴图、光晕与舞台环境贴图。
 *
 * 不加载任何外部图片或字体资源；所有纹样均用 Canvas 2D 路径、渐变与固定种子笔触绘制。
 * 贴图 UV 与 maskShape 的参数网格对应：u 横向、v 自下颌(0)到额顶(1)。
 */

import * as THREE from "three";
import { SCENE_CONFIG } from "@/config/scene";
import { MASK_META } from "@/config/masks";
import type { MaskId, MaskMeta } from "@/types/mask";
import { createSeededRandom } from "@/utils/math";

const W = SCENE_CONFIG.textures.width;
const H = SCENE_CONFIG.textures.height;

type Pt = [number, number];
const X = (du: number) => du * W;
const Y = (v: number) => (1 - v) * H;
const P = (du: number, v: number): Pt => [X(du), Y(v)];

/** 对右侧绘制函数自动做左右镜像，保证脸谱严格对称。 */
function mirrored(ctx: CanvasRenderingContext2D, draw: () => void) {
  for (const side of [1, -1] as const) {
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.scale(side, 1);
    draw();
    ctx.restore();
  }
}

function centered(ctx: CanvasRenderingContext2D, draw: () => void) {
  ctx.save();
  ctx.translate(W / 2, 0);
  draw();
  ctx.restore();
}

function cubicAt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
  ];
}

/** 用三次贝塞尔与法线拉宽绘制有粗细变化的毛笔笔触（两端收尖）。 */
function brush(
  ctx: CanvasRenderingContext2D,
  p0: Pt,
  p1: Pt,
  p2: Pt,
  p3: Pt,
  width: number,
  color: string,
  options: { start?: number; end?: number; alpha?: number } = {},
) {
  const steps = 40;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const startWidth = options.start ?? 0.16;
  const endWidth = options.end ?? 0.16;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const point = cubicAt(p0, p1, p2, p3, t);
    const before = cubicAt(p0, p1, p2, p3, Math.max(0, t - 0.012));
    const after = cubicAt(p0, p1, p2, p3, Math.min(1, t + 0.012));
    let nx = -(after[1] - before[1]);
    let ny = after[0] - before[0];
    const length = Math.hypot(nx, ny) || 1;
    nx /= length;
    ny /= length;
    const envelope = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.55);
    const w =
      width *
      (startWidth + (1 - startWidth) * envelope) *
      (t > 0.9 ? endWidth + (1 - endWidth) * ((1 - t) / 0.1) : 1);
    left.push([point[0] + nx * w, point[1] + ny * w]);
    right.push([point[0] - nx * w, point[1] - ny * w]);
  }
  ctx.save();
  ctx.globalAlpha = options.alpha ?? 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i += 1) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 以 (du, v) 控制点调用 brush，便于按脸谱坐标书写。 */
function brushV(
  ctx: CanvasRenderingContext2D,
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
  width: number,
  color: string,
  options?: { start?: number; end?: number; alpha?: number },
) {
  brush(ctx, P(a[0], a[1]), P(b[0], b[1]), P(c[0], c[1]), P(d[0], d[1]), width, color, options);
}

function line(ctx: CanvasRenderingContext2D, pts: Pt[], width: number, color: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

function fillShape(ctx: CanvasRenderingContext2D, build: () => void, fill: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  build();
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 绘制柔和圆形光斑（用于高光或金粉）。 */
function glowDot(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha = 1) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

/** 固定种子漆面冰裂细纹。 */
function paintCrackle(ctx: CanvasRenderingContext2D, seed: number, color: string, alpha: number, count: number) {
  const random = createSeededRandom(seed);
  ctx.save();
  ctx.lineCap = "round";
  for (let n = 0; n < count; n += 1) {
    let x = random() * W;
    let y = random() * H;
    const segments = 3 + Math.floor(random() * 4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < segments; s += 1) {
      x += (random() - 0.5) * 90;
      y += (random() - 0.35) * 110;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * (0.4 + random() * 0.6);
    ctx.lineWidth = 0.6 + random() * 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 眼部镂空参数（贴图坐标）：与参数曲面的平面 UV 对齐。
 * 眼睛不是画在面具上的眼珠，而是把贴图 alpha 擦除成杏仁形，露出面具暗色内腔。
 */
const EYE_HOLE = { du: 0.18, v: 0.586, rx: 0.088, ry: 0.033, tilt: -0.13 } as const;

/** 右眼杏仁形路径（调用方已平移到眼睛中心并旋转）。 */
function traceEyeAlmond(ctx: CanvasRenderingContext2D, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.bezierCurveTo(-rx * 0.55, -ry * 1.45, rx * 0.35, -ry * 1.55, rx, -ry * 0.26);
  ctx.bezierCurveTo(rx * 0.6, ry * 1.3, -rx * 0.45, ry * 1.38, -rx, 0);
  ctx.closePath();
}

/** 在所有绘制完成后擦出双眼镂空（alpha = 0）。 */
function cutEyeHoles(ctx: CanvasRenderingContext2D) {
  const rx = EYE_HOLE.rx * W;
  const ry = EYE_HOLE.ry * H;
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";
  mirrored(ctx, () => {
    ctx.save();
    ctx.translate(X(EYE_HOLE.du) + 2, Y(EYE_HOLE.v));
    ctx.rotate(EYE_HOLE.tilt);
    traceEyeAlmond(ctx, rx, ry);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

/** 眼部妆面：墨色眼尾、眼周底色与金色眼线；真正的开口由 cutEyeHoles 擦出。 */
function paintEyes(
  ctx: CanvasRenderingContext2D,
  style: { socket: string; rim?: string; line?: string },
) {
  const du = EYE_HOLE.du;
  const v = EYE_HOLE.v;
  const rx = EYE_HOLE.rx * W;
  const ry = EYE_HOLE.ry * H;
  const tilt = EYE_HOLE.tilt;

  mirrored(ctx, () => {
    // 上挑眼尾
    brushV(
      ctx,
      [du - 0.085, v + 0.012],
      [du - 0.02, v + 0.06],
      [du + 0.1, v + 0.085],
      [du + 0.215, v + 0.05],
      W * 0.075,
      style.socket,
      { start: 0.18, end: 0.1, alpha: 0.95 },
    );
    // 下眼影
    brushV(
      ctx,
      [du - 0.07, v - 0.018],
      [du - 0.01, v - 0.055],
      [du + 0.075, v - 0.06],
      [du + 0.15, v - 0.03],
      W * 0.045,
      style.socket,
      { start: 0.2, end: 0.1, alpha: 0.9 },
    );
    // 眼周底色
    ctx.save();
    ctx.translate(X(du) + 2, Y(v));
    ctx.rotate(tilt);
    ctx.fillStyle = style.socket;
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.32, ry * 1.95, 0, 0, Math.PI * 2);
    ctx.fill();
    // 眼线
    if (style.rim) {
      ctx.strokeStyle = style.rim;
      ctx.lineWidth = Math.max(3.5, W * 0.0045);
      ctx.globalAlpha = 0.88;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      traceEyeAlmond(ctx, rx * 1.16, ry * 1.42);
      ctx.stroke();
    }
    if (style.line) {
      ctx.strokeStyle = style.line;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(-rx * 1.1, -ry * 0.35);
      ctx.quadraticCurveTo(0, -ry * 1.7, rx * 1.42, -ry * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  });
}

/** 顶部盔沿 / 发际暗带与金边线。 */
function paintTopBand(ctx: CanvasRenderingContext2D, dark: string, gold: string, alpha = 0.88) {
  ctx.save();
  ctx.fillStyle = dark;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(-20, Y(0.938));
  ctx.quadraticCurveTo(W / 2, Y(0.99), W + 20, Y(0.938));
  ctx.lineTo(W + 20, -20);
  ctx.lineTo(-20, -20);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, Y(0.942));
  ctx.quadraticCurveTo(W / 2, Y(0.993), W + 12, Y(0.942));
  ctx.stroke();
  ctx.restore();
}

/** 四周压暗，让漆面更有厚度与舞台聚光感。 */
function paintVignette(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(W / 2, H * 0.47);
  ctx.scale(1, H / W);
  const radius = W * 0.68;
  const grad = ctx.createRadialGradient(0, 0, radius * 0.42, 0, 0, radius);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(0.72, "rgba(0,0,0,0.12)");
  grad.addColorStop(1, "rgba(0,0,0,0.44)");
  ctx.fillStyle = grad;
  ctx.fillRect(-W, -H, W * 2, H * 2);
  ctx.restore();
}

/** 绘制脸谱底色与下颌 / 额顶光影。 */
function paintBase(ctx: CanvasRenderingContext2D, meta: MaskMeta) {
  const { base, baseDeep } = meta.paint;
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.43, 40, W * 0.5, H * 0.5, W * 0.72);
  grad.addColorStop(0, base);
  grad.addColorStop(0.62, base);
  grad.addColorStop(1, baseDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const vertical = ctx.createLinearGradient(0, 0, 0, H);
  vertical.addColorStop(0, "rgba(255,240,214,0.1)");
  vertical.addColorStop(0.45, "rgba(0,0,0,0)");
  vertical.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, W, H);
}

/** 鼻梁、鼻翼与鼻头基础线描。 */
function paintNoseBase(
  ctx: CanvasRenderingContext2D,
  colors: { bridge: string; bridgeWidth: number; nostril: string; highlight: string },
) {
  mirrored(ctx, () => {
    brushV(ctx, [0.036, 0.665], [0.05, 0.61], [0.062, 0.5], [0.072, 0.405], colors.bridgeWidth, colors.bridge, {
      start: 0.3,
      end: 0.55,
      alpha: 0.95,
    });
    brushV(ctx, [0.082, 0.405], [0.102, 0.37], [0.09, 0.335], [0.052, 0.325], colors.bridgeWidth * 0.85, colors.nostril, {
      start: 0.4,
      end: 0.2,
    });
  });
  centered(ctx, () => {
    glowDot(ctx, 0, Y(0.345), 46, colors.highlight, 0.5);
    line(ctx, [P(-0.012, 0.33), P(0, 0.318), P(0.012, 0.33)], colors.bridgeWidth * 0.65, colors.nostril, 0.85);
  });
}

/** 嘴部：上下唇与嘴角描线。 */
function paintMouth(
  ctx: CanvasRenderingContext2D,
  colors: { lip: string; lipDark: string; line: string; accent?: string },
) {
  centered(ctx, () => {
    const left: Pt = P(-0.145, 0.274);
    const right: Pt = P(0.145, 0.274);
    const topStart: Pt = P(-0.112, 0.292);
    const topEnd: Pt = P(0.112, 0.292);
    const bottomStart: Pt = P(-0.114, 0.252);
    const bottomEnd: Pt = P(0.114, 0.252);
    fillShape(
      ctx,
      () => {
        ctx.moveTo(left[0], left[1]);
        ctx.quadraticCurveTo(topStart[0], topStart[1], 0, Y(0.285));
        ctx.quadraticCurveTo(topEnd[0], topEnd[1], right[0], right[1]);
        ctx.quadraticCurveTo(bottomEnd[0], bottomEnd[1], 0, Y(0.242));
        ctx.quadraticCurveTo(bottomStart[0], bottomStart[1], left[0], left[1]);
      },
      colors.lip,
    );
    line(ctx, [P(-0.148, 0.274), P(-0.05, 0.269), P(0, 0.265), P(0.05, 0.269), P(0.148, 0.274)], 6, colors.lipDark, 0.95);
    if (colors.accent) {
      line(ctx, [P(-0.055, 0.255), P(0, 0.249), P(0.055, 0.255)], 4, colors.accent, 0.72);
    }
    brushV(ctx, [0.14, 0.276], [0.166, 0.29], [0.184, 0.305], [0.19, 0.322], 8, colors.line, { alpha: 0.8 });
  });
}

// ---------- 赤 · 忠义：朱砂罩面、火焰额纹、丹凤吊眼 ----------
function paintHong(ctx: CanvasRenderingContext2D, meta: MaskMeta) {
  const c = meta.paint;
  paintBase(ctx, meta);

  // 鬓角与眼周墨色大色块，向颧骨与下颌扫出
  mirrored(ctx, () => {
    fillShape(
      ctx,
      () => {
        ctx.moveTo(X(0.2), Y(0.66));
        ctx.bezierCurveTo(X(0.31), Y(0.7), X(0.42), Y(0.61), X(0.46), Y(0.47));
        ctx.lineTo(X(0.48), Y(0.1));
        ctx.bezierCurveTo(X(0.35), Y(0.15), X(0.25), Y(0.27), X(0.19), Y(0.39));
        ctx.bezierCurveTo(X(0.13), Y(0.5), X(0.14), Y(0.6), X(0.2), Y(0.66));
      },
      c.secondary,
      0.94,
    );
    // 金色眉弓与黑色剑眉
    brushV(ctx, [0.05, 0.675], [0.13, 0.75], [0.3, 0.74], [0.43, 0.655], 30, c.gold, { start: 0.3, end: 0.14 });
    brushV(ctx, [0.055, 0.672], [0.135, 0.735], [0.29, 0.722], [0.41, 0.645], 21, c.secondary, { start: 0.36, end: 0.16 });
    // 金线勾颊
    brushV(ctx, [0.24, 0.5], [0.33, 0.54], [0.4, 0.47], [0.44, 0.37], 10, c.gold, { alpha: 0.92 });
    brushV(ctx, [0.27, 0.45], [0.33, 0.43], [0.36, 0.37], [0.34, 0.31], 8, c.gold, { alpha: 0.76 });
    brushV(ctx, [0.16, 0.43], [0.21, 0.46], [0.26, 0.41], [0.27, 0.35], 15, "#C9513A", { alpha: 0.72 });
    brushV(ctx, [0.39, 0.72], [0.44, 0.6], [0.46, 0.48], [0.44, 0.36], 11, c.gold, { alpha: 0.8 });
  });

  // 顶部盔沿先画，额纹再绘于其下方
  paintTopBand(ctx, c.secondary, c.gold);

  // 额头火焰宝珠纹：金色外焰 + 朱砂内焰 + 两侧火舌
  centered(ctx, () => {
    glowDot(ctx, 0, Y(0.862), 76, "#F7D58B", 0.42);
    fillShape(
      ctx,
      () => {
        ctx.moveTo(0, Y(0.928));
        ctx.bezierCurveTo(X(0.012), Y(0.9), X(0.046), Y(0.884), X(0.044), Y(0.855));
        ctx.bezierCurveTo(X(0.042), Y(0.833), X(0.022), Y(0.82), 0, Y(0.814));
        ctx.bezierCurveTo(X(-0.022), Y(0.82), X(-0.042), Y(0.833), X(-0.044), Y(0.855));
        ctx.bezierCurveTo(X(-0.046), Y(0.884), X(-0.012), Y(0.9), 0, Y(0.928));
      },
      c.gold,
    );
    fillShape(
      ctx,
      () => {
        ctx.moveTo(0, Y(0.904));
        ctx.bezierCurveTo(X(0.008), Y(0.886), X(0.026), Y(0.874), X(0.025), Y(0.855));
        ctx.bezierCurveTo(X(0.024), Y(0.84), X(0.012), Y(0.832), 0, Y(0.828));
        ctx.bezierCurveTo(X(-0.012), Y(0.832), X(-0.024), Y(0.84), X(-0.025), Y(0.855));
        ctx.bezierCurveTo(X(-0.026), Y(0.874), X(-0.008), Y(0.886), 0, Y(0.904));
      },
      c.base,
      0.92,
    );
    // 两侧火舌（当前坐标系已平移到中线，直接按 ±x 绘制）
    for (const sign of [1, -1] as const) {
      brushV(
        ctx,
        [0.04 * sign, 0.842],
        [0.036 * sign, 0.872],
        [0.06 * sign, 0.89],
        [0.086 * sign, 0.9],
        9,
        c.gold,
        { start: 0.45, end: 0.1 },
      );
      glowDot(ctx, X(0.074 * sign), Y(0.868), 9, c.gold, 0.9);
    }
    // 底部托珠弧线
    line(ctx, [P(-0.034, 0.8), P(0, 0.786), P(0.034, 0.8)], 6, c.gold, 0.9);
    glowDot(ctx, 0, Y(0.86), 14, c.line, 0.7);
  });

  paintNoseBase(ctx, { bridge: c.secondary, bridgeWidth: 16, nostril: c.secondary, highlight: c.gold });
  paintMouth(ctx, { lip: "#A63426", lipDark: "#260B08", line: c.gold, accent: c.gold });
  paintEyes(ctx, { socket: c.secondary, rim: c.gold, line: c.gold });
  paintCrackle(ctx, 11, c.gold, 0.1, 16);
  paintVignette(ctx);
}

// ---------- 墨 · 刚正：玄墨底、白眉入鬓、额月金纹 ----------
function paintMo(ctx: CanvasRenderingContext2D, meta: MaskMeta) {
  const c = meta.paint;
  paintBase(ctx, meta);

  mirrored(ctx, () => {
    // 白色大眉入鬓，外沿加金线
    brushV(ctx, [0.04, 0.69], [0.14, 0.765], [0.32, 0.765], [0.45, 0.67], 34, c.gold, { start: 0.22, end: 0.12, alpha: 0.9 });
    brushV(ctx, [0.05, 0.685], [0.14, 0.748], [0.31, 0.748], [0.43, 0.663], 27, c.secondary, { start: 0.26, end: 0.14 });
    // 眼下白色云纹
    brushV(ctx, [0.2, 0.45], [0.28, 0.49], [0.36, 0.43], [0.41, 0.34], 13, c.secondary, { alpha: 0.94 });
    brushV(ctx, [0.22, 0.38], [0.27, 0.39], [0.31, 0.34], [0.31, 0.27], 10, c.secondary, { alpha: 0.82 });
    // 金线几何勾边
    line(ctx, [P(0.33, 0.56), P(0.4, 0.54), P(0.44, 0.47)], 4, c.gold, 0.8);
    line(ctx, [P(0.36, 0.22), P(0.42, 0.26), P(0.46, 0.38)], 4, c.gold, 0.7);
    // 鬓角黛青点缀
    brushV(ctx, [0.42, 0.64], [0.46, 0.56], [0.47, 0.45], [0.45, 0.35], 12, "#3F7367", { alpha: 0.8 });
  });

  // 额月金纹
  centered(ctx, () => {
    const cy = Y(0.86);
    const r = W * 0.092;
    glowDot(ctx, 0, cy, r * 1.9, "#D9B072", 0.34);
    ctx.save();
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.arc(X(0.034), cy - H * 0.013, r * 0.86, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(0, cy, r + 5, 0.55, Math.PI * 2 - 0.35);
    ctx.stroke();
    ctx.restore();
    glowDot(ctx, X(0.075), Y(0.9), 13, c.gold, 0.9);
  });

  paintNoseBase(ctx, { bridge: c.gold, bridgeWidth: 12, nostril: c.gold, highlight: c.line });
  paintMouth(ctx, { lip: "#7A1E17", lipDark: "#090807", line: c.gold, accent: c.secondary });
  paintEyes(ctx, { socket: "#060606", rim: c.gold, line: c.secondary });
  paintTopBand(ctx, "#090909", c.gold);
  paintCrackle(ctx, 23, c.gold, 0.16, 22);
  paintVignette(ctx);
}

// ---------- 金 · 神威：泥金罩面、三目神纹、青绿云纹 ----------
function paintJin(ctx: CanvasRenderingContext2D, meta: MaskMeta) {
  const c = meta.paint;
  paintBase(ctx, meta);

  mirrored(ctx, () => {
    // 朱砂眉弓 + 金线
    brushV(ctx, [0.05, 0.68], [0.15, 0.755], [0.31, 0.75], [0.44, 0.665], 33, c.secondary, { start: 0.3, end: 0.14 });
    brushV(ctx, [0.055, 0.676], [0.145, 0.74], [0.3, 0.732], [0.42, 0.652], 22, c.gold, { start: 0.36, end: 0.16 });
    // 青绿云纹面板
    fillShape(
      ctx,
      () => {
        ctx.moveTo(X(0.21), Y(0.51));
        ctx.bezierCurveTo(X(0.22), Y(0.57), X(0.3), Y(0.58), X(0.34), Y(0.53));
        ctx.bezierCurveTo(X(0.4), Y(0.56), X(0.46), Y(0.5), X(0.43), Y(0.43));
        ctx.bezierCurveTo(X(0.48), Y(0.36), X(0.4), Y(0.3), X(0.33), Y(0.33));
        ctx.bezierCurveTo(X(0.26), Y(0.28), X(0.18), Y(0.34), X(0.21), Y(0.41));
        ctx.bezierCurveTo(X(0.17), Y(0.45), X(0.18), Y(0.48), X(0.21), Y(0.51));
      },
      c.accent,
      0.93,
    );
    ctx.save();
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(X(0.21), Y(0.41));
    ctx.bezierCurveTo(X(0.18), Y(0.34), X(0.26), Y(0.28), X(0.33), Y(0.33));
    ctx.bezierCurveTo(X(0.4), Y(0.3), X(0.48), Y(0.36), X(0.43), Y(0.43));
    ctx.stroke();
    ctx.restore();
    brushV(ctx, [0.24, 0.47], [0.31, 0.5], [0.37, 0.46], [0.39, 0.4], 8, c.gold, { alpha: 0.9 });
    brushV(ctx, [0.28, 0.42], [0.32, 0.4], [0.34, 0.36], [0.33, 0.33], 7, c.line, { alpha: 0.8 });
    line(ctx, [P(0.44, 0.66), P(0.47, 0.58), P(0.48, 0.48)], 4, c.secondary, 0.8);
    line(ctx, [P(0.3, 0.24), P(0.38, 0.28), P(0.44, 0.34)], 4, c.gold, 0.72);
  });

  // 额头第三目与神光
  centered(ctx, () => {
    const cy = Y(0.865);
    glowDot(ctx, 0, cy, 90, "#FFE2A0", 0.44);
    for (const angle of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(angle);
      line(ctx, [[0, -86], [0, -138]], 5, c.gold, 0.85);
      ctx.restore();
    }
    fillShape(
      ctx,
      () => {
        ctx.moveTo(0, cy - 72);
        ctx.quadraticCurveTo(62, cy, 0, cy + 72);
        ctx.quadraticCurveTo(-62, cy, 0, cy - 72);
      },
      c.line,
    );
    ctx.save();
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, cy - 72);
    ctx.quadraticCurveTo(62, cy, 0, cy + 72);
    ctx.quadraticCurveTo(-62, cy, 0, cy - 72);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.arc(0, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#160B07";
    ctx.beginPath();
    ctx.ellipse(0, cy, 8, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,244,214,0.85)";
    ctx.beginPath();
    ctx.arc(-8, cy - 8, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  paintNoseBase(ctx, { bridge: c.secondary, bridgeWidth: 15, nostril: c.secondary, highlight: c.gold });
  paintMouth(ctx, { lip: c.secondary, lipDark: "#3F0E0A", line: c.gold, accent: c.line });
  paintEyes(ctx, { socket: "#2A1710", rim: c.gold, line: c.gold });
  paintTopBand(ctx, "#5C3D16", c.gold);
  paintCrackle(ctx, 37, c.gold, 0.14, 18);
  paintVignette(ctx);
}

// ---------- 霜 · 机谋：霜粉底、剑眉斜飞、面裂暗纹 ----------
function paintShuang(ctx: CanvasRenderingContext2D, meta: MaskMeta) {
  const c = meta.paint;
  paintBase(ctx, meta);

  mirrored(ctx, () => {
    fillShape(
      ctx,
      () => {
        ctx.moveTo(X(0.3), Y(0.74));
        ctx.bezierCurveTo(X(0.42), Y(0.66), X(0.47), Y(0.5), X(0.48), Y(0.14));
        ctx.bezierCurveTo(X(0.38), Y(0.2), X(0.3), Y(0.33), X(0.27), Y(0.46));
        ctx.bezierCurveTo(X(0.24), Y(0.58), X(0.25), Y(0.68), X(0.3), Y(0.74));
      },
      c.baseDeep,
      0.55,
    );
    // 剑眉斜飞
    brushV(ctx, [0.045, 0.665], [0.14, 0.72], [0.3, 0.74], [0.45, 0.695], 20, c.secondary, { start: 0.42, end: 0.1 });
    brushV(ctx, [0.06, 0.652], [0.15, 0.695], [0.28, 0.708], [0.41, 0.672], 7, c.line, { start: 0.3, end: 0.1, alpha: 0.55 });
    // 胭脂眼尾
    brushV(ctx, [0.1, 0.635], [0.16, 0.667], [0.25, 0.683], [0.34, 0.665], 14, c.accent, { start: 0.35, end: 0.12, alpha: 0.9 });
    // 墨色斜颊
    brushV(ctx, [0.19, 0.49], [0.26, 0.47], [0.34, 0.4], [0.4, 0.3], 14, c.secondary, { start: 0.4, end: 0.12, alpha: 0.92 });
    brushV(ctx, [0.21, 0.4], [0.26, 0.38], [0.31, 0.32], [0.33, 0.24], 9, c.secondary, { start: 0.35, end: 0.12, alpha: 0.8 });
    brushV(ctx, [0.15, 0.36], [0.19, 0.35], [0.23, 0.3], [0.24, 0.24], 7, c.gold, { alpha: 0.65 });
    line(ctx, [P(0.38, 0.62), P(0.43, 0.52), P(0.45, 0.41)], 3, c.gold, 0.6);
  });

  // 额心胭脂菱纹
  centered(ctx, () => {
    glowDot(ctx, 0, Y(0.86), 64, "rgba(180,60,45,0.35)", 0.6);
    fillShape(
      ctx,
      () => {
        ctx.moveTo(0, Y(0.918));
        ctx.lineTo(X(0.032), Y(0.862));
        ctx.lineTo(0, Y(0.806));
        ctx.lineTo(X(-0.032), Y(0.862));
      },
      c.accent,
      0.92,
    );
    glowDot(ctx, 0, Y(0.862), 15, c.line, 0.85);
  });

  // 非对称面裂暗纹：从额角斜贯左颊
  line(
    ctx,
    [P(-0.3, 0.9), P(-0.25, 0.81), P(-0.285, 0.73), P(-0.235, 0.64), P(-0.255, 0.55), P(-0.21, 0.47), P(-0.225, 0.4)],
    3.2,
    c.secondary,
    0.62,
  );
  line(ctx, [P(-0.285, 0.73), P(-0.33, 0.7), P(-0.36, 0.66)], 2.2, c.secondary, 0.48);

  paintNoseBase(ctx, { bridge: c.secondary, bridgeWidth: 10, nostril: c.secondary, highlight: c.line });
  paintMouth(ctx, { lip: "#5C2E29", lipDark: "#14110F", line: c.secondary, accent: c.accent });
  paintEyes(ctx, { socket: c.secondary, rim: c.gold, line: c.accent });
  paintTopBand(ctx, c.secondary, c.gold);
  paintCrackle(ctx, 53, c.secondary, 0.2, 26);
  paintVignette(ctx);
}

// ---------- 贴图创建 ----------
function createPaintTexture(paint: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  paint(ctx);
  // 最后一步：擦出双眼 alpha 镂空，让真实内腔从眼窝中透出
  cutEyeHoles(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** 生成四面脸谱贴图（仅在浏览器中调用）。 */
export function createMaskTextures(): Record<MaskId, THREE.CanvasTexture> {
  const painters: Record<MaskId, (ctx: CanvasRenderingContext2D, meta: MaskMeta) => void> = {
    hong: paintHong,
    mo: paintMo,
    jin: paintJin,
    shuang: paintShuang,
  };
  const result = {} as Record<MaskId, THREE.CanvasTexture>;
  for (const id of Object.keys(painters) as MaskId[]) {
    const meta = MASK_META[id];
    result[id] = createPaintTexture((ctx) => painters[id](ctx, meta));
  }
  return result;
}

/** 生成面具背后的柔和光晕 Sprite 贴图。 */
export function createGlowTexture(): THREE.CanvasTexture {
  const size = 320;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,240,210,1)");
  grad.addColorStop(0.28, "rgba(255,220,170,0.55)");
  grad.addColorStop(0.62, "rgba(255,180,120,0.16)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** 生成暖调暗场等距柱状环境贴图，为漆面与金属提供柔和反射。 */
export function createEnvironmentTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");

  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, "#1c1510");
  base.addColorStop(0.45, "#241812");
  base.addColorStop(0.55, "#120e0b");
  base.addColorStop(1, "#070605");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const key = ctx.createRadialGradient(width * 0.32, height * 0.3, 0, width * 0.32, height * 0.3, width * 0.2);
  key.addColorStop(0, "rgba(255,232,196,0.95)");
  key.addColorStop(0.35, "rgba(255,196,130,0.35)");
  key.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, width, height * 0.6);

  const rim = ctx.createRadialGradient(width * 0.78, height * 0.36, 0, width * 0.78, height * 0.36, width * 0.24);
  rim.addColorStop(0, "rgba(186,62,42,0.7)");
  rim.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rim;
  ctx.fillRect(width * 0.4, 0, width * 0.6, height * 0.7);

  const fill = ctx.createRadialGradient(width * 0.15, height * 0.62, 0, width * 0.15, height * 0.62, width * 0.18);
  fill.addColorStop(0, "rgba(96,140,126,0.34)");
  fill.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fill;
  ctx.fillRect(0, height * 0.3, width * 0.4, height * 0.7);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}






