// ---------------------------------------------------------------------------
// Banco di prova PARITÀ GPU vs Canvas2D (solo sviluppo)
// ---------------------------------------------------------------------------
// Rende lo STESSO stack con i due backend e confronta i pixel + i tempi.
// Va aperto nel browser vero (con WebGL):  http://localhost:5173/gpu-test.html
// Rimanda il risultato al server di telemetria locale (se attivo).
// ---------------------------------------------------------------------------

import { renderStack, gpuAvailable, lastGpuError, type RenderStats } from './engine';
import { effectsRegistry } from './effects/registry';
import type { LayerSpec } from './engine';

const DEV_OFF = {
  enabled: false, exposure: 0, contrast: 0, brightness: 0,
  highlights: 0, shadows: 0, rotation: 0, curve: 'linear',
};

function makeSource(w: number, h: number): Promise<HTMLImageElement> {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  const im = x.createImageData(w, h);
  const d = im.data;
  // Sorgente LISCIA (niente rumore): le differenze di campionamento di un warp
  // si misurano in modo onesto, senza che il rumore le amplifichi.
  for (let i = 0; i < d.length; i += 4) {
    const p = i >> 2, px = p % w, py = (p / w) | 0;
    d[i] = (px * 255 / w) | 0;
    d[i + 1] = (py * 255 / h) | 0;
    d[i + 2] = (128 + 120 * Math.sin(px * 0.03) * Math.cos(py * 0.04)) | 0;
    d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = c.toDataURL();
  });
}

function pixels(canvas: HTMLCanvasElement): Uint8ClampedArray {
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
}

function meanAbsDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return sum / (a.length / 4 * 3);
}

