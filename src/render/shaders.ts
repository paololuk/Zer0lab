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
};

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
]);
