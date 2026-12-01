// ---------------------------------------------------------------------------
// ShaderSurface — backend WebGL2 per lo stack di Vol.1 (image filtering)
// ---------------------------------------------------------------------------
// Adotta i pattern del ShaderEngine di Vol.2 (full-screen quad, compile,
// uniform, ping-pong di render target) ma nella versione minimale che serve a
// Vol.1: immagine d'ingresso → effetto → fusione → immagine d'uscita.
//
// Non contiene logica di effetto: quella sta in render/shaders.ts.
// ---------------------------------------------------------------------------

import { QUAD_VERT, BLIT_FRAG, BLEND_FRAG, BLEND_INDEX, GPU_EFFECTS } from './shaders';
import type { EffectParameter } from '../effects/types';
import { createTarget, hdrAvailable, FilmPass, type FilmLook, type RenderTarget } from './film';

interface ParamSpec {
  id: string;
  type: EffectParameter['type'];
  options?: { value: string }[];
}

interface PassProgram {
  program: WebGLProgram;
  img: WebGLUniformLocation | null;   // u_img: uscita della passata precedente
  src: WebGLUniformLocation | null;   // u_src: layer in ingresso
  aux: WebGLUniformLocation | null;   // u_aux: snapshot salvato da auxFromPass
  resolution: WebGLUniformLocation | null;
  params: Record<string, WebGLUniformLocation | null>;
  specs: ParamSpec[];
}

interface EffectProgram {
  passes: PassProgram[];
  auxFromPass?: number;
}

