import { test, expect, type Page } from '@playwright/test';

async function ready(page: Page) {
  await page.waitForFunction(() => {
    const c = document.querySelector('main canvas.block') as HTMLCanvasElement | null;
    return !!c && c.width > 10 && c.height > 10;
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('zer0lab_lang', 'it');
  });
  await page.goto('/');
  await ready(page);
});

test('boot: UI principale e canvas', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Progetto' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Carica' })).toBeVisible();
  await expect(page.getByText('Stack dei Layer Non-Destruttivi')).toBeVisible();
  await expect(page.locator('main canvas.block')).toBeVisible();
});

test('aggiungi layer + undo/redo', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();

  await page.locator('button[title^="Annulla"]').click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();

  await page.locator('button[title^="Ripeti"]').click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();
});

test('slider exposure + undo', async ({ page }) => {
  const exposure = page.locator('aside input[type=range]').first();
  await exposure.focus();
  await exposure.press('ArrowRight');
  await expect(page.getByText('Exposure: +1')).toBeVisible();

  await page.locator('button[title^="Annulla"]').click();
  await expect(page.getByText('Exposure: 0')).toBeVisible();
});

test('autosave: il layer sopravvive al reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();
  await page.waitForTimeout(1100);

  await page.reload();
  await ready(page);
  await expect(page.getByText('1 layer attivi')).toBeVisible();
});

test('progetto: export .z0lab, nuovo, import', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();

  await page.getByRole('button', { name: 'Progetto' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Esporta .z0lab' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.z0lab$/);
  const file = await download.path();
  expect(file).toBeTruthy();

  await page.getByRole('button', { name: 'Nuovo progetto' }).click();
  await page.getByRole('button', { name: /Confermi/ }).click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();

  await page.getByRole('button', { name: 'Progetto' }).click();
  await page.locator('input[type=file][accept*=".z0lab"]').setInputFiles(file!);
  await expect(page.getByText('1 layer attivi')).toBeVisible();
  await expect(page.getByText(/Progetto importato/)).toBeVisible();
});

test('fissaggio: cuoce lo stack e lo svuota', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();

  await page.getByRole('button', { name: 'Fissa la stampa' }).click();
  await page.getByRole('button', { name: 'Fissa (irreversibile)' }).click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();
  await expect(page.getByText('Salvato')).toBeVisible();
});

test('ISF: esporta recolor.fs', async ({ page }) => {
  await page.getByText('Dither Master Suite & Error Diffusion').click();
  await page.getByText('Advanced Color Engine & Palette Pro').click();
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivi')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'ISF', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('recolor.fs');

  const file = await download.path();
  const fs = await import('node:fs/promises');
  const text = await fs.readFile(file!, 'utf8');
  expect(text).toContain('"ISFVSN": "2.0"');
  expect(text).toContain('IMG_NORM_PIXEL(inputImage');
  expect(text).not.toMatch(/\bu_/);
});

test('lingua: IT/EN', async ({ page }) => {
  await page.getByRole('button', { name: 'IT', exact: true }).click();
  await expect(page.getByText('Non-Destructive Layer Stack')).toBeVisible();

  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByText('Stack dei Layer Non-Destruttivi')).toBeVisible();
});
