import { EffectDefinition } from './types';

export const blocksEffect: EffectDefinition = {
  id: 'mosaic',
  name: 'Lego Blocks Mosaic',
  description: 'Transform images into 3D brick mosaics with raised studs and side shading.',
  category: 'texture',
  parameters: {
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
    // Dimensione relativa: la stessa immagine a risoluzioni diverse produce
    // lo stesso numero di mattoncini.
    const pct = Number(params.blockPct) || 2;
    const bevel = Math.min(100, Math.max(0, Number(params.bevel ?? 40))) / 100;
    const size = Math.max(4, Math.round(Math.min(width, height) * pct / 100));
    const showStuds = Boolean(params.studs);
    const depth = Number(params.depth) || 1.0;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, width, height);

    for (let y = 0; y < height; y += size) {
      for (let x = 0; x < width; x += size) {
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let dy = 0; dy < size && y + dy < height; dy++) {
          for (let dx = 0; dx < size && x + dx < width; dx++) {
            const idx = ((y + dy) * width + (x + dx)) * 4;
            rSum += data[idx];
            gSum += data[idx + 1];
            bSum += data[idx + 2];
            count++;
          }
        }
        if (count === 0) continue;
        const r = Math.round(rSum / count);
        const g = Math.round(gSum / count);
        const b = Math.round(bSum / count);

        // Corpo del mattoncino. Con bevel 0 i blocchi sono accostati e
        // piatti; alzando il valore la fuga e il rilievo crescono con il
        // mattoncino (non restano 1 px fissi).
        const inset = bevel > 0 ? 1 : 0;
        const bodyW = size - inset * 2;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x + inset, y + inset, bodyW, bodyW);

        if (bevel > 0 && bodyW > 2) {
          const bv = Math.min(Math.floor(bodyW / 2), Math.max(1, Math.round(size * bevel * 0.12)));
          const bx0 = x + inset;
          const by0 = y + inset;
          const light = 0.45 * bevel;
          const dark = 0.45 * bevel;

          // Luce in alto/sinistra, ombra in basso/destra.
          ctx.fillStyle = `rgba(255,255,255,${light})`;
          ctx.fillRect(bx0, by0, bodyW, bv);
          ctx.fillRect(bx0, by0, bv, bodyW);

          ctx.fillStyle = `rgba(0,0,0,${dark})`;
          ctx.fillRect(bx0, by0 + bodyW - bv, bodyW, bv);
          ctx.fillRect(bx0 + bodyW - bv, by0, bv, bodyW);
        }

        // Raised Stud
        if (showStuds && size >= 10) {
          const studRadius = (size * 0.3) * Math.min(1.5, Math.max(0.5, depth));
          const centerX = x + size / 2;
          const centerY = y + size / 2;

          // Stud base
          ctx.beginPath();
          ctx.arc(centerX, centerY, studRadius, 0, Math.PI * 2);
          const studR = Math.min(255, r + 25);
          const studG = Math.min(255, g + 25);
          const studB = Math.min(255, b + 25);
          ctx.fillStyle = `rgb(${studR}, ${studG}, ${studB})`;
          ctx.fill();

          // Stud highlight ring
          ctx.beginPath();
          ctx.arc(centerX - 1, centerY - 1, studRadius * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fill();
        }
      }
    }
  }
};
