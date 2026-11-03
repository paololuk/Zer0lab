// ---------------------------------------------------------------------------
// Zer0lab Vol.1 — Ponte shader: definizioni GPU degli effetti
// ---------------------------------------------------------------------------
// Ogni effetto è una CATENA di passate (`passes`). Ogni passata è solo il corpo
// del `main()` GLSL (come il formato Zer0Shader di Vol.2: niente boilerplate).
// Uniform convenute dal motore, disponibili in ogni passata:
//   sampler2D u_img   → l'uscita della passata PRECEDENTE (o il layer in ingresso)
//   sampler2D u_src   → il layer in ingresso (sempre, per confronti/fusioni)
//   vec2      resolution → dimensioni in pixel della render corrente
//   <tipo>    u_<id>  → una per parametro dichiarato nell'EffectDefinition
// L'output si assegna a `fragColor`.
// ---------------------------------------------------------------------------

import { FILM_PROFILES } from '../effects/film_stock';

/** Vertex shader condiviso: un triangolo che copre tutto lo schermo (il "quad"). */
export const QUAD_VERT = /* glsl */ `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}
`;

/** Programma di copia/presentazione: porta una texture sul canvas. */
export const BLIT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D u_tex;
out vec4 fragColor;
void main() { fragColor = vec4(texture(u_tex, vUv).rgb, 1.0); }
`;

/**
 * Programma di FUSIONE (blending) dello stack.
 * `u_mode` è l'indice del blend mode (vedi BLEND_INDEX). Riproduce le formule
 * dei blend mode separabili (le stesse del Canvas2D), applicate con l'opacità
 * del layer: out = mix(base, B(base, layer), opacity).
 */
export const BLEND_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D u_base;
uniform sampler2D u_layer;
uniform int   u_mode;
uniform float u_opacity;
out vec4 fragColor;

vec3 blend(int m, vec3 b, vec3 s) {
  if (m == 1) return b * s;                                          // multiply
  if (m == 2) return b + s - b * s;                                  // screen
  if (m == 3) return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5, b)); // overlay
  if (m == 4) return min(b, s);                                      // darken
  if (m == 5) return max(b, s);                                      // lighten
  if (m == 6) return min(vec3(1.0), b / max(1.0 - s, 1e-4));         // color-dodge
  if (m == 7) return 1.0 - min(vec3(1.0), (1.0 - b) / max(s, 1e-4)); // color-burn
  if (m == 8) return abs(b - s);                                     // difference
  if (m == 9) return b + s - 2.0*b*s;                                // exclusion
  return s;                                                          // normal
}

void main() {
  vec3 base  = texture(u_base,  vUv).rgb;
  vec3 layer = texture(u_layer, vUv).rgb;
  vec3 outc  = mix(base, blend(u_mode, base, layer), clamp(u_opacity, 0.0, 1.0));
  fragColor = vec4(outc, 1.0);
}
`;

/** Indice di blend per il programma di fusione. `invert` NON è supportato. */
export const BLEND_INDEX: Record<string, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  overlay: 3,
  darken: 4,
  lighten: 5,
  'color-dodge': 6,
  'color-burn': 7,
  difference: 8,
  exclusion: 9,
};

export interface GpuEffect {
  id: string;
  /** Catena di passate (corpo del main GLSL). Con `u_img` = uscita precedente. */
  passes: string[];
  /** Salva l'ingresso di questa passata in `u_aux` per le passate successive. */
  auxFromPass?: number;
  /** Con questi parametri l'effetto va su Canvas2D (es. passaggi sequenziali). */
  cpuOnly?: (params: Record<string, any>) => boolean;
}

/**
 * Helper GLSL riusabile: campiona il colore di un pixel in coordinate
 * "dall'alto" (px, py) con arrotondamento ai texel esatti (come il Canvas2D).
 */
const SAMPLE_TOP = /* glsl */ `
vec3 texTop(sampler2D t, vec2 p) {
  vec2 r = clamp(floor(p + 0.5), vec2(0.0), resolution - 1.0);
  return texture(t, vec2((r.x + 0.5) / resolution.x, 1.0 - (r.y + 0.5) / resolution.y)).rgb;
}
`;

