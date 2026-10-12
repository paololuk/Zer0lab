# Zer0lab v1.1.5 — Creative Effects Lab

**Zer0lab** is a browser-based creative effects lab and modular image-processing workspace, inspired by Artkit, One Lab and Adam Fuhrer micro-tools, infused with the analog warmth and nostalgic aesthetic of **Boards of Canada**.

It is conceived as a precision digital darkroom: no toy widgets, only pure mathematical engines, organised as a **non-destructive effect stack**.

## Architecture & Tech Stack

- **Framework / UI:** React 18 + TypeScript + Tailwind CSS (dark analog theme, monospace accents, VHS aesthetic).
- **Build / tooling:** Vite 5, pnpm, PostCSS (a ready `dist/` build is committed).
- **Core engine:** HTML5 Canvas 2D + modular, non-destructive effect pipeline.
- **State management:** local React state for the effect stack and parameters; custom presets are persisted in `localStorage`.
- **Export:** lossless PNG or JPEG (with quality control) rendered directly from the canvas buffer.

## Non-Destructive Stack

Every effect behaves as an independent layer:

- reorder layers (move up / down);
- enable or bypass any layer at any time;
- per-layer **opacity**;
- mathematical **blend modes** (Normal, Multiply, Screen, Overlay, Color Dodge, Color Burn, …).

## Effect Registry (16 active engines)

1. **Advanced Color Engine & Palette Pro** — professional color grading, custom hex palettes, gradient maps, duotone mapping and fine color adjustments.
2. **Chemical Bleach Bypass** — silver-retention film look: high contrast, desaturated hues, crushed metallic shadows.
3. **CRT Scanlines & Vignette** — CRT tube simulation: horizontal scanlines, phosphor glow and optical vignette.
4. **ASCII ArtKit Studio** — ASCII conversion with edge detection, color sampling and full typographic control.
5. **CMYK Halftone Dots** — classic newspaper / print dot-screen frequency filter.
6. **RGB Glitch & Shift** — chromatic-aberration channel splitting and digital slice distortion.
7. **Sobel Edge Detection** — high-contrast structural outlines via Sobel gradient convolution.
8. **Dither Master Suite & Error Diffusion** — Bayer 2×2/4×4/8×8 ordered matrices, Jarvis / Stucki / Atkinson diffusion and custom duotone palettes.
9. **Lego Blocks Mosaic** — transforms the image into 3D brick mosaics with raised studs and side shading.
10. **Glassify Refraction & Frost** — light refraction, distortion and frosted-glass textures.
11. **Pro Optical Blur & Atmosphere Suite** — unified cinematic suite: Gaussian softness, directional motion blur, optical bokeh highlights and analog film grain.
12. **Spatial Breaks & Warps** — structural shifts, dichotomic breaks, pinch twists and spatial warps.
13. **Receipt & Thin Paper Scan** — thermal receipt paper, xerox scans and textured thin-paper overlays.
14. **Cinematic Film Halation & Glow** — analog film halation: bright highlights bleed soft red/orange organic glows.
15. **Luminance Pixel Sorting** — extremist vertical pixel-sorting waterfall cascading by luminance threshold.
16. **Zone-Based Film Grain** — independent stochastic silver-halide grain for shadows, midtones and highlights.

## Extra Features

- **Presets:** factory presets plus custom stacks saved and reloaded locally.
- **Darkroom Vault — LSB steganography:** embed or extract a secret into the pixels and verify its integrity (requires lossless PNG export).
- **Video Datamosh Lab (Vol. 1 Video):** dedicated video manipulation workspace.
- **Zoom & pan**, **safelight mode** and **histogram auto-balance**.

## Getting Started

```bash
pnpm install      # regenerate dependencies (node_modules is not versioned)
pnpm dev          # start the local dev server
pnpm build        # production build into dist/
pnpm preview      # preview the built output
```

## Version

Current master: **v1.1.5**.
