// Pool di canvas riutilizzabili. Indici riservati:
//   0        → buffer del layer corrente (engine)
//   1..8     → uso interno degli effetti (halation, blur, bokeh...)
//   9        → campionamento istogramma
// Il pool è per-render e non va trattenuto tra frame.

export interface ScratchSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const pool: ScratchSurface[] = [];

export function getScratch(index: number, width: number, height: number): ScratchSurface {
  let s = pool[index];
  if (!s) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D non disponibile');
    s = { canvas, ctx };
    pool[index] = s;
  }
  // Ridimensionare un canvas ne resetta anche lo stato del contesto.
  if (s.canvas.width !== width || s.canvas.height !== height) {
    s.canvas.width = width;
    s.canvas.height = height;
  } else {
    // Riusando lo stesso canvas, lo stato va ripristinato a mano:
    // senza questo un `filter` o un composite lasciati da un altro effetto
    // si trascinano nel layer successivo.
    s.ctx.setTransform(1, 0, 0, 1, 0, 0);
    s.ctx.globalAlpha = 1;
    s.ctx.globalCompositeOperation = 'source-over';
    s.ctx.filter = 'none';
    s.ctx.clearRect(0, 0, width, height);
  }
  return s;
}

export function releaseScratch(): void {
  for (const s of pool) {
    s.canvas.width = 0;
    s.canvas.height = 0;
  }
  pool.length = 0;
}
