# AGENTS.md — Zer0lab Vol.1 (Camera oscura)

Istruzioni per agenti che lavorano in questo repo. Vale per qualsiasi modello
usato tramite OpenCode (e per gli altri strumenti che leggono `AGENTS.md`).

## Cos'è

App browser del **Vol.1**: laboratorio di effetti fotografici non distruttivi
con estetica camera oscura analogica. Il repo gemello `../zer0labv2` contiene
documenti, chat esportate, `zer0core` e il Vol.2 — non è il codice del Vol.1.

## Stack

- React 18 + TypeScript + Tailwind, Vite 5, pnpm.
- Motore: pipeline non distruttiva a layer su Canvas 2D (`src/engine.ts`).
- Percorso GPU WebGL con **parità** rispetto a Canvas2D (`src/render/`,
  `src/gpuparity.ts`).
- `dist/` è committato: se cambi il codice, rigeneralo.
- `fflate` è l'unica dipendenza extra oltre React/lucide: serve per lo ZIP del
  formato progetto v2 (`.z0lab`). Non aggiungerne altre per il formato.

## Comandi

```bash
pnpm install     # node_modules non è versionato
pnpm dev         # dev server (http://localhost:5173)
pnpm check       # tsc --noEmit
pnpm test        # Vitest: logica pura, preset, storia
pnpm test:e2e    # Playwright: flussi utente su Chromium
pnpm build       # build in dist/
pnpm preview     # anteprima build
```

I test automatici:
- **Vitest** (`pnpm test`) per logica pura, preset e storia.
- **Playwright** (`pnpm test:e2e`) per i flussi utente: boot, layer, undo/redo,
  autosave + reload, export/import `.z0lab`, fissaggio, lingua. Config in
  `playwright.config.ts` (avvia/riusa il dev server su `127.0.0.1:5173`).

I banchi di prova visivi/GPU restano pagine da aprire in un browser **vero**
(serve WebGL):

- `http://localhost:5173/gpu-test.html` — parità Canvas2D vs GPU
- `http://localhost:5173/film-test.html` — griglia Film Stock / grana / ritagli
- `http://localhost:5173/blur-test.html` — QA visiva di `blur_optical` e `recolor`
- `http://localhost:5173/isf-test.html` — previewer ISF drag & drop (compila i
  `.fs` a passata singola e genera i controlli dal JSON)

## Struttura

- `src/effects/` — un file per motore; registrazione in `effects/registry.ts`,
  tipi in `effects/types.ts`.
- `src/presets.ts` — preset di fabbrica, validati da `src/presets.test.ts`.
- `src/editorState.ts` — stato unico modificabile (`stack` + `dev`), reducer e
  storia undo/redo (`past` / `present` / `future`, merge 600 ms per gli slider).
- `src/projectStore.ts` — autosave progetto in IndexedDB (stato + immagine),
  ripristino al reload; `Nuovo` azzera anche il salvataggio.
- `src/isf.ts` — export ISF 2.0 (una o più passate, `PASSES`/`PASSINDEX`).
- `isf-test.html` — previewer ISF locale (drag & drop + controlli); gli E2E
  compilano tutti i 16 export GPU, inclusi i multi-passata.
- `src/engine.ts` — rendering dello stack e `GPU_EFFECTS` / `GPU_WORTH_IT`.
- `src/render/shaders.ts`, `src/render/ShaderSurface.ts` — shader GPU.
- `src/lib/scratch.ts` — pool di canvas riusabili; indici riservati (0 layer,
  1..8 effetti, 9 istogramma). Non trattenere le superfici tra frame.
- `src/lib/steganography.ts` — Darkroom Vault (LSB, richiede export PNG).
- `src/App.tsx` — UI principale. Il `MechanicalRoller` (selettore effetto, blend,
  formati) apre la lista in un portale `position: fixed`: dentro la sidebar
  verrebbe tagliata dall'overflow. Le modali si chiudono con Esc e click sullo
  sfondo. Drag & drop di un'immagine o di un `.z0lab` sulla finestra.
- `src/components/VideoDatamosh.tsx` — lab video.
- `e2e/` + `playwright.config.ts` — test end-to-end Playwright.
- `test_script.js` è un prototipo legacy, non fa parte della build.

## Convenzioni

- Commit in **italiano**, che spieghino causa ed effetto (non solo "fix").
- Ogni effetto con variante GPU deve mantenere la parità col Canvas2D e va
  verificato con `gpu-test.html`; la soglia usata finora è diff <= 0.06.
- I preset di fabbrica stanno in `src/presets.ts`: ogni parametro deve esistere
  nell'effetto e rientrare nei range. `pnpm test` lo verifica.
- Niente dipendenze nuove senza necessità reale.
- Telemetria/temporanei in `.scratch/` (ignorata da git).
- Immagini di test locali non vanno committate.
- **Mai** committare segreti, token o chiavi API.

