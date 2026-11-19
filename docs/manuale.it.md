# Zer0lab Vol.1 — Manuale

> Versione **0.9.1**. La versione inglese è in [manuale.en.md](manuale.en.md).

## 1. Cos'è

Zer0lab Vol.1 è una **camera oscura digitale** che gira nel browser: applichi effetti
fotografici in uno stack non distruttivo, parti da ricette pronte, esporti a piena
risoluzione. Non serve installare niente e non serve un account.

Non è un filtro usa-e-getta: ogni effetto è un livello che puoi riordinare, spegnere,
dosare e togliere. Nulla viene "cotto" nell'immagine finché non decidi tu.

## 2. Primo avvio

1. Apri l'app: trovi già un'**immagine demo** (un ritratto punk) per provare subito gli effetti.
2. Per lavorare su una tua foto: **Carica** in alto, oppure **trascina il file** nella finestra.
3. Formati accettati: JPG, PNG, WebP, GIF, BMP, AVIF, TIFF.
4. Il progetto si salva **da solo** nel browser. Il badge in alto dice `Salvato`.

Puoi anche trascinare un progetto `.z0lab` per riaprirlo.

## 3. L'interfaccia

- **Sidebar sinistra**: adjustments, stack dei layer, parametri, azioni finali.
- **Canvas centrale**: anteprima. Trascina per spostarti, rotella per lo zoom.
- **Barra in basso**: nome file, dimensioni, zoom, adatta, annulla/ripeti, lingua.

In alto: `Vault`, `Ricette`, `Video`, `Aiuto`, `Carica`, `Progetto`.

## 4. Adjustments

Si applicano **prima** dello stack:

| Controllo | Cosa fa |
|---|---|
| Exposure / Brightness | schiarisce o scurisce |
| Contrast | aumenta o riduce la separazione tonale |
| Highlights / Shadows | recupera luci e ombre |
| Curva Tonale | linear, s-curve, matte, high-contrast |
| Rotazione | 0°, 90°, 180°, 270° |
| Istogramma | RGB live; il click applica il **bilanciamento rapido** |
| ON / BYPASS | spegne tutti gli adjustments senza perdere i valori |

> Il **bilanciamento rapido** applica valori fissi (Exposure +2, Contrast +15,
> Highlights −10, Shadows +10). Non analizza l'immagine: è una scorciatoia, non un
> auto-tone. L'auto-tone vero è in programma.

`Reset` riporta gli adjustments a zero.

## 5. Stack dei layer

Ogni effetto aggiunto diventa un layer. La lista mostra **in cima il layer applicato per
ultimo** (quello che copre gli altri).

- **Occhio**: attiva/disattiva il layer senza toglierlo.
- **Frecce**: sposta il layer su o giù nella composizione.
- **Cestino**: elimina il layer.
- **Opacità** e **Metodo fusione** (Normal, Multiply, Screen, Overlay, Darken, Lighten,
  Color Dodge, Color Burn, Difference, Exclusion, Invert).
- **Random**: randomizza i parametri del layer selezionato.

Per aggiungere: scegli l'effetto nel selettore e premi **Aggiungi**.

## 6. Camera oscura

Sette strumenti pensati da fotografo (segnati con il pallino rosso):

- **Sviluppo** — tempo, temperatura, agitazione → densità, contrasto, grana.
- **Stampa / Ingranditore** — grado carta, esposizione, caduta di luce, morbidezza lente.
- **Dodge & Burn** — maschera ellittica o lineare, con inversione e sfumatura.
  Con la maschera attiva, trascina sul canvas per spostarla e usa la rotella per il raggio.
- **Film Stock** — emulazione pellicola.
- **Halation** — aloni rossi/ambra sulle alte luci.
- **Zone Grain** — grana separata per ombre, medi e luci.
- **Bleach Bypass** — contrasto metallico, colori desaturati.

Il resto degli effetti (mosaic, ASCII, glitch, dither, pixel sort, blur ottico…) è il
**laboratorio creativo**: utile, ma separato dal processo fotografico.

## 7. Ricette

Le ricette sono stack già composti.

- **Ricette** in alto apre il pannello con le miniature: fabbrica e personali.
- Click su una card = applica la ricetta (puoi annullare con Ctrl/Cmd+Z).
- In basso nel pannello: scrivi un nome e **Salva stack** per creare una ricetta personale.
- Sulla card personale, la **✕** elimina la ricetta.
- **Scarica ricetta** (icona) salva un file `.z0recipe`: JSON leggibile con nome e stack.
- **Importa ricetta** ricarica uno o più `.z0recipe`. Se il nome esiste già viene
  aggiunto un suffisso (` (2)`), nulla viene sovrascritto.