export const GPU_EFFECTS: Record<string, GpuEffect> = {
  // Port fedele di effects/bleach_bypass.ts.
  bleach_bypass: {
    id: 'bleach_bypass',
    passes: [/* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb * 255.0;

  float amount   = u_amount   / 100.0;
  float contrast = u_contrast;
  float vignette = u_vignette / 100.0;

  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float bw = clamp((luma - 128.0) * contrast + 128.0, 0.0, 255.0);

  vec3 br;
  br.r = bw < 128.0 ? (2.0*bw*c.r)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.r))/255.0;
  br.g = bw < 128.0 ? (2.0*bw*c.g)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.g))/255.0;
  br.b = bw < 128.0 ? (2.0*bw*c.b)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.b))/255.0;

  float gray = dot(br, vec3(0.299, 0.587, 0.114));
  br = vec3(gray) + (br - vec3(gray)) * 0.6;

  if (vignette > 0.0) {
    vec2 d = vUv * resolution - resolution * 0.5;
    float maxDist = length(resolution * 0.5);
    br *= 1.0 - (length(d) / maxDist) * vignette * 0.7;
  }

  fragColor = vec4(clamp(mix(c, br, amount) / 255.0, 0.0, 1.0), 1.0);
}`],
  },

  // Port fedele di effects/scanline.ts.
  scanline: {
    id: 'scanline',
    passes: [/* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb;
  float row = (1.0 - vUv.y) * resolution.y;   // vUv.y parte dal basso
  float a = (u_intensity / 100.0) * 0.5;
  float on = mod(floor(row), max(u_spacing, 1.0)) < 1.0 ? 1.0 : 0.0;
  c *= (1.0 - a * on);

  float vig = u_vignette / 100.0;
  if (vig > 0.0) {
    vec2 px = vUv * resolution;
    float r0 = min(resolution.x, resolution.y) * 0.3;
    float r1 = max(resolution.x, resolution.y) * 0.75;
    float t = clamp((length(px - resolution * 0.5) - r0) / (r1 - r0), 0.0, 1.0);
    c *= (1.0 - t * vig);
  }
  fragColor = vec4(c, 1.0);
}`],
  },

  // Port fedele di effects/spatial.ts (pinch / dichotomic / wave).
  spatial: {
    id: 'spatial',
    passes: [/* glsl */ `
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec2 src = vec2(x, y);
  float cx = resolution.x * 0.5;
  float cy = resolution.y * 0.5;
  float maxDist = length(resolution * 0.5);

  if (u_warpType == 0) {           // pinch
    vec2 d = vec2(x - cx, y - cy);
    float dist = length(d);
    if (dist < maxDist && dist > 0.0) {
      float factor = pow(dist / maxDist, 2.0) * (u_amount / 20.0);
      src = vec2(cx + d.x * (1.0 + factor), cy + d.y * (1.0 + factor));
    }
  } else if (u_warpType == 1) {    // dichotomic split
    float sliceSize = max(5.0, floor(resolution.y / u_frequency));
    float sliceIndex = floor(y / sliceSize);
    float shift = (mod(sliceIndex, 2.0) < 1.0 ? 1.0 : -1.0) * (u_amount * 1.5);
    src = vec2(x + shift, y);
  } else {                         // spatial wave
    float wave = sin((y / (u_frequency * 2.0)) * 3.14159265) * (u_amount / 2.0);
    src = vec2(x + wave, y);
  }

  vec2 r = clamp(floor(src + 0.5), vec2(0.0), resolution - 1.0);
  vec2 uv = vec2((r.x + 0.5) / resolution.x, 1.0 - (r.y + 0.5) / resolution.y);
  fragColor = vec4(texture(u_img, uv).rgb, 1.0);
}`],
  },

  // Port fedele di effects/edge.ts: passata 1 = Sobel; passata 2 = glow (screen).
  edge: {
    id: 'edge',
    passes: [
      SAMPLE_TOP + /* glsl */ `
float grayTop(vec2 p) {
  return dot(texTop(u_img, p), vec3(0.299, 0.587, 0.114));
}
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float gx = -1.0*grayTop(vec2(x-1.0,y-1.0)) + 1.0*grayTop(vec2(x+1.0,y-1.0))
           - 2.0*grayTop(vec2(x-1.0,y  )) + 2.0*grayTop(vec2(x+1.0,y  ))
           - 1.0*grayTop(vec2(x-1.0,y+1.0)) + 1.0*grayTop(vec2(x+1.0,y+1.0));
  float gy = -1.0*grayTop(vec2(x-1.0,y-1.0)) - 2.0*grayTop(vec2(x,y-1.0)) - 1.0*grayTop(vec2(x+1.0,y-1.0))
           + 1.0*grayTop(vec2(x-1.0,y+1.0)) + 2.0*grayTop(vec2(x,y+1.0)) + 1.0*grayTop(vec2(x+1.0,y+1.0));
  float mag = sqrt(gx*gx + gy*gy);
  float th = u_threshold;
  bool inv = u_invert > 0.5;
  float v = (mag < th) ? (inv ? 255.0 : 0.0) : (inv ? 0.0 : min(255.0, mag));
  vec3 col = inv ? vec3(v) : vec3(255.0, floor(v * 0.85), 40.0);
  fragColor = vec4(col / 255.0, 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 e = texture(u_img, vUv).rgb;
  if (u_glow <= 0.0) { fragColor = vec4(e, 1.0); return; }
  float R = min(u_glow, 12.0);
  float s2 = max(R, 0.5) * max(R, 0.5);
  vec3 b = vec3(0.0); float wsum = 0.0;
  for (int dy = -12; dy <= 12; dy++) {
    if (abs(float(dy)) > R) continue;
    for (int dx = -12; dx <= 12; dx++) {
      if (abs(float(dx)) > R) continue;
      float w = exp(-float(dx*dx + dy*dy) / (2.0 * s2));
      b += texture(u_img, clamp(vUv + vec2(float(dx), float(dy)) / resolution, 0.0, 1.0)).rgb * w;
      wsum += w;
    }
  }
  b /= max(wsum, 1e-4);
  fragColor = vec4(1.0 - (1.0 - e) * (1.0 - b), 1.0); // screen
}`,
    ],
  },

  // Port fedele di effects/halation.ts: soglia → blur H → blur V → fusione.
  halation: {
    id: 'halation',
    passes: [
      /* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb * 255.0;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  if (lum > u_threshold) {
    float factor = (lum - u_threshold) / (255.0 - u_threshold);
    fragColor = vec4(c * factor / 255.0, 1.0);
  } else {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
  }
}`,
      /* glsl */ `
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float r = max(1.0, floor(u_radius + 0.5));
  vec3 sum = vec3(0.0); float count = 0.0;
  for (int d = -20; d <= 20; d++) {
    float nx = x + float(d);
    if (abs(float(d)) > r || nx < 0.0 || nx > resolution.x - 1.0) continue;
    sum += texture(u_img, vec2((nx + 0.5) / resolution.x, 1.0 - (y + 0.5) / resolution.y)).rgb;
    count += 1.0;
  }
  fragColor = vec4(sum / max(count, 1.0), 1.0);
}`,
      /* glsl */ `
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float r = max(1.0, floor(u_radius + 0.5));
  vec3 sum = vec3(0.0); float count = 0.0;
  for (int d = -20; d <= 20; d++) {
    float ny = y + float(d);
    if (abs(float(d)) > r || ny < 0.0 || ny > resolution.y - 1.0) continue;
    sum += texture(u_img, vec2((x + 0.5) / resolution.x, 1.0 - (ny + 0.5) / resolution.y)).rgb;
    count += 1.0;
  }
  fragColor = vec4(sum / max(count, 1.0), 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 orig = texture(u_src, vUv).rgb * 255.0;
  vec3 g = texture(u_img, vUv).rgb * 255.0;
  vec3 tint = u_tint == 0 ? vec3(1.4, 0.6, 0.3)
            : u_tint == 1 ? vec3(1.4, 0.9, 0.1)
            :               vec3(1.5, 0.4, 1.2);
  vec3 glow = g * tint * u_intensity;
  vec3 outc = (glow.r > 1.0 || glow.g > 1.0 || glow.b > 1.0)
    ? min(vec3(255.0), orig + glow)
    : orig;
  fragColor = vec4(outc / 255.0, 1.0);
}`,
    ],
  },

  // Port fedele di effects/halftone.ts (media della cella → punto nero).
  halftone: {
    id: 'halftone',
    passes: [SAMPLE_TOP + /* glsl */ `
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float freq = u_frequency;
  float cellX = floor(x / freq) * freq;
  float cellY = floor(y / freq) * freq;

  vec3 sum = vec3(0.0); float count = 0.0;
  for (int cy = 0; cy < 40; cy++) {
    if (float(cy) >= freq) break;
    float yy = cellY + float(cy);
    if (yy > resolution.y - 1.0) break;
    for (int cx = 0; cx < 40; cx++) {
      if (float(cx) >= freq) break;
      float xx = cellX + float(cx);
      if (xx > resolution.x - 1.0) break;
      sum += texTop(u_src, vec2(xx, yy));
      count += 1.0;
    }
  }
  float avg = (sum.r + sum.g + sum.b) / (3.0 * max(count, 1.0));
  float radius = (1.0 - avg) * u_dotSize;
  vec2 center = vec2(cellX + freq * 0.5, cellY + freq * 0.5);
  vec3 col = vec3(244.0, 240.0, 235.0) / 255.0;   // #f4f0eb
  // Copertura con ~1px di antialiasing (come l'arc del Canvas2D).
  float d = distance(vec2(x, y), center);
  float cov = radius > 0.5 ? clamp(0.5 + (radius - d), 0.0, 1.0) : 0.0;
  col = mix(col, vec3(17.0 / 255.0), cov);        // #111111
  fragColor = vec4(col, 1.0);
}`],
  },

  // Port fedele di effects/blocks.ts (mosaico mattoncini con studs).
  // Chiave = 'mosaic' (è la chiave nel registry). Il modo "error" è
  // sequenziale: quel layer viene renderizzato su Canvas2D (vedi cpuOnly).
  mosaic: {
    id: 'mosaic',
    cpuOnly: (p) => p.mode === 'error',
    passes: [SAMPLE_TOP + /* glsl */ `
const vec3 LEGO[32] = vec3[32](
  vec3(244.0, 244.0, 244.0), vec3(5.0, 19.0, 29.0), vec3(160.0, 165.0, 169.0), vec3(108.0, 110.0, 104.0),
  vec3(201.0, 26.0, 9.0), vec3(114.0, 14.0, 15.0), vec3(254.0, 138.0, 24.0), vec3(242.0, 205.0, 55.0),
  vec3(187.0, 233.0, 11.0), vec3(35.0, 120.0, 65.0), vec3(24.0, 70.0, 50.0), vec3(75.0, 159.0, 74.0),
  vec3(160.0, 188.0, 172.0), vec3(0.0, 85.0, 191.0), vec3(10.0, 52.0, 99.0), vec3(90.0, 147.0, 219.0),
  vec3(159.0, 195.0, 233.0), vec3(54.0, 174.0, 191.0), vec3(129.0, 0.0, 123.0), vec3(146.0, 57.0, 120.0),
  vec3(200.0, 112.0, 160.0), vec3(228.0, 173.0, 200.0), vec3(88.0, 42.0, 18.0), vec3(53.0, 33.0, 0.0),
  vec3(228.0, 205.0, 158.0), vec3(149.0, 138.0, 115.0), vec3(208.0, 145.0, 104.0), vec3(137.0, 135.0, 136.0),
  vec3(155.0, 154.0, 95.0), vec3(169.0, 85.0, 0.0), vec3(170.0, 125.0, 85.0), vec3(7.0, 139.0, 201.0)
);
vec3 nearestLego(vec3 c) {
  float best = 1e9; vec3 outC = c;
  for (int i = 0; i < 32; i++) {
    vec3 d = (c - LEGO[i] / 255.0) * vec3(0.547, 0.766, 0.338);
    float dd = dot(d, d);
    if (dd < best) { best = dd; outC = LEGO[i] / 255.0; }
  }
  return outC;
}
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float size = max(4.0, floor(min(resolution.x, resolution.y) * u_blockPct * 0.01 + 0.5));
  float bx = floor(x / size) * size;
  float by = floor(y / size) * size;

  vec3 body;
  if (u_mode == 1) {
    body = texTop(u_src, vec2(floor(bx + size * 0.5), floor(by + size * 0.5)));
  } else {
    // Media del mattoncino su una griglia 8x8 (costo costante).
    float stepB = max(1.0, size / 8.0);
    vec3 sum = vec3(0.0); float count = 0.0;
    for (int cy = 0; cy < 8; cy++) {
      float yy = by + (float(cy) + 0.5) * stepB;
      if (yy > resolution.y - 1.0) break;
      for (int cx = 0; cx < 8; cx++) {
        float xx = bx + (float(cx) + 0.5) * stepB;
        if (xx > resolution.x - 1.0) break;
        sum += texTop(u_src, vec2(floor(xx), floor(yy)));
        count += 1.0;
      }
    }
    body = count > 0.5 ? sum / count : vec3(30.0 / 255.0);
    if (u_mode == 2) body = nearestLego(body);
  }

  float lx = x - bx, ly = y - by;
  float bevelK = clamp(u_bevel, 0.0, 100.0) * 0.01;
  float inset = bevelK > 0.0 ? 1.0 : 0.0;
  float bodyW = size - inset * 2.0;
  vec3 col = vec3(30.0 / 255.0);                 // sfondo #1e1e1e

  if (lx >= inset && lx < size - inset && ly >= inset && ly < size - inset) col = body;

  if (bevelK > 0.0 && bodyW > 2.0) {
    float bv = min(floor(bodyW * 0.5), max(1.0, floor(size * bevelK * 0.12 + 0.5)));
    float a = 0.45 * bevelK;
    if (lx >= inset && lx < inset + bodyW && ly >= inset && ly < inset + bv) col = mix(col, vec3(1.0), a);
    if (ly >= inset && ly < inset + bodyW && lx >= inset && lx < inset + bv) col = mix(col, vec3(1.0), a);
    if (lx >= inset && lx < inset + bodyW && ly >= inset + bodyW - bv && ly < inset + bodyW) col = mix(col, vec3(0.0), a);
    if (ly >= inset && ly < inset + bodyW && lx >= inset + bodyW - bv && lx < inset + bodyW) col = mix(col, vec3(0.0), a);
  }

  if (u_studs > 0.5 && size >= 10.0) {
    float studRadius = (size * 0.3) * clamp(u_depth, 0.5, 1.5);
    vec2 c = vec2(bx + size * 0.5, by + size * 0.5);
    if (distance(vec2(x, y), c) <= studRadius) col = min(vec3(1.0), body + 25.0 / 255.0);
    if (distance(vec2(x, y), c - vec2(1.0, 1.0)) <= studRadius * 0.5) col = mix(col, vec3(1.0), 0.35);
  }
  fragColor = vec4(col, 1.0);
}`],
  },

  // Port fedele di effects/glassify.ts (rifrazione per cella + frost).
  // Chiave = 'glass' (è la chiave nel registry).
  glass: {
    id: 'glass',
    passes: [SAMPLE_TOP + /* glsl */ `
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float tile = u_tileSize;
  float cellX = floor(x / tile);
  float cellY = floor(y / tile);
  float seedX = sin(cellX * 12.9898 + cellY * 78.233) * 43758.5453;
  float seedY = cos(cellX * 63.7264 + cellY * 10.173) * 23421.6312;
  float ox = (fract(seedX) - 0.5) * u_refraction * 2.0;
  float oy = (fract(seedY) - 0.5) * u_refraction * 2.0;
  vec2 src = clamp(vec2(floor(x + ox), floor(y + oy)), vec2(0.0), resolution - 1.0);
  vec3 c = texTop(u_src, src);
  c = mix(c, vec3(1.0), u_frost / 100.0);
  fragColor = vec4(c, 1.0);
}`],
  },

  // Port di effects/zone_grain.ts (grano per zone). Il rumore casuale del
  // Canvas2D è reso con un hash: visivamente equivalente, non bit-identico.
  zone_grain: {
    id: 'zone_grain',
    passes: [/* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float rough = max(1.0, u_roughness);
  float noise = (hash(floor(vec2(x, y) / rough)) - 0.5) * 255.0;
  vec3 c = texture(u_img, vUv).rgb * 255.0;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float s = u_shadowsGrain / 100.0, m = u_midtonesGrain / 100.0, h = u_highlightsGrain / 100.0;
  float w;
  if (luma < 100.0) w = s * (1.0 - (luma / 100.0) * 0.5);
  else if (luma < 180.0) w = m * (1.0 - abs((luma - 100.0) / 80.0 - 0.5) * 0.5);
  else w = h * (0.5 + ((luma - 180.0) / 75.0) * 0.5);
  fragColor = vec4(clamp(c + noise * w, 0.0, 255.0) / 255.0, 1.0);
}`],
  },

  // Port di effects/paper_receipt.ts (3 stili). Rumore reso con un hash.
  paper_receipt: {
    id: 'paper_receipt',
    passes: [/* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(u_img, vUv).rgb * 255.0;
  float gray = dot(c, vec3(0.299, 0.587, 0.114));
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  gray += (hash(vec2(x, y)) - 0.5) * u_grain * 2.0;
  vec3 res;
  if (u_paperStyle == 0) {            // receipt
    gray += (mod(floor(y), 2.0) < 1.0) ? 5.0 : -5.0;
    gray = gray < u_threshold ? 0.0 : 255.0;
    res = vec3(min(255.0, gray + 15.0), min(255.0, gray + 10.0), max(0.0, gray - 10.0));
  } else if (u_paperStyle == 1) {     // thin_paper
    gray = gray * 0.8 + 50.0;
    res = vec3(min(255.0, gray + 20.0), min(255.0, gray + 15.0), min(255.0, gray + 5.0));
  } else {                            // scan
    gray = gray < u_threshold ? max(0.0, gray - 30.0) : min(255.0, gray + 30.0);
    res = vec3(gray);
  }
  fragColor = vec4(res / 255.0, 1.0);
}`],
  },

  // Port fedele di effects/recolor.ts (preset / duotone / gradient map).
  recolor: {
    id: 'recolor',
    passes: [/* glsl */ `
vec3 ramp(vec3 a, vec3 b, float t0, float t1, float t) {
  float f = clamp((t - t0) / max(t1 - t0, 1e-4), 0.0, 1.0);
  return mix(a, b, f);
}
vec3 mappedColor(int mode, int preset, int grad, vec3 c1, vec3 c2, float t) {
  if (mode == 0) {
    vec3 shadow = vec3(18.0, 10.0, 0.0);
    vec3 high = vec3(255.0, 165.0, 0.0);
    if (preset == 1) { shadow = vec3(0.0, 20.0, 0.0); high = vec3(0.0, 255.0, 65.0); }
    else if (preset == 2) { shadow = vec3(15.0, 5.0, 30.0); high = vec3(0.0, 255.0, 255.0); }
    else if (preset == 3) { shadow = vec3(40.0, 10.0, 50.0); high = vec3(255.0, 0.0, 128.0); }
    else if (preset == 4) { shadow = vec3(0.0, 5.0, 0.0); high = vec3(50.0, 255.0, 50.0); }
    else if (preset == 5) { shadow = vec3(15.0, 56.0, 15.0); high = vec3(155.0, 188.0, 15.0); }
    return floor(shadow + (high - shadow) * t + 0.5);
  } else if (mode == 1) {
    return floor(c1 * 255.0 + (c2 - c1) * 255.0 * t + 0.5);
  }
  if (grad == 0) {
    if (t < 0.4) return floor(ramp(vec3(10.0, 10.0, 40.0), vec3(180.0, 40.0, 100.0), 0.0, 0.4, t) + 0.5);
    if (t < 0.75) return floor(ramp(vec3(180.0, 40.0, 100.0), vec3(255.0, 140.0, 0.0), 0.4, 0.75, t) + 0.5);
    return floor(ramp(vec3(255.0, 140.0, 0.0), vec3(255.0, 230.0, 150.0), 0.75, 1.0, t) + 0.5);
  } else if (grad == 1) {
    if (t < 0.5) return floor(ramp(vec3(5.0, 0.0, 20.0), vec3(255.0, 0.0, 128.0), 0.0, 0.5, t) + 0.5);
    return floor(ramp(vec3(255.0, 0.0, 128.0), vec3(0.0, 255.0, 255.0), 0.5, 1.0, t) + 0.5);
  } else if (grad == 2) {
    if (t < 0.5) return floor(ramp(vec3(20.0, 25.0, 30.0), vec3(110.0, 120.0, 130.0), 0.0, 0.5, t) + 0.5);
    return floor(ramp(vec3(110.0, 120.0, 130.0), vec3(240.0, 245.0, 250.0), 0.5, 1.0, t) + 0.5);
  }
  if (t < 0.5) return floor(ramp(vec3(0.0, 43.0, 54.0), vec3(181.0, 137.0, 0.0), 0.0, 0.5, t) + 0.5);
  return floor(ramp(vec3(181.0, 137.0, 0.0), vec3(253.0, 246.0, 227.0), 0.5, 1.0, t) + 0.5);
}
void main() {
  vec3 c = texture(u_img, vUv).rgb * 255.0;
  float amount = clamp(u_mix / 100.0, 0.0, 1.0);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  lum = clamp((lum - 128.0) * u_contrast + 128.0 + u_brightness, 0.0, 255.0) / 255.0;
  vec3 m = mappedColor(u_colorMode, u_preset, u_gradientPreset, u_customColor1, u_customColor2, lum);
  vec3 outc = floor(c * (1.0 - amount) + m * amount + 0.5);
  fragColor = vec4(clamp(outc, 0.0, 255.0) / 255.0, 1.0);
}`],
  },

  // Port di effects/blur_optical.ts: gaussiana H/V → motion → bokeh H/V → fusione.
  blur_optical: {
    id: 'blur_optical',
    auxFromPass: 3,
    passes: [
      /* glsl */ `
void main() {
  vec3 c0 = texture(u_img, vUv).rgb;
  if (u_blurRadius <= 0.0) { fragColor = vec4(c0, 1.0); return; }
  float sigma = max(u_blurRadius, 0.5);
  // Passo adattivo: fino a sigma 8 il kernel è esatto a 1 px, sopra si
  // campiona a passi più larghi (49 tap coprono sempre +-3 sigma) così anche
  // un blur da 100 px resta una singola passata veloce.
  float stepPx = max(1.0, sigma / 16.0);
  float reach = sigma * 3.0;
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float wsum = 0.0;
  for (int i = -48; i <= 48; i++) {
    float d = float(i) * stepPx;
    if (abs(d) > reach) continue;
    float w = exp(-(d * d) / (2.0 * sigma * sigma));
    float px = clamp(x + d, 0.5, resolution.x - 0.5);
    sum += texture(u_img, vec2(px / resolution.x, 1.0 - y / resolution.y)).rgb * w;
    wsum += w;
  }
  fragColor = vec4(sum / max(wsum, 1e-4), 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 c0 = texture(u_img, vUv).rgb;
  if (u_blurRadius <= 0.0) { fragColor = vec4(c0, 1.0); return; }
  float sigma = max(u_blurRadius, 0.5);
  float stepPx = max(1.0, sigma / 16.0);
  float reach = sigma * 3.0;
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float wsum = 0.0;
  for (int i = -48; i <= 48; i++) {
    float d = float(i) * stepPx;
    if (abs(d) > reach) continue;
    float w = exp(-(d * d) / (2.0 * sigma * sigma));
    float py = clamp(y + d, 0.5, resolution.y - 0.5);
    sum += texture(u_img, vec2(x / resolution.x, 1.0 - py / resolution.y)).rgb * w;
    wsum += w;
  }
  fragColor = vec4(sum / max(wsum, 1e-4), 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 c0 = texture(u_img, vUv).rgb;
  if (u_motionDistance <= 0.0) { fragColor = vec4(c0, 1.0); return; }
  float samples = min(15.0, u_motionDistance);
  float rad = radians(u_motionAngle);
  float cs = cos(rad);
  float sn = sin(rad);
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float count = 0.0;
  for (int s = 0; s <= 15; s++) {
    if (float(s) > samples) break;
    float t = float(s) / samples;
    float sx = floor(x - cs * u_motionDistance * t + 0.5);
    float sy = floor(y - sn * u_motionDistance * t + 0.5);
    if (sx < 0.0 || sx > resolution.x - 1.0 || sy < 0.0 || sy > resolution.y - 1.0) continue;
    sum += texture(u_img, vec2((sx + 0.5) / resolution.x, 1.0 - (sy + 0.5) / resolution.y)).rgb;
    count += 1.0;
  }
  fragColor = vec4(sum / max(count, 1.0), 1.0);
}`,
      /* glsl */ `
void main() {
  if (u_bokehAmount <= 0.0) { fragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 c = texture(u_img, vUv).rgb * 255.0;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  if (lum < u_bokehThreshold) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
  } else {
    fragColor = vec4(min(vec3(255.0), c * 1.6) / 255.0, 1.0);
  }
}`,
      /* glsl */ `
void main() {
  float r = max(1.0, floor(u_bokehAmount * 2.0 + 0.5));
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float count = 0.0;
  for (int d = -40; d <= 40; d++) {
    float nx = x + float(d);
    if (abs(float(d)) > r || nx < 0.0 || nx > resolution.x - 1.0) continue;
    sum += texture(u_img, vec2((nx + 0.5) / resolution.x, 1.0 - (y + 0.5) / resolution.y)).rgb;
    count += 1.0;
  }
  fragColor = vec4(sum / max(count, 1.0), 1.0);
}`,
      /* glsl */ `
void main() {
  float r = max(1.0, floor(u_bokehAmount * 2.0 + 0.5));
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float count = 0.0;
  for (int d = -40; d <= 40; d++) {
    float ny = y + float(d);
    if (abs(float(d)) > r || ny < 0.0 || ny > resolution.y - 1.0) continue;
    sum += texture(u_img, vec2((x + 0.5) / resolution.x, 1.0 - (ny + 0.5) / resolution.y)).rgb;
    count += 1.0;
  }
  fragColor = vec4(sum / max(count, 1.0), 1.0);
}`,
      /* glsl */ `
float hash21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 base = texture(u_aux, vUv).rgb;
  vec3 glow = texture(u_img, vUv).rgb;
  vec3 c = 1.0 - (1.0 - base) * (1.0 - glow);
  float g = clamp(u_grainIntensity / 100.0, 0.0, 0.5);
  if (g > 0.0) {
    float n = (hash21(floor(vUv * resolution)) - 0.5) * g;
    c = clamp(c + vec3(n), 0.0, 1.0);
  }
  fragColor = vec4(c, 1.0);
}`,
    ],
  },

  // Maschera locale dodge/burn: esposizione per-pixel dentro un'ellisse morbida.
  dodge_burn: {
    id: 'dodge_burn',
    passes: [/* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb;
  float s = clamp(u_stops, -3.0, 3.0);
  if (abs(s) < 0.0001) { fragColor = vec4(c, 1.0); return; }

  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  float cx = (u_centerX / 100.0) * resolution.x;
  float cy = (u_centerY / 100.0) * resolution.y;
  float rx = max(1.0, (u_radiusX / 100.0) * resolution.x);
  float ry = max(1.0, (u_radiusY / 100.0) * resolution.y);
  float a = radians(u_angle);
  float ca = cos(a);
  float sa = sin(a);

  vec2 d = vec2(x - cx, y - cy);
  float feather = clamp(u_feather / 100.0, 0.0, 1.0);
  float w = 0.0;

  if (u_shape == 0) {
    vec2 r = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca);
    float dist = sqrt((r.x / rx) * (r.x / rx) + (r.y / ry) * (r.y / ry));
    float inner = 1.0 - feather;
    if (dist <= inner) {
      w = 1.0;
    } else if (dist < 1.0) {
      float t = (1.0 - dist) / max(feather, 1e-4);
      w = t * t * (3.0 - 2.0 * t);
    }
  } else {
    float proj = d.x * ca + d.y * sa;
    float halfWidth = max(0.5, rx * max(0.001, feather));
    float t = clamp((proj + halfWidth) / (2.0 * halfWidth), 0.0, 1.0);
    w = 1.0 - t * t * (3.0 - 2.0 * t);
  }

  if (u_invert > 0.5) w = 1.0 - w;

  float gain = pow(2.0, s * w);
  fragColor = vec4(clamp(c * gain, 0.0, 1.0), 1.0);
}`],
  },

  // Sviluppo a tempo: densità, contrasto e grana in base a tempo/temperatura/agitazione.
  development: {
    id: 'development',
    passes: [/* glsl */ `
float devHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(u_img, vUv).rgb;
  float t = clamp(u_time, 0.0, 30.0);
  float temp = clamp(u_temperature, 15.0, 25.0);
  float agit = clamp(u_agitation / 100.0, 0.0, 1.0);
  float d = (t / 8.0) * pow(2.0, (temp - 20.0) / 10.0) * (0.6 + 0.8 * agit);
  float k = clamp(d - 1.0, -0.75, 1.5);
  float contrast = 1.0 + 0.35 * k;
  float gamma = 1.0 + 0.25 * k;
  c = clamp((c - 0.5) * contrast + 0.5, 0.0, 1.0);
  c = pow(c, vec3(gamma));
  if (k > 0.0) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    float w = 0.4 + 0.6 * (1.0 - abs(2.0 * l - 1.0));
    vec2 gp = floor(vec2(vUv.x * resolution.x, (1.0 - vUv.y) * resolution.y));
    float n = (devHash(gp) - 0.5) * 0.07 * k * w;
    c = clamp(c + vec3(n), 0.0, 1.0);
  }
  fragColor = vec4(c, 1.0);
}`],
  },

  // Stampa / ingranditore: morbidezza lente H/V, poi grado, esposizione, carta e caduta.
  print: {
    id: 'print',
    passes: [
      /* glsl */ `
void main() {
  vec3 c0 = texture(u_img, vUv).rgb;
  if (u_softness <= 0.0) { fragColor = vec4(c0, 1.0); return; }
  float sigma = max(u_softness * 0.5, 0.5);
  float rr = min(ceil(sigma * 3.0), 24.0);
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float wsum = 0.0;
  for (int d = -24; d <= 24; d++) {
    if (abs(float(d)) > rr) continue;
    float w = exp(-float(d * d) / (2.0 * sigma * sigma));
    float px = clamp(x + float(d), 0.5, resolution.x - 0.5);
    sum += texture(u_img, vec2(px / resolution.x, 1.0 - y / resolution.y)).rgb * w;
    wsum += w;
  }
  fragColor = vec4(sum / max(wsum, 1e-4), 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 c0 = texture(u_img, vUv).rgb;
  if (u_softness <= 0.0) { fragColor = vec4(c0, 1.0); return; }
  float sigma = max(u_softness * 0.5, 0.5);
  float rr = min(ceil(sigma * 3.0), 24.0);
  float x = vUv.x * resolution.x;
  float y = (1.0 - vUv.y) * resolution.y;
  vec3 sum = vec3(0.0); float wsum = 0.0;
  for (int d = -24; d <= 24; d++) {
    if (abs(float(d)) > rr) continue;
    float w = exp(-float(d * d) / (2.0 * sigma * sigma));
    float py = clamp(y + float(d), 0.5, resolution.y - 0.5);
    sum += texture(u_img, vec2(x / resolution.x, 1.0 - py / resolution.y)).rgb * w;
    wsum += w;
  }
  fragColor = vec4(sum / max(wsum, 1e-4), 1.0);
}`,
      /* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb;
  float grade = clamp(u_grade, 0.0, 5.0);
  float contrast = 1.0 + (grade - 2.5) * 0.18;
  float gain = pow(2.0, clamp(u_exposure, -3.0, 3.0));

  c = clamp(c * gain, 0.0, 1.0);
  c = clamp((c - 0.5) * contrast + 0.5, 0.0, 1.0);

  if (u_paper == 1) {
    c.r = min(1.0, c.r * 1.04);
    c.b *= 0.96;
  } else if (u_paper == 2) {
    c.b = min(1.0, c.b * 1.04);
    c.r *= 0.96;
  }

  float d = length(vUv - 0.5) / 0.70710678;
  c *= 1.0 - clamp(u_falloff / 100.0, 0.0, 1.0) * d * d;

  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
    ],
  },

  // Film Stock: colore + grana + halation (4 passate), generato dai profili.
  film_stock: buildFilmStock(),
};

/* ------------------------------------------------------------------ */
/* Film Stock: shader GENERATO dai profili (colore + grana + halation) */
/* ------------------------------------------------------------------ */

function buildFilmStock(): GpuEffect {
  const G = (x: number): string => (Number.isFinite(x) ? x.toFixed(4) : '0.0000');
  const V3 = (a: [number, number, number]): string => `vec3(${G(a[0])}, ${G(a[1])}, ${G(a[2])})`;
  const cases = FILM_PROFILES.map((prof, i) => {
    const p = prof.params;
    const duo = p.duotone
      ? `1.0, ${V3(p.duotone[0])}, ${V3(p.duotone[1])}`
      : `0.0, vec3(0.0), vec3(1.0)`;
    const body =
      `p.lift=${G(p.lift)}; p.gain=${G(p.gain)}; p.gamma=${G(p.gamma)}; p.contrast=${G(p.contrast)}; ` +
      `p.temp=${G(p.temp)}; p.tint=${G(p.tint)}; p.sat=${G(p.sat)}; p.sTint=${V3(p.sTint)}; p.hTint=${V3(p.hTint)}; ` +
      `p.duo=${duo}; p.grain=${G(p.grain)}; p.grainSize=${G(p.grainSize)}; p.halAmt=${G(p.halAmt)}; p.halRadius=${G(p.halRadius)}; p.halTint=${V3(p.halTint)};`;
    return i === 0 ? `if (s == 0) { ${body} }` : `else if (s == ${i}) { ${body} }`;
  }).join('\n  ');

  const header = /* glsl */ `
struct FilmP { float lift; float gain; float gamma; float contrast; float temp; float tint; float sat;
  vec3 sTint; vec3 hTint; float duo; vec3 duoA; vec3 duoB;
  float grain; float grainSize; float halAmt; float halRadius; vec3 halTint; };
FilmP loadFilm(int s) {
  FilmP p;
  p.lift=0.0; p.gain=1.0; p.gamma=1.0; p.contrast=1.0; p.temp=0.0; p.tint=0.0; p.sat=1.0;
  p.sTint=vec3(1.0); p.hTint=vec3(1.0); p.duo=0.0; p.duoA=vec3(0.0); p.duoB=vec3(1.0);
  p.grain=0.0; p.grainSize=0.0015; p.halAmt=0.0; p.halRadius=0.005; p.halTint=vec3(1.4,0.6,0.3);
  ${cases}
  return p;
}
vec3 filmColor(vec3 c, FilmP p) {
  c = clamp(c, 0.0, 1.0);
  float k = (p.contrast + u_tiraggio * 0.12) - 1.0;
  if (k != 0.0) { vec3 s = c*c*(3.0-2.0*c); c += (s - c) * k; }
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / p.gamma));
  c *= p.gain;
  c.r *= 1.0 + p.temp*0.20; c.b *= 1.0 - p.temp*0.20;
  c.g *= 1.0 + p.tint*0.15; c.r *= 1.0 - p.tint*0.07; c.b *= 1.0 - p.tint*0.07;
  float l = clamp(dot(c, vec3(0.299,0.587,0.114)), 0.0, 1.0);
  c = vec3(l) + (c - vec3(l)) * max(0.0, p.sat * (1.0 + u_tiraggio * 0.06));
  float wS = pow(1.0 - l, 1.5); float wH = pow(l, 1.5);
  c *= vec3(1.0) + (p.sTint - vec3(1.0))*wS + (p.hTint - vec3(1.0))*wH;
  c += vec3(p.lift * (1.0 - l));
  if (p.duo > 0.5) { float l2 = clamp(dot(c, vec3(0.299,0.587,0.114)), 0.0, 1.0); c = p.duoA + (p.duoB - p.duoA)*l2; }
  c += max(u_tiraggio, 0.0) * 0.13 * smoothstep(vec3(0.6), vec3(1.0), c); // tiraggio: alte luci sfondano
  return clamp(c, 0.0, 1.0);
}`;

  // Passata 1: colore + soglia alte luci (base della halation).
  const p1 = header + /* glsl */ `
void main() {
  FilmP p = loadFilm(u_stock);
  vec3 c = filmColor(texture(u_img, vUv).rgb, p);
  float luma = dot(c, vec3(0.299,0.587,0.114));
  float HT = 0.7255;
  fragColor = (luma > HT) ? vec4(c * ((luma - HT) / (1.0 - HT)), 1.0) : vec4(0.0,0.0,0.0,1.0);
}`;

  // Passata 2: blur orizzontale.
  const p2 = header + /* glsl */ `
void main() {
  FilmP p = loadFilm(u_stock);
  float R = max(1.0, floor(p.halRadius * resolution.x + 0.5));
  int col = int(floor(vUv.x * resolution.x));
  vec3 sum = vec3(0.0); float n = 0.0;
  for (int d = -40; d <= 40; d++) {
    int ix = col + d;
    if (abs(float(d)) > R || ix < 0 || float(ix) > resolution.x - 1.0) continue;
    sum += texture(u_img, vec2((float(ix) + 0.5) / resolution.x, vUv.y)).rgb;
    n += 1.0;
  }
  fragColor = vec4(sum / max(n, 1.0), 1.0);
}`;

  // Passata 3: blur verticale.
  const p3 = header + /* glsl */ `
void main() {
  FilmP p = loadFilm(u_stock);
  float R = max(1.0, floor(p.halRadius * resolution.x + 0.5));
  int row = int(floor((1.0 - vUv.y) * resolution.y));
  vec3 sum = vec3(0.0); float n = 0.0;
  for (int d = -40; d <= 40; d++) {
    int iy = row + d;
    if (abs(float(d)) > R || iy < 0 || float(iy) > resolution.y - 1.0) continue;
    sum += texture(u_img, vec2(vUv.x, 1.0 - (float(iy) + 0.5) / resolution.y)).rgb;
    n += 1.0;
  }
  fragColor = vec4(sum / max(n, 1.0), 1.0);
}`;

  // Passata 4: colore (per la fusione) + halation + grana.
  const p4 = header + /* glsl */ `
float fhash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  FilmP p = loadFilm(u_stock);
  vec3 base = texture(u_src, vUv).rgb;
  vec3 c = mix(base, filmColor(base, p), clamp(u_intensity / 100.0, 0.0, 1.0));
  vec3 h = texture(u_img, vUv).rgb;
  vec3 glow = h * p.halTint * (p.halAmt * u_halation / 100.0);
  if (max(max(glow.r, glow.g), glow.b) > (1.0 / 255.0)) c = min(vec3(1.0), c + glow);
  float gAmt = p.grain * (u_grain / 100.0) * 0.16 * max(0.0, 1.0 + max(u_tiraggio, 0.0)*0.30 + min(u_tiraggio, 0.0)*0.30);
  if (gAmt > 0.001) {
    float B = max(1.0, floor(p.grainSize * resolution.x + 0.5));
    vec2 blk = floor(vUv * resolution / B);
    float n = (fhash(blk) - 0.5) * gAmt;
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    float w = 0.4 + 0.6 * (1.0 - abs(2.0*l - 1.0));
    c = clamp(c + n * w, 0.0, 1.0);
  }
  fragColor = vec4(c, 1.0);
}`;

  return { id: 'film_stock', passes: [p1, p2, p3, p4] };
}

/**
 * Effetti dove la GPU conviene davvero (loop per-pixel pesanti). Serve alla
 * politica 'auto': non si usa la GPU per stack banali (es. una sola scanline),
 * dove il costo fisso (~10 ms) non si ammortizza.
 */
export const GPU_WORTH_IT: ReadonlySet<string> = new Set([
  'bleach_bypass',
  'spatial',
  'edge',
  'halation',
  'halftone',
  'mosaic',
  'glass',
  'zone_grain',
  'paper_receipt',
  'film_stock',
  'blur_optical',
]);
