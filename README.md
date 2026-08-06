# Zer0lab Technical MVP — Creative Effects Lab

**Zer0lab** is a browser-based creative effects lab and modular image processing workspace inspired by Artkit, One Lab, and Adam Fuhrer micro-tools, infused with the analog warmth and nostalgic aesthetic of **Boards of Canada**.

## Architecture & Tech Stack

- **Framework / UI:** React 18 + Tailwind CSS (dark analog theme, monospace accents, VHS aesthetic).
- **Core Engine:** HTML5 Canvas 2D + Modular Effect Pipeline.
- **State Management:** Local React state for parameters, effect stack, and presets.
- **Export:** High-resolution PNG export directly from canvas buffer.

## Effect Registry

1. **ReColor:** Color tinting, hue rotation, saturation, and duotone mapping (amber/sepia/cyan analog palettes).
2. **Scanline:** CRT scanlines, vertical flicker, vignette darkening, and TV phosphor glow.
3. **ASCII:** Custom character density mapping (` .:-=+*#%@`), font scaling, brightness thresholds, and matrix phosphor tint.
4. **Halftone:** CMYK-style dot pattern frequency, rotation angle, and dot sizing.
5. **Glitch:** RGB chromatic aberration channel splitting, horizontal slice noise displacement, and block artifacts.
