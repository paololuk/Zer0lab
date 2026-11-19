# Zer0lab Vol.1 — Manual

> Version **0.9.1**. The Italian edition is in [manuale.it.md](manuale.it.md).

## 1. What it is

Zer0lab Vol.1 is a **digital darkroom** that runs in the browser: you apply photographic
effects in a non-destructive stack, start from ready-made recipes, and export at full
resolution. Nothing to install, no account.

It is not a one-shot filter: every effect is a layer you can reorder, bypass, blend and
remove. Nothing is baked into the image until you decide so.

## 2. First run

1. Open the app: a **demo image** (a punk portrait) is already loaded so you can try the effects.
2. To use your own photo: **Load** at the top, or **drop the file** onto the window.
3. Supported formats: JPG, PNG, WebP, GIF, BMP, AVIF, TIFF.
4. The project **saves itself** in the browser. The badge on top reads `Saved`.

You can also drop a `.z0lab` project to reopen it.

## 3. The interface

- **Left sidebar**: adjustments, layer stack, parameters, final actions.
- **Centre canvas**: the preview. Drag to pan, wheel to zoom.
- **Bottom bar**: file name, dimensions, zoom, fit, undo/redo, language.

Top row: `Vault`, `Recipes`, `Video`, `Help`, `Load`, `Project`.

## 4. Adjustments

They are applied **before** the stack:

| Control | What it does |
|---|---|
| Exposure / Brightness | lighten or darken |
| Contrast | increase or reduce tonal separation |
| Highlights / Shadows | recover highlights and shadows |
| Tone curve | linear, s-curve, matte, high-contrast |
| Rotation | 0°, 90°, 180°, 270° |
| Histogram | live RGB; clicking applies **quick balance** |
| ON / BYPASS | disables all adjustments without losing the values |

> **Quick balance** applies fixed values (Exposure +2, Contrast +15, Highlights −10,
> Shadows +10). It does not analyse the image: it is a shortcut, not an auto-tone.
> Real auto-tone is planned.

`Reset` returns all adjustments to zero.

## 5. Layer stack

Every added effect becomes a layer. The list shows **the layer applied last at the top**
(the one that covers the others).

- **Eye**: enable/disable the layer without removing it.
- **Arrows**: move the layer up or down in the composite.
- **Trash**: delete the layer.
- **Opacity** and **Blend mode** (Normal, Multiply, Screen, Overlay, Darken, Lighten,
  Color Dodge, Color Burn, Difference, Exclusion, Invert).
- **Random**: randomises the selected layer's parameters.

To add one: pick an effect in the selector and press **Add**.

## 6. Darkroom

Seven tools designed like darkroom work (marked with a red dot):

- **Development** — time, temperature, agitation → density, contrast, grain.
- **Print / Enlarger** — paper grade, exposure, light falloff, lens softness.
- **Dodge & Burn** — elliptical or linear mask, with invert and feather.
  With the mask active, drag on the canvas to move it and use the wheel for the radius.
- **Film Stock** — film emulation.
- **Halation** — red/amber glow around highlights.
- **Zone Grain** — separate grain for shadows, midtones and highlights.
- **Bleach Bypass** — metallic contrast, desaturated colours.

The rest of the effects (mosaic, ASCII, glitch, dither, pixel sort, optical blur…) is the
**creative lab**: useful, but separate from the photographic process.

## 7. Recipes

Recipes are pre-built stacks.

- **Recipes** at the top opens the panel with thumbnails: factory and personal.
- Click a card to apply it (Ctrl/Cmd+Z undoes).
- At the bottom of the panel: type a name and **Save stack** to create a personal recipe.
- On a personal card, **✕** deletes it.
- **Download recipe** (icon) saves a `.z0recipe` file: readable JSON with name and stack.
- **Import recipe** loads one or more `.z0recipe` files. If the name already exists a
  suffix is added (` (2)`); nothing is overwritten.
- A recipe can carry **author** and **license** (SPDX ids such as `CC-BY-4.0`). When the
  license requires attribution, applying the recipe shows a notice with author and license.
  It is a declaration: it blocks nothing.

## 8. Export and Fix

- **Export Full-Res Master**: the final file at full resolution (JPG or PNG).
  - limit: **4096 px** on the long side; beyond that the export is refused.
  - with a secret in the Vault, PNG is mandatory.
- **Fix the print**: bakes stack and adjustments into the image and empties the stack.
  **It is irreversible** and clears the history: export first if you want to keep the project.
- **Project**: export/import `.z0lab` (archive with image + stack + adjustments) and create a
  **New project** (double click to confirm, also clears autosave).
  `.z0lab` files created with older versions remain importable.

## 9. ISF export

With a layer selected, the **ISF** button exports its shader as a `.fs` file (ISF 2.0)
for Resolume, Synesthesia or TouchDesigner.

- works for every **GPU** effect;
- multi-pass effects use `PASSES`/`PASSINDEX` with `z0_p0…` targets;
- Canvas2D-only effects (ASCII, glitch, dither, pixel sort) cannot be exported.

## 10. Darkroom Vault

LSB steganography: hides text or a small file **inside the image pixels**.

1. `Vault` → type the secret (or load a `.md/.txt/.rtf`) → **Arm secret**.
2. Export as **PNG** (JPG destroys the data).
3. To read it back: open the PNG in the app → `Vault` → **Extract & verify LSB**.

Extraction works on the **source image**, not on the stack: if layers are active the
Vault warns you.

## 11. Video Lab

`Video` opens the video lab: load an MP4 and apply feedback *smear* plus RGB separation.
Honest note: it is **smear**, not real datamosh (that belongs to Vol.X).

## 12. Limits and performance

| Stage | Limit |
|---|---|
| Preview | **1600 px** on the long side (or the image resolution, if smaller) |
| Export / Fix | **4096 px** on the long side |
| Loading | no limit imposed; depends on browser memory |

The preview is rendered at reduced resolution to stay smooth; export **recomputes
everything** at full resolution. Zoom is a lens on the preview render: above 1600 px it
magnifies the preview, not the final pixels.

Rules of thumb:

- phone photo 4032×3024 (12 MP) → fine;
- full-frame 6000×4000 (24 MP) → resize to 4096 px before exporting.

## 13. Shortcuts

| Key / gesture | Action |
|---|---|
| Ctrl/Cmd + Z | Undo |
| Shift + Ctrl/Cmd + Z, Ctrl + Y | Redo |
| Wheel on the canvas | Zoom 25–300% |
| Wheel on a slider | Change the value (Shift = fine steps) |
| `+` / `-` / `0` | Zoom in / out / fit |
| Esc | Close the open dialog |
| Drag on the canvas | Pan the image |

## 14. Data and privacy

- Everything stays **in your browser**: IndexedDB for the project, `localStorage` for
  language and personal recipes.
- No account, no upload, no telemetry.
- If you clear site data you lose the saved project: export a `.z0lab` to keep it.
- In private browsing autosave may not work.

## 15. Troubleshooting

| Symptom | What to do |
|---|---|
| Black or empty canvas | reload; if it persists, export and reopen |
| Effects feel slow | close other tabs; optical blur and film stock are the heaviest stacks |
| Export refused | image is over 4096 px: resize it |
| "This effect has no exportable GPU shader" | ISF only works for GPU effects |
| Secret not extracted | you need the **PNG** exported from the Vault, not a JPG |

## 16. Status

Zer0lab **never reaches 1.0**: it is a choice, not a delay. This is `0.9.1`.
Things may be incomplete; what is declared to work does work.
