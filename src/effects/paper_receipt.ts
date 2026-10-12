import { EffectDefinition } from './types';

export const paperReceiptEffect: EffectDefinition = {
  id: 'paper_receipt',
  name: 'Receipt & Thin Paper Scan',
  description: 'Simulates thermal receipt paper, xerox scans, and textured thin paper overlays.',
  category: 'generate',
  parameters: {
    paperStyle: {
      id: 'paperStyle',
      label: 'Stile Carta',
      type: 'select',
      default: 'receipt',
      options: [
        { label: 'Scontrino Termico (Receipt)', value: 'receipt' },
        { label: 'Carta Veline Sottile (Thin Paper)', value: 'thin_paper' },
        { label: 'Scansione Xerox (Xerox Scan)', value: 'scan' }
      ]
    },
    threshold: {
      id: 'threshold',
      label: 'Soglia Contrasto / Inchiostro',
      type: 'slider',
      min: 50,
      max: 220,
      step: 1,
      default: 130
    },
    grain: {
      id: 'grain',
      label: 'Granulosità Carta',
      type: 'slider',
      min: 0,
      max: 50,
      step: 1,
      default: 15
    }
  },
  apply: (ctx, width, height, params) => {
    const style = params.paperStyle || 'receipt';
    const thresh = Number(params.threshold ?? 130);
    const grain = Number(params.grain ?? 15);

    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];

        // Convert to grayscale
        let gray = 0.299 * r + 0.587 * g + 0.114 * b;

        // Add paper texture / grain noise
        const noiseVal = (Math.random() - 0.5) * grain * 2;
        gray += noiseVal;

        if (style === 'receipt') {
          // Thermal receipt dither/threshold effect with vertical scan lines
          const scanLine = (y % 2 === 0) ? 5 : -5;
          gray += scanLine;
          gray = gray < thresh ? 0 : 255;
          // Slight warm tint for thermal paper
          d[i] = Math.min(255, gray + 15);
          d[i + 1] = Math.min(255, gray + 10);
          d[i + 2] = Math.max(0, gray - 10);
        } else if (style === 'thin_paper') {
          // Translucent thin paper (keeps shadows, lifts highlights)
          gray = gray * 0.8 + 50;
          d[i] = Math.min(255, gray + 20);
          d[i + 1] = Math.min(255, gray + 15);
          d[i + 2] = Math.min(255, gray + 5);
        } else {
          // Xerox scan contrast boost
          gray = gray < thresh ? Math.max(0, gray - 30) : Math.min(255, gray + 30);
          d[i] = gray;
          d[i + 1] = gray;
          d[i + 2] = gray;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
