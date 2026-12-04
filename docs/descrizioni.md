# Zer0lab Vol.1 — descrizioni degli effetti

Testi pronti per il sito e per l'interfaccia. Per ogni effetto: `breve` (una riga,
per le schede) e `lunga` (due-quattro frasi, per la pagina di dettaglio).
I nomi sono quelli del codice (`src/effects/*.ts`), così non si sbaglia riferimento.

🔴 = strumento da camera oscura (sempre disponibile, evidenziato nel selettore).

---

## Colore

### `recolor` — Motore colore e palette
**Breve:** Grading, palette esadecimali, mappe gradiente e duotone.
**Lunga:** Il controllo colore completo: esposizione, contrasto, saturazione, palette
personalizzate, mappe a gradiente e duotone. Serve quando l'immagine è giusta di
composizione ma sbagliata di colore. È l'effetto da mettere per primo nello stack:
tutto quello che viene dopo lavora su un colore già deciso.

### `bleach_bypass` 🔴 — Bleach bypass chimico
**Breve:** Controllo, desaturazione e ombre metalliche: il processo che trattiene l'argento.
**Lunga:** Simula il bleach bypass: l'argento non viene rimosso e l'immagine guadagna
contrasto, perde colore e prende ombre dense e metalliche. È il look da guerra, da
reportage duro, da ritratto sporco. Da usare con misura: sopra il 60% diventa
un manifesto, non una fotografia.

### `development` 🔴 — Sviluppo (tempo e temperatura)
**Breve:** Tempo, temperatura e agitazione: densità, contrasto e grana come in vasca.
**Lunga:** Lo sviluppo a tempo: 8 secondi a 20 °C con agitazione al 50% è il nominale,
e da lì si sale o si scende. Più tempo e più temperatura danno densità e contrasto,
meno danno un'immagine magra. È il modo per "sbagliare" uno sviluppo di proposito.

### `print` 🔴 — Stampa e ingranditore
**Breve:** Grado carta, esposizione a terzi di stop, caduta di luce, morbidezza della lente.
**Lunga:** La stampa ottica: grado della carta, esposizione a frazioni di stop, caduta
di luce ai bordi e morbidezza della lente. È l'ultimo passaggio, quello che decide
se l'immagine sembra stampata o solo sviluppata. Funziona meglio dopo un profilo
pellicola, non da sola.

### `film_stock` 🔴 — Profili pellicola
**Breve:** Quindici profili: negativo, diapositiva, scaduto, cross-process, bianco e nero.
**Lunga:** Colore, grana e halation in un solo strumento, con quindici profili che
hanno un carattere preciso: negativi caldi, diapositive contrastate, pellicole
scadute, cross-process, bianco e nero. Il tiraggio push/pull sposta il contrasto e
la grana insieme, come in laboratorio. È il punto di partenza di tutta la camera oscura.

### `dodge_burn` 🔴 — Dodge & Burn
**Breve:** Maschera ellittica o lineare per schiarire e scurire una zona.
**Lunga:** La maschera locale della camera oscura: un'ellisse morbida (o una sfumatura
lineare) per schiarire o scurire solo una parte dell'immagine. Stop a terzi, centro,
raggi, rotazione e sfumatura. Si trascina sul canvas, la rotella cambia la dimensione.
Serve a guidare l'occhio, non a correggere l'esposizione globale.

### `zone_grain` 🔴 — Grana per zone
**Breve:** Grana diversa su ombre, medi e alte luci, con rugosità regolabile.
**Lunga:** La grana non è uniforme: nelle ombre è più evidente, nelle alte luci quasi
sparisce. Qui si dosa per zona, con una rugosità che decide se il grano è fino o
grossolano. È il dettaglio che fa dire "pellicola" invece di "filtro".

### `halation` 🔴 — Halation cinematografica
**Breve:** Gli alti si espandono in un alone caldo, come sul negativo.
**Lunga:** Sul negativo la luce forte attraversa l'emulsione, rimbalza sul supporto e
torna indietro: nasce un alone rosso-arancio attorno alle alte luci. Qui si regolano
soglia, raggio, intensità e tinta. Con la finitura HDR l'alone conserva il colore
invece di diventare bianco piatto.

---

## Texture e materia

### `blur_optical` — Sfocatura ottica
**Breve:** Sfocatura gaussiana, motion blur, bokeh e grana in un solo strumento.
**Lunga:** Quattro cose che in fotografia vanno insieme: morbidezza gaussiana, mosso
direzionale, bokeh sulle alte luci e grana. Il bokeh non è uno sfocamento uniforme:
sono i punti di luce che si allargano in dischi. Da usare per staccare il soggetto
dallo sfondo, non per nascondere i dettagli.

### `glass` — Vetro e brina
**Breve:** Rifrazione, distorsione e vetro smerigliato.
**Lunga:** Simula il vetro fra la macchina e il soggetto: rifrazione, tessere di
distorsione e brina. Con poco effetto è una lastra, con molto è una finestra
appannata. Funziona bene sui controluce e sulle luci puntiformi.