const CASES: { name: string; stack: LayerSpec[] }[] = [
  { name: 'bleach_bypass (1 layer, normal)', stack: [
    { effectId: 'bleach_bypass', enabled: true, blendMode: 'normal', opacity: 1, params: { amount: 80, contrast: 1.5, vignette: 35 } },
  ] },
  { name: 'scanline (1 layer, multiply)', stack: [
    { effectId: 'scanline', enabled: true, blendMode: 'multiply', opacity: 0.9, params: { intensity: 45, spacing: 4, vignette: 70 } },
  ] },
  { name: 'bleach + scanline (2 layer)', stack: [
    { effectId: 'bleach_bypass', enabled: true, blendMode: 'normal', opacity: 1, params: { amount: 60, contrast: 1.4, vignette: 20 } },
    { effectId: 'scanline', enabled: true, blendMode: 'multiply', opacity: 1, params: { intensity: 50, spacing: 3, vignette: 50 } },
  ] },
  { name: 'spatial wave (1 layer, normal)', stack: [
    { effectId: 'spatial', enabled: true, blendMode: 'normal', opacity: 1, params: { warpType: 'wave', amount: 30, frequency: 12 } },
  ] },
  { name: 'spatial pinch (1 layer, normal)', stack: [
    { effectId: 'spatial', enabled: true, blendMode: 'normal', opacity: 1, params: { warpType: 'pinch', amount: 40, frequency: 10 } },
  ] },
  { name: 'edge sobel (1 layer, normal)', stack: [
    { effectId: 'edge', enabled: true, blendMode: 'normal', opacity: 1, params: { threshold: 30, invert: false, glow: 2 } },
  ] },
  { name: 'edge sobel invert (1 layer, normal)', stack: [
    { effectId: 'edge', enabled: true, blendMode: 'normal', opacity: 1, params: { threshold: 40, invert: true, glow: 0 } },
  ] },
  { name: 'halation (1 layer, screen)', stack: [
    { effectId: 'halation', enabled: true, blendMode: 'screen', opacity: 1, params: { threshold: 200, radius: 8, intensity: 1.0, tint: 'classic' } },
  ] },
  { name: 'halftone (1 layer, normal)', stack: [
    { effectId: 'halftone', enabled: true, blendMode: 'normal', opacity: 1, params: { dotSize: 4, frequency: 8 } },
  ] },
  { name: 'mosaic blocks (1 layer, normal)', stack: [
    { effectId: 'mosaic', enabled: true, blendMode: 'normal', opacity: 1, params: { blockSize: 12, studs: true, depth: 1.0 } },
  ] },
  { name: 'glassify (1 layer, normal)', stack: [
    { effectId: 'glass', enabled: true, blendMode: 'normal', opacity: 1, params: { refraction: 10, tileSize: 24, frost: 15 } },
  ] },
  { name: 'zone_grain (1 layer, normal)', stack: [
    { effectId: 'zone_grain', enabled: true, blendMode: 'normal', opacity: 1, params: { shadowsGrain: 30, midtonesGrain: 15, highlightsGrain: 5, roughness: 1 } },
  ] },
  { name: 'paper receipt (1 layer, normal)', stack: [
    { effectId: 'paper_receipt', enabled: true, blendMode: 'normal', opacity: 1, params: { paperStyle: 'receipt', threshold: 130, grain: 15 } },
  ] },
  { name: 'film_stock Ambra 400 (colore)', stack: [
    { effectId: 'film_stock', enabled: true, blendMode: 'normal', opacity: 1, params: { stock: 'ambra400', intensity: 100, grain: 0, halation: 0 } },
  ] },
  { name: 'film_stock Cine 800T (+halation)', stack: [
    { effectId: 'film_stock', enabled: true, blendMode: 'normal', opacity: 1, params: { stock: 'cine800t', intensity: 100, grain: 0, halation: 100 } },
  ] },
  { name: 'film_stock B/N 400 push +2', stack: [
    { effectId: 'film_stock', enabled: true, blendMode: 'normal', opacity: 1, params: { stock: 'bn400', intensity: 100, tiraggio: 2, grain: 0, halation: 0 } },
  ] },
  { name: 'film_stock Cine 800T pull -1', stack: [
    { effectId: 'film_stock', enabled: true, blendMode: 'normal', opacity: 1, params: { stock: 'cine800t', intensity: 100, tiraggio: -1, grain: 0, halation: 0 } },
  ] },
  { name: 'recolor preset amber', stack: [
    { effectId: 'recolor', enabled: true, blendMode: 'normal', opacity: 1, params: { colorMode: 'preset', preset: 'amber', mix: 80, brightness: 5, contrast: 1.2 } },
  ] },
  { name: 'recolor custom duotone', stack: [
    { effectId: 'recolor', enabled: true, blendMode: 'normal', opacity: 1, params: { colorMode: 'custom', customColor1: '#120a00', customColor2: '#00ffcc', mix: 100, brightness: 0, contrast: 1.0 } },
  ] },
  { name: 'recolor gradient sunset', stack: [
    { effectId: 'recolor', enabled: true, blendMode: 'normal', opacity: 1, params: { colorMode: 'gradient', gradientPreset: 'sunset', mix: 100, brightness: 0, contrast: 1.0 } },
  ] },
  { name: 'blur_optical gaussian', stack: [
    { effectId: 'blur_optical', enabled: true, blendMode: 'normal', opacity: 1, params: { blurRadius: 6, motionDistance: 0, motionAngle: 0, bokehAmount: 0, bokehThreshold: 200, grainIntensity: 0 } },
  ] },
  { name: 'blur_optical motion', stack: [
    { effectId: 'blur_optical', enabled: true, blendMode: 'normal', opacity: 1, params: { blurRadius: 0, motionDistance: 12, motionAngle: 45, bokehAmount: 0, bokehThreshold: 200, grainIntensity: 0 } },
  ] },
  { name: 'blur_optical bokeh', stack: [
    { effectId: 'blur_optical', enabled: true, blendMode: 'normal', opacity: 1, params: { blurRadius: 0, motionDistance: 0, motionAngle: 0, bokehAmount: 8, bokehThreshold: 190, grainIntensity: 0 } },
  ] },
  { name: 'dodge_burn (ellisse +1.5 stop)', stack: [
    { effectId: 'dodge_burn', enabled: true, blendMode: 'normal', opacity: 1, params: { stops: 1.5, shape: 'ellipse', invert: false, centerX: 40, centerY: 45, radiusX: 35, radiusY: 25, angle: 20, feather: 60 } },
  ] },
  { name: 'dodge_burn (lineare +1.5 stop)', stack: [
    { effectId: 'dodge_burn', enabled: true, blendMode: 'normal', opacity: 1, params: { stops: 1.5, shape: 'linear', invert: false, centerX: 50, centerY: 50, radiusX: 40, radiusY: 30, angle: 90, feather: 50 } },
  ] },
  { name: 'dodge_burn (ellisse invertita -1.5)', stack: [
    { effectId: 'dodge_burn', enabled: true, blendMode: 'normal', opacity: 1, params: { stops: -1.5, shape: 'ellipse', invert: true, centerX: 55, centerY: 50, radiusX: 30, radiusY: 30, angle: 0, feather: 40 } },
  ] },
  { name: 'development nominale (8s/20C/50)', stack: [
    { effectId: 'development', enabled: true, blendMode: 'normal', opacity: 1, params: { time: 8, temperature: 20, agitation: 50 } },
  ] },
  { name: 'development sovra (20s/22C/80)', stack: [
    { effectId: 'development', enabled: true, blendMode: 'normal', opacity: 1, params: { time: 20, temperature: 22, agitation: 80 } },
  ] },
  { name: 'development sotto (2s/18C/20)', stack: [
    { effectId: 'development', enabled: true, blendMode: 'normal', opacity: 1, params: { time: 2, temperature: 18, agitation: 20 } },
  ] },
  { name: 'print neutra (grado 2.5)', stack: [
    { effectId: 'print', enabled: true, blendMode: 'normal', opacity: 1, params: { grade: 2.5, exposure: 0, falloff: 0, softness: 0, paper: 'neutral' } },
  ] },
  { name: 'print grado 5 +1 stop', stack: [
    { effectId: 'print', enabled: true, blendMode: 'normal', opacity: 1, params: { grade: 5, exposure: 1, falloff: 30, softness: 0, paper: 'warm' } },
  ] },
  { name: 'print morbidezza 4px', stack: [
    { effectId: 'print', enabled: true, blendMode: 'normal', opacity: 1, params: { grade: 2.5, exposure: 0, falloff: 20, softness: 4, paper: 'neutral' } },
  ] },
];

