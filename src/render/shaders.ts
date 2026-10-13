// ---------------------------------------------------------------------------
// Zer0lab Vol.1 — Ponte shader: definizioni GPU degli effetti
// ---------------------------------------------------------------------------
// Ogni effetto portato su GPU dichiara solo il corpo del `main()` GLSL (come il
// formato Zer0Shader di Vol.2: "niente boilerplate WebGL nel modulo").
// Uniform convenute dal motore:
//   sampler2D u_img   → l'immagine d'ingresso (il risultato del layer precedente)
//   vec2      resolution → dimensioni in pixel della render corrente
//   float     u_<id>  → una per parametro dichiarato nell'EffectDefinition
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
  fragment: string;
}

/* ------------------------------------------------------------------ */
/* Effetti portati (per ora: 2, deterministici, solo parametri slider)  */
/* ------------------------------------------------------------------ */

export const GPU_EFFECTS: Record<string, GpuEffect> = {
  // Port fedele di effects/bleach_bypass.ts (stessa identica matematica).
  bleach_bypass: {
    id: 'bleach_bypass',
    fragment: /* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb * 255.0;

  float amount   = u_amount   / 100.0;
  float contrast = u_contrast;
  float vignette = u_vignette / 100.0;

  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float bw = (luma - 128.0) * contrast + 128.0;
  bw = clamp(bw, 0.0, 255.0);

  vec3 br;
  br.r = bw < 128.0 ? (2.0*bw*c.r)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.r))/255.0;
  br.g = bw < 128.0 ? (2.0*bw*c.g)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.g))/255.0;
  br.b = bw < 128.0 ? (2.0*bw*c.b)/255.0 : 255.0 - (2.0*(255.0-bw)*(255.0-c.b))/255.0;

  float gray = dot(br, vec3(0.299, 0.587, 0.114));
  br = vec3(gray) + (br - vec3(gray)) * 0.6;

  if (vignette > 0.0) {
    vec2 d = vUv * resolution - resolution * 0.5;
    float maxDist = length(resolution * 0.5);
    float factor = 1.0 - (length(d) / maxDist) * vignette * 0.7;
    br *= factor;
  }

  vec3 outc = mix(c, br, amount);
  fragColor = vec4(clamp(outc / 255.0, 0.0, 1.0), 1.0);
}`,
  },

  // Port fedele di effects/scanline.ts (scanline + vignette radiale).
  scanline: {
    id: 'scanline',
    fragment: /* glsl */ `
void main() {
  vec3 c = texture(u_img, vUv).rgb;

  // vUv.y parte dal BASSO: la riga "dall'alto" (come il Canvas2D) è (1-vUv.y).
  float row = (1.0 - vUv.y) * resolution.y;
  float a = (u_intensity / 100.0) * 0.5;
  float on = mod(floor(row), max(u_spacing, 1.0)) < 1.0 ? 1.0 : 0.0;
  c *= (1.0 - a * on);

  // Vignette: gradiente radiale tra r0 e r1 (simmetrico rispetto al centro).
  float vig = u_vignette / 100.0;
  if (vig > 0.0) {
    vec2 px = vUv * resolution;
    float r0 = min(resolution.x, resolution.y) * 0.3;
    float r1 = max(resolution.x, resolution.y) * 0.75;
    float d = length(px - resolution * 0.5);
    float t = clamp((d - r0) / (r1 - r0), 0.0, 1.0);
    c *= (1.0 - t * vig);
  }

  fragColor = vec4(c, 1.0);
}`,
  },

  // Port fedele di effects/spatial.ts (pinch / dichotomic / wave).
  spatial: {
    id: 'spatial',
    fragment: /* glsl */ `
void main() {
  // coordinate del pixel "dall'alto" (vUv.y parte dal basso)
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

  // Campionamento ai texel ESATTI, come Math.round del Canvas2D (poi clamp).
  vec2 r = floor(src + 0.5);
  r = clamp(r, vec2(0.0), resolution - 1.0);
  vec2 uv = vec2((r.x + 0.5) / resolution.x, 1.0 - (r.y + 0.5) / resolution.y);
  fragColor = vec4(texture(u_img, uv).rgb, 1.0);
}`,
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
]);
