import { test, expect } from '@playwright/test';
import { buildIsfEffect } from '../src/isf';
import { effectsRegistry } from '../src/effects/registry';
import { GPU_EFFECTS } from '../src/render/shaders';

const singlePass = Object.keys(GPU_EFFECTS).filter(
  (id) => GPU_EFFECTS[id].passes.length === 1 && GPU_EFFECTS[id].auxFromPass === undefined,
);

test('isf preview: compila tutti gli export a passata singola', async ({ page }) => {
  await page.goto('/isf-test.html');
  await expect(page.locator('#status')).toContainText('Caricato');

  for (const id of singlePass) {
    const isf = buildIsfEffect(effectsRegistry[id], GPU_EFFECTS[id]);
    expect(isf, `export ISF mancante per ${id}`).toBeTruthy();

    await page.setInputFiles('#isf-file', {
      name: `${id}.fs`,
      mimeType: 'text/plain',
      buffer: Buffer.from(isf!),
    });

    await expect(page.locator('#status')).toContainText(`${id}.fs`);
    await expect(page.locator('#err')).toHaveText('');
  }

  await expect(page.locator('#controls input[type=range]').first()).toBeVisible();

  const px = await page.locator('#canvas').evaluate((c: HTMLCanvasElement) => {
    const gl = c.getContext('webgl2');
    if (!gl) return null;
    const p = new Uint8Array(4);
    gl.readPixels(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
    return Array.from(p);
  });
  expect(px).not.toBeNull();
  expect(px!.some((v) => v > 0)).toBe(true);
});