async function timeBest(backend: 'canvas' | 'gpu', source: HTMLImageElement, stack: LayerSpec[], reps: number): Promise<{ ms: number; stats: RenderStats }> {
  const canvas = document.createElement('canvas');
  let best = Infinity, last!: RenderStats;
  for (let i = 0; i < reps; i++) {
    last = renderStack(canvas, { source, stack, dev: DEV_OFF, scale: 1, backend });
    best = Math.min(best, last.ms);
  }
  return { ms: best, stats: last };
}

export async function runParityTest(reportUrl = 'http://127.0.0.1:8777/report') {
  const report: any = { gpuAvailable: gpuAvailable(), ua: navigator.userAgent, size: '800x600', cases: [] };
  try {
    const w = 800, h = 600;
    const source = await makeSource(w, h);
    for (const c of CASES) {
      const cpu = await timeBest('canvas', source, c.stack, 2);
      const gpu = await timeBest('gpu', source, c.stack, 3);

      const cpuCanvas = document.createElement('canvas');
      renderStack(cpuCanvas, { source, stack: c.stack, dev: DEV_OFF, scale: 1, backend: 'canvas' });
      const gpuCanvas = document.createElement('canvas');
      renderStack(gpuCanvas, { source, stack: c.stack, dev: DEV_OFF, scale: 1, backend: 'gpu' });

      report.cases.push({
        name: c.name,
        cpuMs: +cpu.ms.toFixed(1),
        gpuMs: +gpu.ms.toFixed(1),
        speedup: gpu.ms > 0 ? +(cpu.ms / gpu.ms).toFixed(1) : null,
        backendUsed: gpu.stats.backend,
        diff: +meanAbsDiff(pixels(cpuCanvas), pixels(gpuCanvas)).toFixed(3),
      });
    }
    report.lastGpuError = lastGpuError();
    report.ok = true;
  } catch (e) {
    report.ok = false;
    report.error = String(e);
  }

  const el = document.getElementById('out');
  if (el) el.textContent = JSON.stringify(report, null, 2);  try {
    await fetch(reportUrl, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(report) });
  } catch {}
  return report;
}

// Auto-avvio.
runParityTest();