- Ogni ricetta può portare **autore** e **licenza** (identificatori SPDX tipo `CC-BY-4.0`).
  Se la licenza richiede attribuzione, applicando la ricetta compare un avviso con
  autore e licenza. È una dichiarazione: non blocca nulla.

## 8. Export e Fissa

- **Esporta Immagine Master**: file finale a piena risoluzione (JPG o PNG).
  - limite: **4096 px** sul lato lungo; oltre, l'export viene rifiutato.
  - con un segreto nel Vault il PNG è obbligatorio.
- **Fissa la stampa**: cuoce stack e adjustments nell'immagine e svuota lo stack.
  **È irreversibile** e azzera la cronologia: esporta prima se vuoi conservare il progetto.
- **Progetto**: esporta/importa `.z0lab` (archivio con immagine + stack + regolazioni) e crea un
  **Nuovo progetto** (doppio click per conferma, azzera anche il salvataggio automatico).
  I file `.z0lab` creati con versioni precedenti restano importabili.

## 9. Export ISF

Con un layer selezionato, il bottone **ISF** esporta il suo shader come file `.fs`
(ISF 2.0) per Resolume, Synesthesia, TouchDesigner.

- funziona per tutti gli effetti **GPU**;
- le multi-passata usano `PASSES`/`PASSINDEX` e target `z0_p0…`;
- l'effetto su Canvas2D (ASCII, glitch, dither, pixel sort) non è esportabile.

## 10. Darkroom Vault

Steganografia LSB: nasconde testo o un file piccolo **nei pixel** dell'immagine.

1. `Vault` → scrivi il segreto (o carica un `.md/.txt/.rtf`) → **Arma Segreto**.
2. Esporta in **PNG** (il JPG distrugge i dati).
3. Per rileggerlo: apri il PNG nell'app → `Vault` → **Estrai & Verifica LSB**.

L'estrazione lavora sull'**immagine di partenza**, non sullo stack: se hai layer attivi,
il Vault avvisa.

## 11. Video Lab

`Video` apre il laboratorio video: carica un MP4 e applica *smear* da feedback e
separazione RGB. Nota onesta: è uno **smear**, non un datamosh vero (quello è nel Vol.X).

## 12. Limiti e prestazioni

| Fase | Limite |
|---|---|
| Anteprima | **1600 px** sul lato lungo (o la risoluzione dell'immagine, se più piccola) |
| Export / Fissa | **4096 px** sul lato lungo |
| Caricamento | nessun limite imposto; dipende dalla memoria del browser |

L'anteprima è calcolata a risoluzione ridotta per restare fluida; l'export **ricalcola
tutto** a piena risoluzione. Lo zoom è una lente sul render di anteprima: sopra i 1600 px
ingrandisce l'anteprima, non i pixel finali.

Consigli:

- foto da telefono 4032×3024 (12 MP) → ok;
- full-frame 6000×4000 (24 MP) → ridimensionala a 4096 px prima di esportare.

## 13. Scorciatoie

| Tasto / gesto | Azione |
|---|---|
| Ctrl/Cmd + Z | Annulla |
| Shift + Ctrl/Cmd + Z, Ctrl + Y | Ripeti |
| Rotella sul canvas | Zoom 25–300% |
| Rotella su uno slider | Cambia il valore (Shift = passi fini) |
| `+` / `-` / `0` | Zoom avanti / indietro / adatta |
| Esc | Chiude la finestra aperta |
| Trascina sul canvas | Sposta l'immagine |

## 14. Dati e privacy

- Tutto resta **nel tuo browser**: IndexedDB per il progetto, `localStorage` per lingua e
  ricette personali.
- Nessun account, nessun upload, nessuna telemetria.
- Se cancelli i dati del sito, perdi il progetto salvato: esporta un `.z0lab` per tenerlo.
- In navigazione privata il salvataggio automatico può non funzionare.

## 15. Problemi comuni

| Sintomo | Cosa fare |
|---|---|
| Canvas nero o vuoto | ricarica; se persiste, il filesystem del browser è in errore: esporta e riapri |
| Effetti lenti | chiudi altri tab; gli stack con blur ottico e film stock sono i più pesanti |
| Export rifiutato | immagine oltre 4096 px: ridimensionala |
| "Questo effetto non ha uno shader GPU esportabile" | ISF è disponibile solo per gli effetti GPU |
| Segreto non estratto | serve il **PNG** originale esportato dal Vault, non un JPG |

## 16. Stato

Zer0lab **non arriva a 1.0**: è una scelta, non un ritardo. Questa è la `0.9.1`.
Le cose possono essere incomplete; quello che è dichiarato funziona.