function parseHexColor(v: unknown): [number, number, number] {
  let s = String(v ?? '').replace('#', '').trim();
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return [0, 0, 0];
  const n = parseInt(s, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface GpuLayer {
  id: string;
  params: Record<string, any>;
  blend: string;
  opacity: number;
}

export class ShaderSurface {
  private gl: WebGL2RenderingContext;
  private effects = new Map<string, EffectProgram>();
  private blit: WebGLProgram | null = null;
  private blitTex: WebGLUniformLocation | null = null;
  private blendProg: WebGLProgram | null = null;
  private blendLoc: Record<string, WebGLUniformLocation | null> = {};

  private srcTex: WebGLTexture | null = null;
  private texA: WebGLTexture | null = null;
  private texB: WebGLTexture | null = null;
  private texP: WebGLTexture | null = null;
  private texQ: WebGLTexture | null = null;
  private texR: WebGLTexture | null = null;
  private fboA: WebGLFramebuffer | null = null;
  private fboB: WebGLFramebuffer | null = null;
  private fboP: WebGLFramebuffer | null = null;
  private fboQ: WebGLFramebuffer | null = null;
  private fboR: WebGLFramebuffer | null = null;

  private w = 0;
  private h = 0;
  private lastLog = '';

  /** Nessun WebGL2 → l'engine usa il percorso Canvas2D. */
  static isSupported(): boolean {
    try {
      const c = document.createElement('canvas');
      return !!c.getContext('webgl2');
    } catch {
      return false;
    }
  }

  /** Canvas interno su cui la GPU disegna; l'engine lo copia sul canvas di destinazione. */
  readonly canvas: HTMLCanvasElement;
  /** Finitura condivisa col Vol.2 (esposizione, tonemap, dither). */
  private filmPass: FilmPass | null = null;
  private filmLook: Partial<FilmLook> = { exposure: 1, tonemap: 'none', dither: 0.5 };
  private hdrOk = false;
  private capTex: WebGLTexture | null = null;
  private capFbo: WebGLFramebuffer | null = null;
  private capW = 0;
  private capH = 0;

  constructor() {
    const c = document.createElement('canvas');
    this.canvas = c;
    const gl = c.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 non disponibile');
    this.gl = gl;
    this.hdrOk = hdrAvailable(gl);
    this.filmPass = new FilmPass(gl);

    this.blit = this.build(QUAD_VERT, BLIT_FRAG);
    this.blitTex = this.blit ? gl.getUniformLocation(this.blit, 'u_tex') : null;

    this.blendProg = this.build(QUAD_VERT, BLEND_FRAG);
    if (this.blendProg) {
      const L = (n: string) => gl.getUniformLocation(this.blendProg!, n);
      this.blendLoc = { base: L('u_base'), layer: L('u_layer'), mode: L('u_mode'), opacity: L('u_opacity') };
    }
  }

  /** Compila (una volta) il programma di un effetto e le sue uniform-parametro. */
  compileEffect(id: string, params: EffectParameter[]): void {
    if (this.effects.has(id)) return;
    const gpu = GPU_EFFECTS[id];
    if (!gpu) throw new Error(`nessuno shader GPU per "${id}"`);
    const gl = this.gl;

    const declOf = (p: EffectParameter): string => {
      if (p.type === 'select') return `uniform int u_${p.id};`;
      if (p.type === 'color' || p.type === 'string') return `uniform vec3 u_${p.id};`;
      return `uniform float u_${p.id};`; // slider, boolean
    };
    const decls = params.map(declOf).join('\n');

    const passes: PassProgram[] = gpu.passes.map((body, i) => {
      const frag = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D u_img;
uniform sampler2D u_src;
uniform sampler2D u_aux;
uniform vec2 resolution;
${decls}
${body}
`;
      const program = this.build(QUAD_VERT, frag);
      if (!program) throw new Error(`compilazione GLSL fallita per "${id}" passata ${i}: ${this.lastLog}`);
      return {
        program,
        img: gl.getUniformLocation(program, 'u_img'),
        src: gl.getUniformLocation(program, 'u_src'),
        aux: gl.getUniformLocation(program, 'u_aux'),
        resolution: gl.getUniformLocation(program, 'resolution'),
        params: Object.fromEntries(params.map((p) => [p.id, gl.getUniformLocation(program, `u_${p.id}`)])),
        specs: params.map((p) => ({ id: p.id, type: p.type, options: p.options })),
      };
    });

    this.effects.set(id, { passes, auxFromPass: gpu.auxFromPass });
  }

  /** Prepara le texture/FBO alla dimensione richiesta. */
  private ensureSize(w: number, h: number): void {
    if (this.w === w && this.h === h && this.texA) return;
    const gl = this.gl;
    this.w = w;
    this.h = h;

    // 16F quando la GPU lo permette: gli effetti che AGGIUNGONO luce
    // (halation, film stock, bloom) hanno spazio sopra 1.0, e il tonemap
    // finale decide cosa diventa bianco invece di tagliarlo prima.
    for (const t of [this.texA, this.texB, this.texP, this.texQ, this.texR]) if (t) gl.deleteTexture(t);
    for (const f of [this.fboA, this.fboB, this.fboP, this.fboQ, this.fboR]) if (f) gl.deleteFramebuffer(f);

    const T = (): RenderTarget => createTarget(gl, w, h, this.hdrOk);
    const a = T(), b = T(), pp = T(), qq = T(), rr = T();
    this.texA = a.tex; this.fboA = a.fbo;
    this.texB = b.tex; this.fboB = b.fbo;
    this.texP = pp.tex; this.fboP = pp.fbo;
    this.texQ = qq.tex; this.fboQ = qq.fbo;
    this.texR = rr.tex; this.fboR = rr.fbo;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Carica l'immagine di partenza (base + adjustments, già resa dal Canvas2D). */
  private uploadSource(src: TexImageSource): void {
    const gl = this.gl;
    if (!this.srcTex) this.srcTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private bindTex(unit: number, tex: WebGLTexture | null): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  /**
   * Esegue tutto lo stack sulla GPU. `source` è il canvas della base+adjustments.
   * `layers` deve contenere SOLO layer abilitati e supportati (l'engine filtra).
   * Al termine il risultato è nella texture accumulatrice (per present/readPixels).
   */
  renderStack(source: TexImageSource, layers: GpuLayer[], w: number, h: number): void {
    const gl = this.gl;
    this.ensureSize(w, h);
    this.uploadSource(source);

    // accum = copia della sorgente (in texA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.blit);
    this.bindTex(0, this.srcTex);
    if (this.blitTex) gl.uniform1i(this.blitTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    let accumTex: WebGLTexture = this.texA!;
    let accumFbo: WebGLFramebuffer = this.fboA!;
    let otherTex: WebGLTexture = this.texB!;
    let otherFbo: WebGLFramebuffer = this.fboB!;

    for (const layer of layers) {
      const ep = this.effects.get(layer.id);
      if (!ep) continue;

      // 1) CATENA DI PASSATE: u_img = uscita precedente, u_src = layer in ingresso.
      let passIn: WebGLTexture = accumTex;
      for (let i = 0; i < ep.passes.length; i++) {
        const pp = ep.passes[i];
        if (i === ep.auxFromPass) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboR);
          gl.viewport(0, 0, w, h);
          gl.useProgram(this.blit);
          this.bindTex(0, passIn);
          if (this.blitTex) gl.uniform1i(this.blitTex, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        const outTex = (i % 2 === 0) ? this.texP! : this.texQ!;
        const outFbo = (i % 2 === 0) ? this.fboP! : this.fboQ!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, outFbo);
        gl.viewport(0, 0, w, h);
        gl.useProgram(pp.program);
        this.bindTex(0, passIn);
        this.bindTex(1, accumTex);
        this.bindTex(2, this.texR);
        if (pp.img) gl.uniform1i(pp.img, 0);
        if (pp.src) gl.uniform1i(pp.src, 1);
        if (pp.aux) gl.uniform1i(pp.aux, 2);
        if (pp.resolution) gl.uniform2f(pp.resolution, w, h);
        for (const spec of pp.specs) {
          const loc = pp.params[spec.id];
          if (!loc) continue;
          const v = layer.params[spec.id];
          if (spec.type === 'select') {
            const idx = Math.max(0, (spec.options ?? []).findIndex((o) => o.value === String(v)));
            gl.uniform1i(loc, idx);
          } else if (spec.type === 'boolean') {
            gl.uniform1f(loc, v ? 1 : 0);
          } else if (spec.type === 'color' || spec.type === 'string') {
            const [r, g, b] = parseHexColor(v);
            gl.uniform3f(loc, r, g, b);
          } else {
            gl.uniform1f(loc, Number(v) || 0);
          }
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        passIn = outTex;
      }
      const layerTex = passIn;

      // 2) FUSIONE: base=accum, layer=layerTex → other
      const modeIdx = BLEND_INDEX[layer.blend] ?? 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, otherFbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.blendProg);
      this.bindTex(0, accumTex);
      this.bindTex(1, layerTex);
      if (this.blendLoc.base) gl.uniform1i(this.blendLoc.base, 0);
      if (this.blendLoc.layer) gl.uniform1i(this.blendLoc.layer, 1);
      if (this.blendLoc.mode) gl.uniform1i(this.blendLoc.mode, modeIdx);
      if (this.blendLoc.opacity) gl.uniform1f(this.blendLoc.opacity, layer.opacity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // ping-pong
      const t = accumTex, f = accumFbo;
      accumTex = otherTex; accumFbo = otherFbo;
      otherTex = t; otherFbo = f;
    }

    this.finalTex = accumTex;
    this.finalFbo = accumFbo;
  }

  private finalTex: WebGLTexture | null = null;
  private finalFbo: WebGLFramebuffer | null = null;

  /** Imposta la finitura (esposizione / tonemap / dither). */
  setFilm(look?: Partial<FilmLook>): void {
    if (look) this.filmLook = { ...this.filmLook, ...look };
  }

  /** Disegna il risultato sul canvas interno (poi l'engine lo copia sul target 2D). */
  present(w: number, h: number): void {
    const gl = this.gl;
    const target = this.canvas;
    if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    // Se la passata film è pronta chiude lei il quadro (esposizione, curva,
    // dither); altrimenti si torna al blit storico.
    if (this.filmPass?.ready && this.finalTex) {
      this.filmPass.draw(this.finalTex, w, h, this.filmLook, performance.now() / 1000);
      return;
    }
    gl.useProgram(this.blit);
    this.bindTex(0, this.finalTex);
    if (this.blitTex) gl.uniform1i(this.blitTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Legge i pixel del risultato (righe dall'alto, pronte per ImageData/export). */
  readPixels(w: number, h: number): Uint8ClampedArray {
    const gl = this.gl;
    if (this.hdrOk && this.finalTex) {
      // 16F non si legge come byte: copia clampata in un target 8-bit.
      if (this.capW !== w || this.capH !== h || !this.capTex) {
        if (this.capTex) gl.deleteTexture(this.capTex);
        if (this.capFbo) gl.deleteFramebuffer(this.capFbo);
        const t = createTarget(gl, w, h, false);
        this.capTex = t.tex; this.capFbo = t.fbo; this.capW = w; this.capH = h;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.capFbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.blit);
      this.bindTex(0, this.finalTex);
      if (this.blitTex) gl.uniform1i(this.blitTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.finalFbo);
    }
    const bottomUp = new Uint8ClampedArray(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bottomUp);
    // WebGL ha l'origine in basso: ribaltiamo riga per riga.
    const topDown = new Uint8ClampedArray(w * h * 4);
    const row = w * 4;
    for (let y = 0; y < h; y++) {
      topDown.set(bottomUp.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    }
    return topDown;
  }

  private build(vs: string, fs: string): WebGLProgram | null {
    const gl = this.gl;
    const v = this.shader(gl.VERTEX_SHADER, vs);
    const f = this.shader(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const p = gl.createProgram()!;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      this.lastLog = String(gl.getProgramInfoLog(p) || 'link fallito');
      console.error('[zer0lab/gl] link fallito:', this.lastLog);
      return null;
    }
    return p;
  }

  private shader(type: number, src: string): WebGLShader | null {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      this.lastLog = String(gl.getShaderInfoLog(s) || 'compile fallita');
      console.error('[zer0lab/gl] compile fallita:', this.lastLog);
      gl.deleteShader(s);
      return null;
    }
    return s;
  }
}
