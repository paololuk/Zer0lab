// ---------------------------------------------------------------------------
// Zer0lab — Film: il pezzo CONDIVISO tra Vol.1 e Vol.2.
// ---------------------------------------------------------------------------
// Questo file è identico nei due repo (stessa copia, stesso contenuto).
// Non conosce i preset né gli effetti: sa solo tre cose, che servono a
// entrambi i volumi per non schiacciare le alte luci prima di averle usate.
//
//   1. TARGET HDR — un render target RGBA16F quando la GPU lo permette.
//      In 8 bit il valore 1.0 è un muro: un effetto che AGGIUNGE luce
//      (halation, bloom, film stock) non ha spazio dove scrivere, e sul
//      bianco già clippato la differenza è matematicamente zero.
//
//   2. TONEMAP — esposizione + curva ACES, applicate UNA VOLTA alla fine.
//      È il momento in cui si decide cosa diventa bianco. Prima si lavora
//      con la luce vera (anche 3.0, 12.0), poi si comprime.
//
//   3. DITHER — rumore ordinato a ±1/255 prima della quantizzazione a 8 bit
//      dello schermo. Rompe i gradini nei fondi scuri (banding).
//
// Regola: chi usa questo modulo NON deve clampare a 1.0 prima del tonemap.
// ---------------------------------------------------------------------------

/** Come si chiude il quadro. `none` = comportamento storico (nessuna curva). */
export type TonemapMode = 'none' | 'aces';

export interface FilmLook {
  /** Moltiplicatore di luce PRIMA della curva. 1 = neutro. */
  exposure: number;
  /** Curva di compressione delle alte luci. `none` = clamp secco di prima. */
  tonemap: TonemapMode;
  /** Ampiezza del dither in unità di 1/255 (0 = spento, 0.5 = discreto). */
  dither: number;
}

export const DEFAULT_FILM: FilmLook = { exposure: 1, tonemap: 'none', dither: 0.5 };

/** Risolve un FilmLook parziale sui default, senza fidarsi dei valori strani. */
export function resolveFilm(partial?: Partial<FilmLook> | null): FilmLook {
  const p = partial ?? {};
  const num = (v: unknown, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? v : d;
  return {
    exposure: Math.max(0.01, Math.min(8, num(p.exposure, DEFAULT_FILM.exposure))),
    tonemap: p.tonemap === 'aces' ? 'aces' : 'none',
    dither: Math.max(0, Math.min(2, num(p.dither, DEFAULT_FILM.dither))),
  };
}

/** La GPU sa renderizzare su RGBA16F? (WebGL2 + EXT_color_buffer_float) */
export function hdrAvailable(gl: WebGL2RenderingContext): boolean {
  try {
    return !!gl.getExtension('EXT_color_buffer_float');
  } catch {
    return false;
  }
}

export interface RenderTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
  hdr: boolean;
}

/**
 * Crea un render target. Con `hdr` prova RGBA16F e ripiega su RGBA8 se la
 * GPU non lo sa fare: il chiamante non deve gestire il caso.
 */
export function createTarget(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  hdr: boolean,
): RenderTarget {
  const useHdr = hdr && hdrAvailable(gl);
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (useHdr) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    // Se anche RGBA8 non regge, è un problema del chiamante: lo diciamo forte.
    console.error('[film] framebuffer incompleto:', status, useHdr ? '(16F)' : '(8-bit)');
  }
  return { tex, fbo, w, h, hdr: useHdr };
}

export function disposeTarget(gl: WebGL2RenderingContext, t: RenderTarget | null): void {
  if (!t) return;
  gl.deleteTexture(t.tex);
  gl.deleteFramebuffer(t.fbo);
}

// ---------------------------------------------------------------------------
// GLSL condiviso
// ---------------------------------------------------------------------------

/**
 * Funzioni da incollare nel fragment che chiude il quadro (o in una passata
 * dedicata). Richiede `gl_FragCoord` e le uniform `u_exposure`, `u_tonemap`,
 * `u_dither`, `u_time` (per animare il dither).
 */
