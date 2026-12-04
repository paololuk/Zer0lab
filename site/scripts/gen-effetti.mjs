// Genera le pagine statiche degli effetti (SEO) dentro dist/.
// Una pagina per effetto + indice + sitemap + robots.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://zer0lab-site.vercel.app';
const effetti = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'effetti.json'), 'utf8'));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#0c0a09;color:#e7e5e4;font:15px/1.65 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
a{color:inherit}
.wrap{max-width:900px;margin:0 auto;padding:0 24px}
header.site{border-bottom:1px solid #292524;position:sticky;top:0;background:rgba(12,10,9,.92);backdrop-filter:blur(6px);z-index:10}
header.site .wrap{display:flex;align-items:center;justify-content:space-between;padding-top:12px;padding-bottom:12px}
.logo{display:flex;align-items:center;gap:8px;font-weight:800;letter-spacing:.18em;font-size:13px;text-decoration:none}
.dot{width:9px;height:9px;border-radius:50%;background:#f59e0b}
.vol{font-size:10px;border:1px solid #44403c;color:#f59e0b;padding:1px 6px;border-radius:3px;letter-spacing:.1em}
nav a{font-size:12px;color:#a8a29e;text-decoration:none;margin-left:18px}
nav a:hover{color:#fbbf24}
.cta{background:#f59e0b;color:#0c0a09;font-weight:700;padding:7px 12px;border-radius:5px;text-decoration:none;font-size:12px}
main{padding:48px 0 72px}
.crumbs{font-size:11px;color:#78716c;letter-spacing:.08em;text-transform:uppercase}
.crumbs a{text-decoration:none;color:#78716c}
.crumbs a:hover{color:#fbbf24}
h1{font-size:clamp(30px,5vw,44px);line-height:1.05;letter-spacing:-.02em;margin:14px 0 10px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 26px}
.chip{font-size:10px;letter-spacing:.14em;text-transform:uppercase;border:1px solid #44403c;color:#a8a29e;padding:3px 8px;border-radius:4px}
.chip.dark{color:#fca5a5;border-color:#7f1d1d}
.lead{font-size:19px;color:#d6d3d1;margin:0 0 18px;max-width:60ch}
.body{color:#a8a29e;max-width:66ch}
.body p{margin:0 0 14px}
.rule{height:1px;background:linear-gradient(90deg,#f59e0b55,transparent);margin:34px 0}
.confronto{display:grid;grid-template-columns:1fr;gap:12px;margin:8px 0 30px}
@media(min-width:640px){.confronto{grid-template-columns:1fr 1fr}}
.confronto figure{margin:0;border:1px solid #292524;border-radius:8px;overflow:hidden;background:#141210}
.confronto img{display:block;width:100%;height:auto;aspect-ratio:1/1;object-fit:cover}
.confronto figcaption{padding:7px 10px;font-size:11px;color:#78716c;border-top:1px solid #292524}
.mini{display:block;width:100%;height:150px;object-fit:cover;border-bottom:1px solid #292524}
h2{font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#78716c;font-weight:700;margin:0 0 14px}
.grid{display:grid;gap:10px}
@media(min-width:640px){.grid.two{grid-template-columns:1fr 1fr}.grid.three{grid-template-columns:1fr 1fr 1fr}}
.card{border:1px solid #292524;border-radius:8px;padding:14px 16px;text-decoration:none;background:#171412;display:block}
.card:hover{border-color:#f59e0b88}
.card b{display:block;font-size:14px;color:#e7e5e4;margin-top:10px}
.card span{display:block;font-size:12px;color:#78716c;margin-top:3px}
.cam{color:#f87171;font-style:normal;font-size:11px}
.tutte{font-size:12px;color:#a8a29e;text-decoration:none;border-bottom:1px solid #44403c}
.tutte:hover{color:#fbbf24}
footer{border-top:1px solid #292524;padding:26px 0;font-size:11px;color:#78716c}
footer .wrap{display:flex;gap:16px;flex-wrap:wrap;justify-content:space-between}
`;

function page({ title, desc, canonical, body, ogImage }) {
  return `<!doctype html><html lang="it"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Zer0lab">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}"><meta property="og:image" content="${ogImage ?? SITE + '/og.jpg'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg">
<style>${CSS}</style>
</head><body>
<header class="site"><div class="wrap">
  <a class="logo" href="/"><span class="dot"></span>ZER0LAB<span class="vol">VOL.1</span></a>
  <nav><a href="/">Home</a><a href="/effetti/">Effetti</a><a class="cta" href="https://zer0lab.vercel.app/">Apri la demo</a></nav>
</div></header>
<main><div class="wrap">${body}</div></main>
<footer><div class="wrap"><span>Zer0lab Vol.1 — camera oscura digitale</span><span><a href="/">Home</a> · <a href="/effetti/">Tutti gli effetti</a></span></div></footer>
</body></html>`;
}

const byCat = new Map();
for (const e of effetti) {
  if (!byCat.has(e.categoria)) byCat.set(e.categoria, []);
  byCat.get(e.categoria).push(e);
}

// --- pagine dei singoli effetti ---
for (const e of effetti) {
  const url = `${SITE}/effetti/${e.id}/`;
  const altri = (byCat.get(e.categoria) || []).filter((x) => x.id !== e.id).slice(0, 4);
  const body = `
<p class="crumbs"><a href="/">Home</a> / <a href="/effetti/">Effetti</a> / ${esc(e.nome)}</p>
<h1>${esc(e.nome)}</h1>
<div class="chips">
  <span class="chip">${esc(e.categoria)}</span>
  ${e.camera_oscura ? '<span class="chip dark">● camera oscura</span>' : ''}
  <span class="chip">Zer0lab Vol.1</span>
</div>
<p class="lead">${esc(e.breve)}</p>
<figure class="confronto">
  <figure><img src="/effetti/img/${e.id}-originale.jpg" alt="Foto originale, prima dell'effetto" width="640" height="640" loading="eager"><figcaption>originale</figcaption></figure>
  <figure><img src="/effetti/img/${e.id}.jpg" alt="${esc(e.nome)}: ${esc(e.breve)}" width="640" height="640" loading="eager"><figcaption>con ${esc(e.nome)}</figcaption></figure>
</figure>
<div class="body"><p>${esc(e.lunga)}</p>
<p>È uno dei venti effetti di Zer0lab Vol.1: si applica come livello non distruttivo, si può
spegnere, riordinare e fondere con gli altri, e si esporta a piena risoluzione (fino a 4096 px).
Gira nel browser, senza account.</p></div>
<div class="rule"></div>
<h2>Altri effetti · ${esc(e.categoria)}</h2>
<div class="grid two">
${altri.map((x) => `<a class="card" href="/effetti/${x.id}/"><b>${esc(x.nome)}</b><span>${esc(x.breve)}</span></a>`).join('\n')}
</div>
<div class="rule"></div>
<p><a class="tutte" href="/effetti/">← Tutti gli effetti</a> &nbsp;·&nbsp; <a class="tutte" href="https://zer0lab.vercel.app/">Provalo nella demo →</a></p>`;
  const dir = path.join(DIST, 'effetti', e.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    title: `${e.nome} — effetto fotografico | Zer0lab Vol.1`,
    desc: e.breve.slice(0, 155),
    canonical: url,
    body,
    ogImage: `${SITE}/effetti/img/${e.id}.jpg`,
  }));
}

// --- indice effetti ---
{
  const gruppi = [...byCat.entries()].map(([cat, list]) => `
<h2>${esc(cat)}</h2>
<div class="grid three">
${list.map((e) => `<a class="card" href="/effetti/${e.id}/"><img class="mini" src="/effetti/img/${e.id}.jpg" alt="${esc(e.nome)}: ${esc(e.breve)}" loading="lazy" width="640" height="640"><b>${esc(e.nome)}${e.camera_oscura ? ' <i class="cam">●</i>' : ''}</b><span>${esc(e.breve)}</span></a>`).join('\n')}
</div>`).join('\n<div class="rule"></div>\n');
  const dir = path.join(DIST, 'effetti');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    title: 'Effetti — Zer0lab Vol.1',
    desc: `I ${effetti.length} effetti di Zer0lab Vol.1: colore, texture, retro, distorsione. Camera oscura, pellicola, halation, dither, pixel sorting.`,
    canonical: `${SITE}/effetti/`,
    body: `<p class="crumbs"><a href="/">Home</a> / Effetti</p>
<h1>Effetti</h1>
<p class="lead">${effetti.length} effetti, ognuno con il suo carattere. Sette sono strumenti da camera oscura (●):
si usano come in laboratorio, non come filtri.</p>
${gruppi}`,
  }));
}

// --- sitemap + robots ---
const urls = ['/', '/effetti/', ...effetti.map((e) => `/effetti/${e.id}/`)];
fs.writeFileSync(path.join(DIST, 'sitemap.xml'),
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`effetti: ${effetti.length} pagine + indice + sitemap`);