### `scanline` — CRT e vignettatura
**Breve:** Righe di scansione, fosfori e vignettatura da tubo catodico.
**Lunga:** Il tubo catodico: linee orizzontali, alone dei fosfori e vignettatura
ottica. È un effetto leggero per natura: a intensità alta diventa un cartello
"retro", a intensità bassa è la memoria di un monitor.

### `halftone` — Retino CMYK
**Breve:** Il retino da stampa: punti regolari che ricostruiscono l'immagine.
**Lunga:** Il retino tipografico: l'immagine diventa una griglia di punti, con
frequenza e angolo regolabili. È la stampa di giornale, non un filtro a puntini.
Da guardare da vicino: la maglia deve restare regolare.

### `mosaic` — Mattoncini
**Breve:** L'immagine diventa un mosaico di mattoncini con rilievo e ombre laterali.
**Lunga:** Trasforma l'immagine in un mosaico di mattoncini: dimensione, rilievo,
borchie e profondità. Non è un pixelate: ogni mattoncino ha un lato in luce e uno
in ombra, quindi l'immagine resta leggibile anche da lontano.

### `paper_receipt` — Scontrino e carta velina
**Breve:** Carta termica, fotocopia e carte sottili con grana.
**Lunga:** Simula lo scontrino termico, la fotocopia sbiadita e le carte sottili:
stile carta, soglia di stampa e grana. Serve a togliere all'immagine l'aria di
schermo e darle quella di un documento passato di mano.

### `edge` — Bordi Sobel
**Breve:** Estrae i contorni con il gradiente di Sobel.
**Lunga:** Estrae solo i contorni, con il gradiente di Sobel. Non è un effetto
"bello": è uno strumento. Serve per costruire un'immagine di partenza da colorare,
per un look da stampa tecnica, o come base per gli altri effetti.

---

## Retro e stampa

### `dither` — Dither e diffusione d'errore
**Breve:** Bayer 2×2/4×4/8×8, Jarvis, Stucki, Atkinson e palette personalizzate.
**Lunga:** La riduzione a pochi colori fatta come si deve: matrici ordinate (Bayer)
o diffusione d'errore (Jarvis, Stucki, Atkinson) con palette a due o più tinte.
È il look da computer a 8 bit e da stampa a due inchiostri. Sbagliato di poco,
diventa rumore: la scala conta più della matrice.

### `ascii` — ASCII art
**Breve:** L'immagine diventa caratteri, con campionamento del colore e controllo tipografico.
**Lunga:** Converte l'immagine in caratteri: set di simboli, font, corpo, spaziatura e
interlinea, con il colore campionato dall'originale. A caratteri grandi è grafica, a
caratteri piccoli è texture. Il punto è la scelta del font, non la densità.

### `pixel_sort` — Pixel sorting
**Breve:** Colonne di pixel ordinate per luminanza: pioggia, glitch, materia che cola.
**Lunga:** Ordina i pixel di ogni colonna per luminanza oltre una soglia: il risultato
sono colature verticali, come pittura che scende. Soglia e direzione decidono se è
un difetto digitale o una materia organica.

### `glitch` — Glitch RGB
**Breve:** Separazione dei canali e tagli digitali.
**Lunga:** Separazione dei canali colore e tagli orizzontali: il difetto di trasmissione.
Meglio usato poco e in un punto solo: il glitch è un evento, non un tappeto.

### `spatial` — Rotture e deformazioni
**Breve:** Pinch, twist, rotture dicotomiche e spostamenti strutturali.
**Lunga:** Deforma la struttura: pizzicamento, torsione, rotture e spostamenti.
È l'effetto che rompe la griglia dell'immagine. Da usare quando la composizione è
troppo ordinata e serve un incidente controllato.

### `codetail` — CodeTail (generativo)
**Breve:** Texture procedurali: campi di flusso, automi cellulari, rumore.
**Lunga:** Un motore generativo: campi di flusso, automi cellulari e mixer di rumore
procedurale, con intensità, scala e tinta. Non parte da una foto: la trasforma in
materia calcolata. È il ponte verso il Vol.3.

---

## Ricette di fabbrica

### Cinematic Amber Sunset
**Breve:** Controluce caldo, alone ambrato, pelle morbida: il tramonto da film.
**Lunga:** Halation ambrata, colore spostato verso l'arancio, sfocatura leggera e
grana. È la ricetta per i controluce: il soggetto scuro contro una luce calda, con
gli alti che si allargano. Da usare su ritratti e scene controluce, non su interni piatti.

### Cyberpunk CRT Glitch
**Breve:** Neon, scanline e glitch: l'interfaccia di un monitor rotto.
**Lunga:** Recolor neon, scanline CRT, glitch RGB e una punta di distorsione. È la
ricetta più "grafica" del laboratorio: costruisce un'immagine da schermo, non da
fotografia. Funziona meglio su soggetti forti e su fondi scuri.

### Thermal Receipt Scan
**Breve:** Scontrino termico: bianco e nero, carta, grana.
**Lunga:** Soglia di stampa, carta termica e grana: l'immagine diventa un documento
di cassa. È la ricetta più concettuale: toglie il colore e restituisce un oggetto.
Da usare quando il contenuto conta più della forma.