## UI desktop

- Risoluzioni: anteprima al massimo **1600 px** sul lato lungo (`previewScale`);
  export e fissaggio a piena risoluzione fino a **4096 px** sul lato lungo
  (`MAX_CANVAS_SIDE` in `App.tsx`); oltre, l'export viene rifiutato. Il limite
  in `engine.ts` (16384) è solo la guardia dei canvas del browser.
- Preset ("Ricette"): pannello modale con miniature renderizzate sull'immagine
  corrente (`PresetThumb`), fabbrica + personali, salvataggio ed eliminazione
  dentro il pannello. La barra preset in sidebar è stata rimossa; l'header è
  una griglia 3x2 di bottoni.
- La versione mostrata nell'header viene da `package.json` via `__APP_VERSION__`
  (definito in `vite.config.ts`); in dev compare anche `DEV`.
- Preset personali: chip `★ nome` con `✕` per eliminarli (localStorage).
- Didascalia sopra il canvas: nome file e dimensioni dell'immagine.
- Rotella: sul canvas = zoom (25–300%), su uno slider = cambia il valore
  (Shift = passi fini), altrove = scorre la sidebar. `RangeInput`
  (`src/components/RangeInput.tsx`) usa un listener nativo non passivo, perché
  React registra `wheel` come passivo. Scorciatoie zoom: `+`, `-`, `0` (fit).
- I messaggi (toast) spariscono da soli dopo 5 s.

## i18n (IT / EN)

- Le stringhe UI stanno in `src/i18n.ts` (dizionari `it` / `en`, chiavi `ui.*`).
- Gli effetti usano `nameKey` / `descriptionKey`; i parametri e le `options`
  usano `labelKey`. `name` / `label` restano come fallback.
- Nel JSX: `t('chiave', { var })`; per gli effetti:
  `t(p.labelKey, undefined, p.label)`.
- Lingua: `useLang()` + `setLang()`; persistita in `localStorage`
  (`zer0lab_lang`), default da `navigator.language`.
- Aggiungere sempre **entrambe** le lingue (fallback: italiano).
- Tradotti anche `VideoDatamosh` e la guida; restano in inglese parecchie
  etichette dei parametri degli effetti (termini tecnici) e i nomi dei preset
  di fabbrica.

## Stato (2026-10-21)

- Versione: **0.9.1** (coerente col manifesto: Zer0lab non arriva a 1.0). Ultimo lavoro: passata di rifinitura UI — selettore
  effetto riparato (portale), modali con Esc/sfondo, drag & drop, preset
  eliminabili, versione da `package.json`, guida con istruzioni d'uso.
- 20 effetti nel registry; **16 su GPU**, 4 solo Canvas2D: `ascii`, `glitch`,
  `dither`, `pixel_sort`.
- Camera oscura: 7 effetti con flag `darkroom` (`film_stock`, `development`,
  `dodge_burn`, `halation`, `zone_grain`, `bleach_bypass`, `print`), sempre
  disponibili ed evidenziati con pallino/emoji rossa.
- `dodge_burn`: maschera ellittica o lineare (gradiente), con inversione;
  stop 1/3, centro, raggi/larghezza, rotazione, sfumatura; drag sul canvas e
  rotella. Canvas2D + GPU.
- `development`: tempo/temperatura/agitazione → densità, contrasto e grana;
  nominale 8 s · 20 °C · 50%, con hint over/under. Canvas2D + GPU.
- `print`: stampa ottica con grado carta, esposizione (1/3 stop), caduta di
  luce, morbidezza lente e carta (neutra/calda/fredda). Canvas2D + GPU.
- **ISF**: il bottone ISF esporta un `.fs` per tutti gli effetti GPU (inputImage
  + float/bool/long/color). Le multi-passata usano `PASSES`/`PASSINDEX` e i
  target `z0_p0`, `z0_p1`…; `u_img`/`u_src`/`u_aux` sono mappati per passata.
  `isf-test.html` è il previewer locale; gli E2E compilano tutti i 16 export in
  WebGL2 (inclusi film_stock, halation, print, blur_optical, edge).
- Fissaggio: cuoce stack + adjustments a piena risoluzione, svuota lo stack;
  irreversibile (in-session: per conservarlo va esportato).
- Undo/redo: snapshot dello stato unico; Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z / Ctrl+Y.
  Il fissaggio azzera la storia (confine voluto).
- Progetto: autosave in IndexedDB (immagine + stato) e export/import `.z0lab`
  dalla modale Progetto; indicatore "Salvato" nell'header. `Nuovo` richiede
  doppio click e azzera autosave e storia.
- `mosaic` (Lego Blocks Mosaic): `blockPct` è una percentuale del lato corto;
  `mode` ha due sole scelte (Media / Palette LEGO). La palette vive in
  `effects/blocks.ts` e lo shader la genera da lì (`LEGO_GLSL` in
  `render/shaders.ts`): non duplicarla. Niente modi sequenziali (errore
  diffuso) finché non servono davvero.
