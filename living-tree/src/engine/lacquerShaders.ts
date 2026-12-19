/**
 * WebGL 2.5D Living Lacquer Masterwork Shaders (calibrated to expanded outpainted canvas):
 * - Real-time Sobel normal-map relief extraction from the high-res lacquer painting
 * - Metallic 24k gold-leaf & glossy black urushi Blinn-Phong interactive gallery spotlight
 * - Dual-phase UV flow-map animated golden waterfall cascades (main + twin stepped falls)
 * - Rippling mirror-black lacquer lake & shimmering golden water ribbons
 * - Organic wind sway on upper-left overhanging pine & bottom-left foreground blossoms
 * - 2.5D mouse depth parallax across foreground blossoms, cliff/pavilion, and distant moon
 * - Flickering warm golden lantern glow inside the cliffside pavilion
 * - Organic gold-frontier reveal (启屏), sweeping metallic gold pulse (金光), and 3 lacquer glazes
 */

export const LACQUER_PLANE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LACQUER_PLANE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uArtwork;
  uniform vec2 uTexelSize;
  uniform float uTime;
  uniform float uProgress;
  uniform float uPulseWave;
  uniform float uBreeze;
  uniform vec2 uPointer; // normalized 0..1 (x left->right, y bottom->top)
  uniform vec3 uMoodWeights; // x: moonlit, y: jade-silver, z: nijin

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2D(p);
      p = p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  float softEllipse(vec2 uv, vec2 center, vec2 radii, float feather) {
    vec2 d = (uv - center) / radii;
    float dist = length(d);
    return smoothstep(1.0 + feather, 1.0 - feather, dist);
  }

  float detectGold(vec3 c) {
    float warmth = clamp((c.r - c.b) * 1.85, 0.0, 1.0);
    float goldenG = clamp((c.g - c.b) * 1.4, 0.0, 1.0);
    float lum = luma(c);
    return smoothstep(0.22, 0.72, warmth * 0.55 + goldenG * 0.45) * smoothstep(0.16, 0.52, lum);
  }

  void main() {
    vec2 uv = vUv;

    // -------------------------------------------------------------------------
    // 1. Subtle 2.5D Depth Parallax across foreground blossoms, midground & sky
    // -------------------------------------------------------------------------
    float fgBlossomMask = softEllipse(uv, vec2(0.21, 0.19), vec2(0.23, 0.20), 0.35);
    float pineMask = softEllipse(uv, vec2(0.31, 0.755), vec2(0.20, 0.135), 0.35);
    float cliffMask = smoothstep(0.62, 0.38, uv.x) * smoothstep(0.60, 0.45, uv.y) * smoothstep(0.22, 0.34, uv.y);

    float depthLayer = fgBlossomMask * 1.0 + max(pineMask, cliffMask) * 0.4;
    vec2 parallaxOffset = (uPointer - 0.5) * vec2(-0.0075, -0.005) * depthLayer;
    uv = clamp(uv + parallaxOffset, vec2(0.002), vec2(0.998));

    // -------------------------------------------------------------------------
    // 2. Organic Night Breeze Sway on Overarching Pine & Foreground Blossoms
    // -------------------------------------------------------------------------
    float windAmp = 1.0 + uBreeze * 1.8;
    float pineTipFlex = pineMask * smoothstep(0.14, 0.48, uv.x);
    vec2 pineSway = vec2(
      sin(uTime * 1.15 + uv.x * 11.0 + uv.y * 6.0) * 0.0022,
      cos(uTime * 0.92 + uv.x * 9.0) * 0.0016
    ) * pineTipFlex * windAmp;

    float blossomFlex = fgBlossomMask * smoothstep(0.06, 0.36, length(uv - vec2(0.10, 0.0)));
    vec2 blossomSway = vec2(
      sin(uTime * 1.35 + uv.y * 14.0 + uv.x * 8.0) * 0.0024,
      cos(uTime * 1.05 + uv.x * 12.0) * 0.0014
    ) * blossomFlex * windAmp;

    // Subtle horizontal drifting shimmer on the 3 gilded cloud ribbons
    float cloudTopMask = softEllipse(uv, vec2(0.535, 0.775), vec2(0.155, 0.048), 0.35);
    float cloudMidMask = softEllipse(uv, vec2(0.775, 0.605), vec2(0.225, 0.068), 0.35);
    float cloudLowMask = softEllipse(uv, vec2(0.84, 0.415), vec2(0.175, 0.048), 0.35);
    float cloudMask = clamp(cloudTopMask + cloudMidMask + cloudLowMask, 0.0, 1.0);
    vec2 cloudDrift = vec2(sin(uTime * 0.38 + uv.y * 12.0) * 0.0022, 0.0) * cloudMask;

    // -------------------------------------------------------------------------
    // 3. Mirror-Black Lacquer Lake Ripples (bottom shoreline y < 0.29)
    // -------------------------------------------------------------------------
    float lakeMask = smoothstep(0.30, 0.25, uv.y) * smoothstep(0.28, 0.42, uv.x);
    float lakeRipple =
      sin(uv.y * 145.0 - uTime * 2.4 + uv.x * 18.0) * 0.0019 +
      sin(uv.y * 230.0 + uTime * 1.9 - uv.x * 26.0) * 0.0009;
    float lakeDepthScale = smoothstep(0.29, 0.02, uv.y);
    vec2 lakeDisplace = vec2(lakeRipple * (0.65 + lakeDepthScale * 1.35) * (1.0 + uBreeze * 0.9), 0.0) * lakeMask;

    vec2 sampleUv = clamp(uv + pineSway + blossomSway + cloudDrift + lakeDisplace, vec2(0.002), vec2(0.998));
    vec3 baseColor = texture2D(uArtwork, sampleUv).rgb;

    // -------------------------------------------------------------------------
    // 4. Dual-Phase UV Flow-Map Animated Golden Waterfall Cascades!
    // -------------------------------------------------------------------------
    float fallMain = softEllipse(uv, vec2(0.458, 0.375), vec2(0.045, 0.105), 0.30);
    float fallMid = softEllipse(uv, vec2(0.548, 0.365), vec2(0.032, 0.042), 0.32);
    float fallRight = softEllipse(uv, vec2(0.580, 0.310), vec2(0.038, 0.042), 0.32);
    float rawFallMask = clamp(fallMain + fallMid + fallRight, 0.0, 1.0);

    float waterBrightMask = smoothstep(0.26, 0.58, luma(baseColor)) * detectGold(baseColor);
    float fallMask = rawFallMask * smoothstep(0.10, 0.50, waterBrightMask + 0.16);

    if (fallMask > 0.01) {
      float flowSpeed = 0.26 + uBreeze * 0.10;
      float phase0 = fract(uTime * flowSpeed);
      float phase1 = fract(uTime * flowSpeed + 0.5);
      float blend = abs(2.0 * phase0 - 1.0);

      vec2 flowDir = vec2(-0.007, 0.040);
      float turb = (noise2D(vec2(uv.x * 52.0, uv.y * 24.0 + uTime * 4.0)) - 0.5) * 0.0045;

      vec2 uvFlow0 = clamp(sampleUv + flowDir * phase0 + vec2(turb, 0.0), vec2(0.002), vec2(0.998));
      vec2 uvFlow1 = clamp(sampleUv + flowDir * phase1 + vec2(-turb, 0.0), vec2(0.002), vec2(0.998));

      vec3 flowed = mix(
        texture2D(uArtwork, uvFlow0).rgb,
        texture2D(uArtwork, uvFlow1).rgb,
        blend
      );

      float streakA = smoothstep(0.60, 0.94, fbm(vec2(uv.x * 78.0, uv.y * 18.0 + uTime * 4.8)));
      float streakB = smoothstep(0.66, 0.96, fbm(vec2(uv.x * 116.0 + 7.2, uv.y * 26.0 + uTime * 6.5)));
      float foam = (streakA * 0.55 + streakB * 0.45) * fallMask;

      float plungeMist =
        (softEllipse(uv, vec2(0.482, 0.275), vec2(0.058, 0.022), 0.5) +
         softEllipse(uv, vec2(0.585, 0.280), vec2(0.048, 0.020), 0.5)) *
        (0.55 + 0.45 * sin(uTime * 2.8 + uv.x * 24.0));

      vec3 fallColor = mix(baseColor, flowed, 0.78);
      fallColor += vec3(1.08, 0.89, 0.52) * (foam * 0.44 + plungeMist * 0.24);
      baseColor = mix(baseColor, fallColor, fallMask);
    }

    // -------------------------------------------------------------------------
    // 5. Real-Time Sobel Relief Normal Map + Interactive Urushi/Gold Specular
    // -------------------------------------------------------------------------
    vec2 ts = uTexelSize * 1.45;
    float tl = luma(texture2D(uArtwork, clamp(sampleUv + vec2(-ts.x,  ts.y), 0.001, 0.999)).rgb);
    float t0 = luma(texture2D(uArtwork, clamp(sampleUv + vec2( 0.0,   ts.y), 0.001, 0.999)).rgb);
    float tr = luma(texture2D(uArtwork, clamp(sampleUv + vec2( ts.x,  ts.y), 0.001, 0.999)).rgb);
    float ml = luma(texture2D(uArtwork, clamp(sampleUv + vec2(-ts.x,  0.0 ), 0.001, 0.999)).rgb);
    float mr = luma(texture2D(uArtwork, clamp(sampleUv + vec2( ts.x,  0.0 ), 0.001, 0.999)).rgb);
    float bl = luma(texture2D(uArtwork, clamp(sampleUv + vec2(-ts.x, -ts.y), 0.001, 0.999)).rgb);
    float b0 = luma(texture2D(uArtwork, clamp(sampleUv + vec2( 0.0,  -ts.y), 0.001, 0.999)).rgb);
    float br = luma(texture2D(uArtwork, clamp(sampleUv + vec2( ts.x, -ts.y), 0.001, 0.999)).rgb);

    float dX = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
    float dY = (tl + 2.0 * t0 + tr) - (bl + 2.0 * b0 + br);
    vec3 N = normalize(vec3(-dX * 2.4, -dY * 2.4, 1.0));

    float goldMask = detectGold(baseColor);
    float darkLacquerMask = smoothstep(0.24, 0.04, luma(baseColor));

    vec3 lightPos = vec3(uPointer.x, uPointer.y, 0.55);
    vec3 fragPos = vec3(uv.x, uv.y, 0.0);
    vec3 L = normalize(lightPos - fragPos);
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);

    float spotDist = length(uv - uPointer);
    float spotFalloff = exp(-spotDist * spotDist * 4.6);
    float ndl = max(dot(N, L), 0.0);
    float specGold = pow(max(dot(N, H), 0.0), 28.0) * goldMask;
    float specLacquer = pow(max(dot(N, H), 0.0), 56.0) * darkLacquerMask;

    // -------------------------------------------------------------------------
    // 6. Living Sanctuary Details: Pavilion Candlelight, Moon Breathing, Lake Glints
    // -------------------------------------------------------------------------
    float pavMask = softEllipse(uv, vec2(0.348, 0.590), vec2(0.062, 0.048), 0.45);
    float flicker = 0.72 + 0.18 * sin(uTime * 3.1) + 0.10 * sin(uTime * 7.4);
    vec3 pavWarmth = vec3(1.15, 0.74, 0.26) * pavMask * flicker * 0.26;

    float moonMask = softEllipse(uv, vec2(0.700, 0.785), vec2(0.052, 0.088), 0.35);
    float moonBreath = 0.07 + 0.05 * sin(uTime * 1.1);

    float lakeGlintNoise = smoothstep(0.68, 0.96, sin(uv.x * 48.0 + uTime * 1.7 + sin(uv.y * 95.0) * 2.5) * 0.5 + 0.5);
    float lakeShimmer = lakeMask * goldMask * lakeGlintNoise * 0.36;

    float cloudSheen = cloudMask * goldMask * (0.5 + 0.5 * sin(uv.x * 10.0 - uTime * 0.85)) * 0.15;

    float diagCoord = uv.x * 0.72 + (1.0 - uv.y) * 0.28;
    float pulseBand = uPulseWave >= -0.05
      ? exp(-pow((diagCoord - uPulseWave) * 7.5, 2.0))
      : 0.0;
    float pulseGoldSpark = pulseBand * (0.14 + goldMask * 0.95 + specGold * 1.4);

    vec3 litColor = baseColor;
    litColor *= (0.94 + 0.12 * ndl * spotFalloff);
    litColor += vec3(1.15, 0.88, 0.44) * (specGold * spotFalloff * 0.70 + pulseGoldSpark * 0.74);
    litColor += vec3(0.95, 0.82, 0.62) * (specLacquer * spotFalloff * 0.22);
    litColor += pavWarmth;
    litColor += vec3(1.05, 0.84, 0.42) * (moonMask * moonBreath + lakeShimmer + cloudSheen);

    // -------------------------------------------------------------------------
    // 7. Three Museum Lacquer Glaze Modes (月夜金瀑 / 螺钿玄青 / 黑漆泥金)
    // -------------------------------------------------------------------------
    vec3 colMoonlit = litColor;

    float lumLit = luma(litColor);
    vec3 silverGold = vec3(lumLit * 0.94, lumLit * 1.02, lumLit * 1.12);
    vec3 colJade = mix(
      litColor * vec3(0.76, 1.06, 1.22),
      silverGold,
      goldMask * 0.88
    );

    vec3 colNijin = mix(
      litColor * vec3(0.22, 0.19, 0.16),
      litColor * vec3(1.18, 1.02, 0.76),
      smoothstep(0.18, 0.72, goldMask)
    );

    vec3 finalColor =
      colMoonlit * uMoodWeights.x +
      colJade * uMoodWeights.y +
      colNijin * uMoodWeights.z;

    // -------------------------------------------------------------------------
    // 8. Organic Urushi & Molten-Gold Reveal Animation (启屏 uProgress 0 -> 1)
    // -------------------------------------------------------------------------
    if (uProgress < 0.999) {
      float revealNoise = fbm(uv * 5.2 + vec2(1.4, 2.7)) * 0.28;
      float radialFromHeart = length((uv - vec2(0.52, 0.54)) * vec2(0.85, 1.0));
      float threshold = clamp(radialFromHeart * 0.92 + revealNoise - 0.08, 0.0, 1.0);
      float revealMask = smoothstep(threshold - 0.06, threshold + 0.04, uProgress * 1.12);
      float goldEdge = exp(-pow((uProgress * 1.12 - threshold) * 18.0, 2.0)) * smoothstep(0.0, 0.08, uProgress) * smoothstep(1.0, 0.92, uProgress);

      vec3 darkUrushi = vec3(0.035, 0.022, 0.014);
      finalColor = mix(darkUrushi, finalColor, revealMask);
      finalColor += vec3(1.35, 0.96, 0.38) * goldEdge * (0.45 + goldMask * 0.95);
    }

    float vig = smoothstep(0.90, 0.38, length(uv - 0.5));
    finalColor *= (0.88 + 0.12 * vig);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export const MOTE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aMeta; // x: speed, y: phase, z: size, w: kind (0=waterfall mist, 1=gold dust)
  uniform float uTime;
  uniform float uProgress;
  uniform float uBreeze;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vKind;
  varying float vPhase;

  void main() {
    vKind = aMeta.w;
    vPhase = aMeta.y;

    vec3 pos = position;
    float speed = aMeta.x;
    float phase = aMeta.y;

    if (vKind < 0.5) {
      float cycle = fract(uTime * (0.14 + speed * 0.14) + phase);
      pos.y += cycle * 0.20;
      pos.x += sin(uTime * 1.4 + phase * 6.2831) * 0.015 + cycle * (0.022 + uBreeze * 0.036);
      vAlpha = sin(cycle * 3.14159) * 0.62;
    } else {
      float travelX = fract(pos.x * 0.5 + 0.5 + uTime * (0.008 + speed * 0.012) * (1.0 + uBreeze * 1.5) + phase);
      pos.x = (travelX * 2.0 - 1.0) * 1.02;
      pos.y += sin(uTime * (0.65 + speed * 0.45) + phase * 6.2831) * 0.04;
      vAlpha = (0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 2.4 + phase * 18.0))) * 0.74;
    }

    vAlpha *= smoothstep(0.35, 0.92, uProgress);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aMeta.z * uPixelRatio * (vKind < 0.5 ? 10.0 : 6.0);
  }
`;

export const MOTE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uGoldTint;
  varying float vAlpha;
  varying float vKind;
  varying float vPhase;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float soft = vKind < 0.5
      ? exp(-r * r * 3.2) * 0.60
      : exp(-r * r * 5.2);

    vec3 col = uGoldTint * (vKind < 0.5 ? 1.12 : 1.50);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;
