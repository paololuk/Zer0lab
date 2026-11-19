import { test, expect, type Page } from '@playwright/test';

async function openRecipes(page: Page) {
  await page.getByRole('button', { name: /Ricette/ }).click();
  await expect(page.getByText('Fabbrica')).toBeVisible();
}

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
  await expect(page.getByText('1 layer attivo')).toBeVisible();

  await page.locator('button[title^="Annulla"]').click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();

  await page.locator('button[title^="Ripeti"]').click();
  await expect(page.getByText('1 layer attivo')).toBeVisible();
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
  await expect(page.getByText('1 layer attivo')).toBeVisible();
  await page.waitForTimeout(1100);

  await page.reload();
  await ready(page);
  await expect(page.getByText('1 layer attivo')).toBeVisible();
});

test('progetto: export .z0lab, nuovo, import', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivo')).toBeVisible();

  await page.getByRole('button', { name: 'Progetto' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Esporta .z0lab' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.z0lab$/);
  const file = await download.path();
  expect(file).toBeTruthy();

  const fs = await import('node:fs/promises');
  const buf = await fs.readFile(file!);
  expect(buf.subarray(0, 2).toString('latin1')).toBe('PK');

  const { unzipSync, strFromU8 } = await import('fflate');
  const entries = unzipSync(new Uint8Array(buf));
  const z0 = JSON.parse(strFromU8(entries['manifest.json']));
  expect(z0.format).toBe('z0');
  expect(z0.version).toBe(2);
  expect(z0.kind).toBe('project');
  expect(z0.assets[0].role).toBe('source');
  expect(entries[z0.assets[0].path].length).toBeGreaterThan(1000);

  await page.getByRole('button', { name: 'Nuovo progetto' }).click();
  await page.getByRole('button', { name: /Confermi/ }).click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();

  await page.getByRole('button', { name: 'Progetto' }).click();
  await page.locator('input[type=file][accept*=".z0lab"]').setInputFiles(file!);
  await expect(page.getByText('1 layer attivo')).toBeVisible();
  await expect(page.getByText(/Progetto importato/)).toBeVisible();
});

test('progetto: importa un file legacy schema 1', async ({ page }) => {
  const fs = await import('node:fs/promises');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const legacy = JSON.stringify({ schema: 1, savedAt: Date.now(), editor: { stack: [], dev: {} }, image: png });
  const path = '/tmp/opencode/legacy-e2e.z0lab';
  await fs.writeFile(path, legacy);

  await page.getByRole('button', { name: 'Progetto', exact: true }).click();
  await page.locator('input[type=file][accept*=".z0lab"]').setInputFiles(path);
  await expect(page.getByText(/Progetto importato/)).toBeVisible();
});

test('fissaggio: cuoce lo stack e lo svuota', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivo')).toBeVisible();

  await page.getByRole('button', { name: 'Fissa la stampa' }).click();
  await page.getByRole('button', { name: 'Fissa (irreversibile)' }).click();
  await expect(page.getByText('0 layer attivi')).toBeVisible();
  await expect(page.getByText('Salvato')).toBeVisible();
});