export const FILM_GLSL = /* glsl */ `
// ACES (fit di Narkowicz): comprime le alte luci conservando la tinta,
// invece di tagliarle a bianco puro.
vec3 zer0Aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// Dither ordinato 4x4: rompe i gradini prima della quantizzazione a 8 bit.
float zer0Bayer4(vec2 p) {
  ivec2 f = ivec2(mod(floor(p), 4.0));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return float(m[f.x + f.y * 4]) / 16.0 - 0.5;
}

// sRGB <-> lineare: la curva ACES vuole luce, non valori gia' codificati.
vec3 zer0ToLinear(vec3 c) {
  c = max(c, 0.0);
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 zer0ToSrgb(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// Chiude il quadro: lineare -> esposizione -> curva -> sRGB -> dither.
// Passare dal lineare e' cio' che tiene i mezzi toni al loro posto: applicare
// ACES direttamente su valori sRGB li schiarisce e "lava" la foto.
vec3 zer0Finish(vec3 col) {
  vec3 lin = zer0ToLinear(col) * u_exposure;
  if (u_tonemap == 1) lin = zer0Aces(lin);
  vec3 outCol = zer0ToSrgb(lin);
  outCol += zer0Bayer4(gl_FragCoord.xy + floor(u_time * 24.0)) * (u_dither / 255.0);
  return clamp(outCol, 0.0, 1.0);
}
`;

/** Dichiarazioni delle uniform usate da FILM_GLSL. */
export const FILM_UNIFORM_DECL = /* glsl */ `
uniform float u_exposure;
uniform int u_tonemap;
uniform float u_dither;
`;

/** Passata autonoma di chiusura quadro: texture in ingresso -> canvas. */
export const FILM_PASS_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D u_tex;
uniform float u_time;
//__UNIFORM_DECL__
//__FILM_GLSL__
void main() {
  fragColor = vec4(zer0Finish(texture(u_tex, vUv).rgb), 1.0);
}
`;

const QUAD_VERT = /* glsl */ `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}
`;

export interface FilmPassUniforms {
  tex: WebGLUniformLocation | null;
  exposure: WebGLUniformLocation | null;
  tonemap: WebGLUniformLocation | null;
  dither: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
}

/**
 * Passata pronta per il Vol.1: prende la texture finale (anche 16F) e la
 * scrive sul framebuffer corrente applicando esposizione, curva e dither.
 * Il Vol.2 non la usa: ha già il composite, e ci innesta FILM_GLSL.
 */
export class FilmPass {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private loc: FilmPassUniforms = {
    tex: null, exposure: null, tonemap: null, dither: null, time: null,
  };

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const vs = this.compile(gl.VERTEX_SHADER, QUAD_VERT);
    const fs = this.compile(gl.FRAGMENT_SHADER, this.fragment());
    if (!vs || !fs) return;
    const p = gl.createProgram()!;
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('[film] link fallito:', gl.getProgramInfoLog(p));
      return;
    }
    this.program = p;
    const L = (n: string) => gl.getUniformLocation(p, n);
    this.loc = {
      tex: L('u_tex'), exposure: L('u_exposure'), tonemap: L('u_tonemap'),
      dither: L('u_dither'), time: L('u_time'),
    };
  }

  /** true se la passata è pronta (shader compilati). */
  get ready(): boolean {
    return this.program !== null;
  }

  /**
   * Disegna su (0,0,w,h) del framebuffer CORRENTE.
   * `look` viene risolto: valori fuori scala non passano.
   */
  draw(srcTex: WebGLTexture, w: number, h: number, look?: Partial<FilmLook>, time = 0): void {
    const gl = this.gl;
    if (!this.program) return;
    const f = resolveFilm(look);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    if (this.loc.tex) gl.uniform1i(this.loc.tex, 0);
    if (this.loc.exposure) gl.uniform1f(this.loc.exposure, f.exposure);
    if (this.loc.tonemap) gl.uniform1i(this.loc.tonemap, f.tonemap === 'aces' ? 1 : 0);
    if (this.loc.dither) gl.uniform1f(this.loc.dither, f.dither);
    if (this.loc.time) gl.uniform1f(this.loc.time, time);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private fragment(): string {
    return FILM_PASS_FRAG
      .replace('//__UNIFORM_DECL__', FILM_UNIFORM_DECL)
      .replace('//__FILM_GLSL__', FILM_GLSL);
  }

  private compile(type: number, src: string): WebGLShader | null {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('[film] shader:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
}
