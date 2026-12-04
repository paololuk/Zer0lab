// ---------------------------------------------------------------------------
// film-photo — il modulo film applicato a una FOTO vera, nel motore del Vol.1.
// Tre pannelli: Canvas2D (riferimento), GPU storica, GPU + film (ACES).
// ---------------------------------------------------------------------------
import { renderStack, type LayerSpec } from './engine';

const qs = new URLSearchParams(location.search);
const SCALE = Number(qs.get('scale') ?? 0.35);
const EXP = Number(qs.get('exp') ?? 0.9);
const TOMODE = (qs.get('tomode') ?? 'aces') as 'none' | 'aces';
const DITH = Number(qs.get('dither') ?? 0.5);

const DEV = { enabled: true, exposure: 0, contrast: 0, brightness: 0, highlights: 0, shadows: 0, rotation: 0, curve: 'linear' };

const EFFECT = qs.get('effect') ?? 'halation';
const stack: LayerSpec[] = [
  EFFECT === 'film'
    ? {
        effectId: 'film_stock', enabled: true, blendMode: 'normal', opacity: 1,
        params: { stock: 'ambra400', intensity: 100, grain: 100, halation: 150, tiraggio: 0 },
      }
    : {
        effectId: 'halation', enabled: true, blendMode: 'screen', opacity: 1,
        params: { threshold: 200, radius: 14, intensity: 1.6, tint: 'classic' },
      },
];

function panel(title: string, sub: string): { canvas: HTMLCanvasElement; box: HTMLElement } {
  const box = document.createElement('div');
  box.className = 'panel';
  const h = document.createElement('div');
  h.className = 'cap';
  h.innerHTML = `<b>${title}</b><span>${sub}</span>`;
  const canvas = document.createElement('canvas');
  box.appendChild(h);
  box.appendChild(canvas);
  document.getElementById('sheet')!.appendChild(box);
  return { canvas, box };
}

async function main() {
  const out = document.getElementById('out')!;
  const img = new Image();
  img.src = '/demo_punk.jpg';
  await img.decode();

  const results: string[] = [];

  // 1) riferimento CPU
  {
    const p = panel('Canvas2D', 'riferimento (senza headroom)');
    const st = renderStack(p.canvas, { source: img, stack, backend: 'canvas', scale: SCALE, dev: DEV } as any);
    results.push(`cpu ${st.width}x${st.height}`);
  }

  // 2) GPU storica
  {
    const p = panel('GPU', 'post storico');
    renderStack(p.canvas, {
      source: img, stack, backend: 'gpu', scale: SCALE, dev: DEV,
      film: { exposure: 1, tonemap: 'none', dither: 0 },
    } as any);
    results.push('gpu legacy');
  }

  // 3) GPU + film
  {
    const p = panel('GPU + film', `${TOMODE} · esposizione ${EXP} · dither ${DITH}`);
    renderStack(p.canvas, {
      source: img, stack, backend: 'gpu', scale: SCALE, dev: DEV,
      film: { exposure: EXP, tonemap: TOMODE, dither: DITH },
    } as any);
    results.push('gpu film');
  }

  // misura: luminanza media e % di pixel quasi bianchi per pannello
  const stats: string[] = [];
  document.querySelectorAll('.panel canvas').forEach((c, i) => {
    const cv = c as HTMLCanvasElement;
    const ctx = cv.getContext('2d')!;
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let sum = 0, white = 0;
    for (let k = 0; k < d.length; k += 4) {
      const l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
      sum += l; if (l > 245) white++;
    }
    stats.push(`#${i} lum ${(sum / (d.length / 4)).toFixed(1)} bianchi ${(100 * white / (d.length / 4)).toFixed(1)}%`);
  });
  out.textContent = 'ok · ' + stats.join(' · ');
  (window as any).__filmDone = { ok: true, results };
}

main().catch((e) => {
  document.getElementById('out')!.textContent = 'ERRORE: ' + String(e);
  (window as any).__filmDone = { ok: false, error: String(e) };
});