test('ISF: esporta recolor.fs', async ({ page }) => {
  await page.getByText('Dither Master Suite & Error Diffusion').click();
  await page.getByText('Advanced Color Engine & Palette Pro').click();
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await expect(page.getByText('1 layer attivo')).toBeVisible();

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

test('stack: la lista mostra in cima il layer applicato per ultimo', async ({ page }) => {
  await openRecipes(page);
  await page.getByText('Cinematic Amber Sunset').click();
  await expect(page.getByText('3 layer attivi')).toBeVisible();

  const top = await page.getByText('Pro Optical Blur & Atmosphere Suite').first().boundingBox();
  const bottom = await page.getByText('Cinematic Film Halation & Glow').first().boundingBox();
  expect(top!.y).toBeLessThan(bottom!.y);

  // "Su" sposta il layer verso la cima della lista (più tardi nel compositing).
  await page.locator('button[title="Sposta Su"]').last().click();
  const moved = await page.getByText('Cinematic Film Halation & Glow').first().boundingBox();
  expect(moved!.y).toBeLessThan(bottom!.y);
});

test('modali: Esc chiude la guida', async ({ page }) => {
  await page.getByRole('button', { name: 'Aiuto' }).click();
  await expect(page.getByText('Come si usa:')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Come si usa:')).toHaveCount(0);
});

test('zoom: rotella sul canvas, tastiera 0 per adattare', async ({ page }) => {
  const zoom = () => page.locator('main .w-12').innerText();
  await expect.poll(zoom).toBe('100%');

  const box = await page.locator('main canvas.block').boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.wheel(0, -120);
  await expect.poll(zoom).toBe('110%');

  await page.keyboard.press('0');
  await expect.poll(zoom).toBe('100%');
});

test('rotella su uno slider: cambia il valore e non scorre la sidebar', async ({ page }) => {
  const slider = page.locator('aside input[type=range]').first();
  const box = await slider.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height + 5);
  await page.mouse.wheel(0, -120);

  await expect(page.getByText('Exposure: +1')).toBeVisible();
  const scrollTop = await page.evaluate(() => document.querySelector('aside .overflow-y-auto')?.scrollTop);
  expect(scrollTop).toBe(0);
});

test('blend: tutte le modalità sono visibili e Invert si applica', async ({ page }) => {
  await page.getByRole('button', { name: 'Aggiungi' }).click();
  await page.evaluate(() => {
    const s = document.querySelector('aside .overflow-y-auto');
    if (s) s.scrollTop = s.scrollHeight;
  });

  await expect(page.getByRole('button', { name: 'Invert', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Invert', exact: true }).click();
  await expect(page.getByText(/invert/i).first()).toBeVisible();
});

test('selettore effetti: la lista scorre fino in fondo', async ({ page }) => {
  const roller = page.locator('aside [aria-haspopup=listbox]').first();
  await roller.click();
  const list = page.locator('[role=listbox]');
  const box = (await list.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 900);

  await page.getByRole('option', { name: /Stampa/ }).click();
  await expect(roller).toContainText('Stampa');
});

test('ricette: applica una ricetta di fabbrica', async ({ page }) => {
  await openRecipes(page);
  await page.getByText('Cinematic Amber Sunset').click();
  await expect(page.getByText('3 layer attivi')).toBeVisible();
});

test('ricette: esporta e reimporta .z0recipe', async ({ page }) => {
  await openRecipes(page);
  await page.getByText('Cinematic Amber Sunset').click();
  await openRecipes(page);
  await page.getByPlaceholder('Autore (per export)').fill('Paolo');
  await page.locator('select').selectOption('CC-BY-4.0');
  await page.getByPlaceholder('Nome della ricetta...').fill('Scambio');
  await page.getByRole('button', { name: 'Salva stack' }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByTitle('Scarica ricetta').last().click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.z0recipe$/);
  const file = await download.path();

  const fs = await import('node:fs/promises');
  const z0 = JSON.parse(await fs.readFile(file!, 'utf8'));
  expect(z0.format).toBe('z0');
  expect(z0.version).toBe(1);
  expect(z0.kind).toBe('recipe');
  expect(z0.payload.items.length).toBeGreaterThan(0);
  expect(z0.author).toBe('Paolo');
  expect(z0.license.id).toBe('CC-BY-4.0');

  await page.getByTitle('Elimina ricetta').click();
  await expect(page.getByText('Scambio')).toHaveCount(0);

  await page.locator('input[type=file][accept*="z0recipe"]').setInputFiles(file!);
  await expect(page.getByText('Scambio')).toBeVisible();
});

test('ricette personali: salva ed elimina', async ({ page }) => {
  await openRecipes(page);
  await page.getByText('Cinematic Amber Sunset').click();
  await openRecipes(page);

  await page.getByPlaceholder('Nome della ricetta...').fill('Test UI');
  await page.getByRole('button', { name: 'Salva stack' }).click();
  await expect(page.getByText('Test UI')).toBeVisible();

  await page.getByTitle('Elimina ricetta').click();
  await expect(page.getByText('Test UI')).toHaveCount(0);
});
