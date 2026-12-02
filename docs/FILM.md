# Pipeline film — Vol.1

Modulo condiviso col Vol.2: **stesso file `src/render/film.ts` nei due repo**.
Non conosce né i preset né gli effetti: sa solo come non schiacciare le alte luci.

## Le tre cose che fa

| Pezzo | Perché |
|---|---|
| `createTarget(..., hdr)` | RGBA16F quando la GPU lo permette, altrimenti RGBA8. In 8 bit `1.0` è un muro: un effetto che **aggiunge** luce non ha spazio. |
| `zer0Finish()` | sRGB→lineare, esposizione, curva **ACES**, ritorno a sRGB, **dither** 4×4. Si applica UNA volta, alla fine. |
| `FilmPass` | passata pronta: texture finale → canvas, con esposizione/tonemap/dither. |

Default: `{ exposure: 1, tonemap: 'none', dither: 0.5 }` → **il look non cambia**, si guadagna solo il dither (banding).

## Come si accende

- **UI**: sezione `🎞 FILM (HDR)` negli Adjustments → ON/OFF + esposizione (0.3–2.0×).
- **Codice**: `renderStack(canvas, { ..., film: { exposure: 0.9, tonemap: 'aces' } })`.
- **Export**: l'opzione viene passata anche a export full-res e "fissa la stampa".

Con il film acceso la GPU viene usata **anche a stack vuoto**: la finitura esiste solo lì.

## Regola d'oro

> Nessun effetto deve clampare a 1.0 **prima** del tonemap.

Gli effetti adattati:

- `halation` — lavora in 0..1, soglia `u_threshold/255`, l'alone **si somma** senza `min(1.0, …)`.
- `film_stock` — il grading si applica alla parte 0..1, quello che sta sopra viene **portato avanti** (`sopra = max(base - 1, 0)`), alone senza cap, grana senza cap.

Gli altri effetti (`bleach_bypass`, `print`, `development`, …) sono ancora in dominio 8-bit: funzionano, ma non sfruttano il headroom.

## Verifica (misurata, non stimata)

| Prova | Risultato |
|---|---|
| Film OFF, CPU vs GPU vs GPU+passata | `147,4` / `10,0%` bianchi — **identici** (parità intatta) |
| Film ON, halation, ACES 0.6 | bianchi `10,0% → 0,0%`, alone con colore |
| Film ON, film_stock, ACES 0.6 | bianchi `5,3% → 0,0%` |

Banche: `film-photo.html?scale=0.32&exp=0.6&tomode=aces` (`&effect=film` per il film stock).

## Copie di sicurezza

Prima di toccare gli shader: `~/work/backups/backup.sh <repo> <file...>`
(copia datata in `~/work/backups/<stamp>/` + tag `backup/<stamp>`).
