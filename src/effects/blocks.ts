import { EffectDefinition } from './types';

/** Palette "mattoncini" (sRGB). Usata dal modo palette e dal test di parità. */
export const LEGO_PALETTE: Array<[number, number, number]> = [
  [244, 244, 244], [5, 19, 29], [160, 165, 169], [108, 110, 104],
  [201, 26, 9], [114, 14, 15], [254, 138, 24], [242, 205, 55],
  [187, 233, 11], [35, 120, 65], [24, 70, 50], [75, 159, 74],
  [160, 188, 172], [0, 85, 191], [10, 52, 99], [90, 147, 219],
  [159, 195, 233], [54, 174, 191], [129, 0, 123], [146, 57, 120],
  [200, 112, 160], [228, 173, 200], [88, 42, 18], [53, 33, 0],
  [228, 205, 158], [149, 138, 115], [208, 145, 104], [137, 135, 136],
  [155, 154, 95], [169, 85, 0], [170, 125, 85], [7, 139, 201],
];

// Pesi percettivi (sqrt di 0.299/0.587/0.114): identici allo shader.
const WR = 0.547, WG = 0.766, WB = 0.338;

export function nearestLego(r: number, g: number, b: number): [number, number, number] {
  let best = Infinity;
  let out = LEGO_PALETTE[0];
  for (const c of LEGO_PALETTE) {
    const dr = (r - c[0]) * WR;
    const dg = (g - c[1]) * WG;
    const db = (b - c[2]) * WB;
    const d = dr * dr + dg * dg + db * db;
    if (d < best) { best = d; out = c; }
  }
  return out;
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export const blocksEffect: EffectDefinition = {
  id: 'mosaic',
  name: 'Lego Blocks Mosaic',
  description: 'Transform images into 3D brick mosaics with raised studs and side shading.',
  category: 'texture',
  parameters: {
    mode: {
      id: 'mode',
      label: 'Color Mode',
      type: 'select',
      default: 'mean',
      options: [
        { label: 'Mean (average)', value: 'mean' },
        { label: 'Center pixel', value: 'center' },
        { label: 'LEGO palette', value: 'lego' },
        { label: 'Error diffusion', value: 'error' },
      ],
    },
    blockPct: {
      id: 'blockPct',
      label: 'Brick Size (% of short side)',
      type: 'slider',
      min: 0.4,
      max: 8,
      step: 0.2,
      default: 2
    },
    bevel: {
      id: 'bevel',
      label: 'Bevel / Relief (%)',
      type: 'slider',
      min: 0,
      max: 100,
      step: 5,
      default: 40
    },
    studs: {
      id: 'studs',
      label: 'Show Raised Studs',
      type: 'boolean',
      default: false
    },
    depth: {
      id: 'depth',
      label: 'Stud Highlight Depth',
      type: 'slider',
      min: 0.2,
      max: 2.0,
      step: 0.1,
      default: 1.0,
      visibleWhen: { param: 'studs', equals: 'true' }
    }
  },
  apply: (ctx, width, height, params) => {
    const pct = Number(params.blockPct) || 2;
    const bevel = Math.min(100, Math.max(0, Number(params.bevel ?? 40))) / 100;
    const mode = String(params.mode ?? 'mean');
    const showStuds = Boolean(params.studs);
    const depth = Number(params.depth) || 1.0;

    // Dimensione relativa: la stessa immagine a risoluzioni diverse produce
    // lo stesso numero di mattoncini.
    const size = Math.max(4, Math.round(Math.min(width, height) * pct / 100));
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Media del blocco su una griglia 8x8, identica allo shader GPU.
    const stepB = Math.max(1, size / 8);
    const sampleBlock = (bx: number, by: number): [number, number, number] => {
      let rs = 0, gs = 0, bs = 0, n = 0;
      for (let cy = 0; cy < 8; cy++) {
        const yy = Math.floor(by + (cy + 0.5) * stepB);
        if (yy >= height) break;
        for (let cx = 0; cx < 8; cx++) {
          const xx = Math.floor(bx + (cx + 0.5) * stepB);
          if (xx >= width) break;
          const i = (yy * width + xx) * 4;
          rs += data[i]; gs += data[i + 1]; bs += data[i + 2];
          n++;
        }
      }
      if (n === 0) return [0, 0, 0];
      return [rs / n, gs / n, bs / n];
    };

    const paintTile = (x: number, y: number, r: number, g: number, b: number) => {
      const inset = bevel > 0 ? 1 : 0;
      const bodyW = size - inset * 2;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x + inset, y + inset, bodyW, bodyW);

      if (bevel > 0 && bodyW > 2) {
        const bv = Math.min(Math.floor(bodyW / 2), Math.max(1, Math.round(size * bevel * 0.12)));
        const bx0 = x + inset;
        const by0 = y + inset;
        const alpha = 0.45 * bevel;

        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fillRect(bx0, by0, bodyW, bv);
        ctx.fillRect(bx0, by0, bv, bodyW);

        ctx.fillStyle = `rgba(0,0,0,${alpha})`;
        ctx.fillRect(bx0, by0 + bodyW - bv, bodyW, bv);
        ctx.fillRect(bx0 + bodyW - bv, by0, bv, bodyW);
      }

      if (showStuds && size >= 10) {
        const studRadius = (size * 0.3) * Math.min(1.5, Math.max(0.5, depth));
        const centerX = x + size / 2;
        const centerY = y + size / 2;

        ctx.beginPath();
        ctx.arc(centerX, centerY, studRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${Math.min(255, r + 25)}, ${Math.min(255, g + 25)}, ${Math.min(255, b + 25)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(centerX - 1, centerY - 1, studRadius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fill();
      }
    };

    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, width, height);

    const cols = Math.ceil(width / size);
    const rows = Math.ceil(height / size);

    if (mode === 'error') {
      // Difusione dell'errore a livello di mattoncino, con quantizzazione
      // grossolana: è il modo che "dithera" il mosaico.
      const err = new Float32Array(cols * rows * 3);
      const q = (v: number) => Math.max(0, Math.min(255, Math.round(v / 32) * 32));

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = i * size;
          const y = j * size;
          const [mr, mg, mb] = sampleBlock(x, y);
          const k = (j * cols + i) * 3;

          const tr = Math.max(0, Math.min(255, mr + err[k]));
          const tg = Math.max(0, Math.min(255, mg + err[k + 1]));
          const tb = Math.max(0, Math.min(255, mb + err[k + 2]));

          const dr = q(tr), dg = q(tg), db = q(tb);
          paintTile(x, y, dr, dg, db);

          const er = tr - dr, eg = tg - dg, eb = tb - db;
          const add = (ii: number, jj: number, w: number) => {
            if (ii < 0 || ii >= cols || jj >= rows) return;
            const kk = (jj * cols + ii) * 3;
            err[kk] += er * w; err[kk + 1] += eg * w; err[kk + 2] += eb * w;
          };
          add(i + 1, j, 7 / 16);
          add(i - 1, j + 1, 3 / 16);
          add(i, j + 1, 5 / 16);
          add(i + 1, j + 1, 1 / 16);
        }
      }
      return;
    }

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * size;
        const y = j * size;

        let r: number, g: number, b: number;
        if (mode === 'center') {
          const px = Math.min(width - 1, Math.floor(x + size * 0.5));
          const py = Math.min(height - 1, Math.floor(y + size * 0.5));
          const idx = (py * width + px) * 4;
          r = data[idx]; g = data[idx + 1]; b = data[idx + 2];
        } else {
          const [mr, mg, mb] = sampleBlock(x, y);
          if (mode === 'lego') {
            [r, g, b] = nearestLego(mr, mg, mb);
          } else {
            r = clamp255(mr); g = clamp255(mg); b = clamp255(mb);
          }
        }
        paintTile(x, y, r, g, b);
      }
    }
  }
};