- `blur_optical`: gaussiana fino a **100 px**, `sigma = raggio` (come la
  `blur()` CSS). Sulla GPU il kernel è a passo adattivo (49 tap, ±3σ); sul
  Canvas2D il blur viene calcolato su un canvas con i bordi replicati, così non
  si scuriscono più gli angoli con raggi alti. Parità CPU/GPU: diff media
  0.003–0.005 fino a 100 px. Default 4 px, così aggiungendo l'effetto si vede.
- `ShaderSurface` supporta uno snapshot per passata (`auxFromPass` → `u_aux`),
  usato dal bokeh di `blur_optical`. I parametri `string` sono trattati come
  colori hex (`vec3`).
- Debiti chiusi: orfani rimossi, id/categorie allineati, s-curve corretta.
- Debiti aperti: parità GPU verificata a mano.
- **Selettore colore**: per ora i parametri colore usano campo hex + picker
  nativo. Un selettore vero (campioni fissi o palette) è rimandato; non
  aggiungere righe di swatch finché non si fa quello.
- **Bilanciamento rapido**: il click sull'istogramma applica valori fissi
  (Exposure +2, Contrast +15, Highlights -10, Shadows +10). Da implementare
  vero (percentili 0,5%/99,5% sull'immagine di partenza, non sul render finale),
  rimandato a dopo la beta.
- Preset di fabbrica riparati e coperti da `src/presets.test.ts`; CI GitHub
  Actions (`.github/workflows/ci.yml`) esegue check + test + build.
- Decisione video **chiusa** (20/10/2026): niente effetti video di nuovo tipo nel
  Vol.1; architettura video-ready; varianti video di effetti esistenti solo più
  avanti. Dettagli in `../zer0labv2/Zer0lab - Vol1 - Architettura (...).md` §9.
- Limite noto: il Video Datamosh è smear da feedback, non datamosh reale
  (decisione registrata nel Piano di Fattibilità: datamosh vero nel Vol.X).

## Documentazione

- `docs/manuale.it.md` e `docs/manuale.en.md`: manuale utente completo (stessa
  struttura nelle due lingue). Va aggiornato quando cambiano UI, effetti,
  scorciatoie o limiti: è la fonte per la guida e per il sito.
- Nel manuale è dichiarato che il bilanciamento rapido usa valori fissi.
- `docs/formati/z0.md`: specifica della famiglia `.z0` (recipe, project, pack,
  container, licenza dichiarativa, regole di import). Fonte di verità per gli
  scambi tra web, desktop e Vol.2: aggiornarla prima di cambiare i file.
- `docs/concorrenti/mondniles.md`: scheda verificata del concorrente principale
  (modello, prezzi, acquisizione SEO). Aggiornarla solo con dati verificati e
  datati; i ricavi non sono pubblici e non vanno inventati.

## Sito (landing)

- `site/` è un progetto Vite+React+Tailwind separato, con il suo
  `package.json`/lockfile e `site/vercel.json`. Su Vercel va creato un secondo
  progetto con **Root Directory = `site`**; l'app resta alla radice.
- Immagini in `site/public/shots/` generate dall'app in produzione
  (`.scratch/shots.mjs`), non mockup.

## Asset

- `public/demo_punk.jpg` (1600×1600): immagine demo dell'app, **© dell'autore
  del progetto** (paololuk), usata su autorizzazione. Non è stock: non
  sostituirla con materiale di terzi senza licenza scritta.
- Gli screenshot del sito (`site/public/shots/`) si rigenerano da
  `.scratch/shots.mjs` puntando al build di produzione, mai a mano.

## Deploy

- `vercel.json`: framework Vite, build `pnpm build`, output `dist`, install con
  lockfile. Il sito statico non ha backend; `dist/` è ~650 KB.
- `dist/test_ref.jpg` (5,7 MB) non era usato dall'app (solo da `film-test.html`
  in locale, che usa `public/test_ref.jpg`): rimosso dal repo.
- Il progetto si salva in IndexedDB **per origine**: su `*.vercel.app` si parte
  da zero, i dati di `localhost` non migrano.

## Ambiente di questa macchina

- La sandbox OpenCode (Flatpak) **non ha Node/npm/pnpm**: `pnpm dev/build`
  vanno lanciati dal terminale host, oppure va installato Node user-local.
- `gh` è in `~/.local/bin`; l'autenticazione vive fuori dal repo e non va
  copiata qui.
- Non fare `push` se non richiesto esplicitamente.

## Memoria esterna

Le conversazioni esportate stanno in `../zer0labv2/chat/` (Markdown + JSON
re-importabile). Strumenti: `../zer0labv2/strumenti/salva.sh` (export + push) e
`carica.sh` (pull + import). I documenti di progetto sono nella radice di
`../zer0labv2/`.
