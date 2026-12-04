import { useState } from 'react';
import { ricette, type Ricetta } from './recipes';

const DEMO = 'https://zer0lab.vercel.app/';
const BASE = import.meta.env.BASE_URL;
const SOGGETTI = ['ritratto', 'citta', 'paesaggio'] as const;
type Soggetto = typeof SOGGETTI[number];

const features = [
  {
    tag: 'STACK',
    title: 'Layer non distruttivi',
    body: 'Ogni effetto è un livello: riordinalo, spegnilo, cambia opacità e fusione. Nulla viene cotto finché non lo decidi tu.',
  },
  {
    tag: 'DARKROOM',
    title: 'Camera oscura',
    body: 'Sviluppo, stampa, mascheratura, film stock, aloni e grana. Strumenti da fotografo, non filtri da social.',
  },
  {
    tag: 'RECIPES',
    title: 'Ricette pronte',
    body: 'Preset con anteprima: applicali con un click, oppure salva il tuo stack e ritrovalo qui.',
  },
  {
    tag: 'EXPORT',
    title: 'Full-res e ISF',
    body: 'Export fino a 4096 px sul lato lungo. Ogni effetto GPU si esporta come shader ISF per Resolume e TouchDesigner.',
  },
];

const manifesto = [
  ['01', 'Zer0lab non arriva mai a 1.0.', 'Lo dice il nome: è una scelta, non un ritardo.'],
  ['02', 'Ogni volume è un esperimento.', 'Non si lancia: si apre.'],
  ['03', 'Il ricavo sostiene, non scala.', 'Coprire i costi e un po’ di più. Non crescita infinita.'],
  ['04', 'Tutto aperto.', 'Formati aperti, contenuti aperti, nessun lock-in.'],
  ['05', 'L’estetica è la firma.', 'Analogico, anarco-punk, vintage: riconoscibile.'],
  ['06', 'La fragilità è ammessa, la bugia no.', 'Si può essere incompleti; non si può essere disonesti.'],
];

const numbers = [
  ['20', 'effetti'],
  ['7', 'strumenti da camera oscura'],
  ['100 px', 'blur massimo'],
  ['38', 'ricette'],
];

export default function App() {
  const [soggetto, setSoggetto] = useState<Soggetto>('ritratto');
  const [scelta, setScelta] = useState<Ricetta | null>(null);

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      {/* HEADER */}
      <header className="sticky top-0 z-40 border-b border-stone-800/80 bg-stone-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <a href="#top" className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" />
            <span className="text-sm font-bold tracking-widest">ZER0LAB</span>
            <span className="rounded border border-stone-700 px-1.5 py-0.5 text-[10px] text-amber-500">VOL.1</span>
          </a>
          <nav className="flex items-center gap-4 text-xs text-stone-400">
            <a className="hidden hover:text-amber-400 sm:block" href="#cosa">Cosa fa</a>
            <a className="hidden hover:text-amber-400 sm:block" href="#ricette">Ricette</a>
            <a className="hidden hover:text-amber-400 sm:block" href="./effetti/">Effetti</a>
            <a className="hidden hover:text-amber-400 sm:block" href="#manifesto">Manifesto</a>
            <a className="hidden hover:text-amber-400 sm:block" href="#numeri">Numeri</a>
            <a
              href={DEMO}
              className="rounded bg-amber-500 px-3 py-1.5 font-bold text-stone-950 transition hover:bg-amber-400"
            >
              Apri la demo
            </a>
          </nav>
        </div>
      </header>

      <main id="top">
        {/* HERO */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.10),transparent_60%)]" />
          <div className="relative mx-auto max-w-6xl px-6 pb-14 pt-16 sm:pt-24">
            <p className="mb-4 text-[11px] uppercase tracking-[0.3em] text-amber-500">Camera oscura digitale</p>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              La camera oscura,
              <br />
              dentro il browser.
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-stone-400">
              Effetti fotografici non distruttivi, uno stack di layer e ricette pronte.
              Anteprima veloce, export a piena risoluzione. Gira nel browser, senza account.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={DEMO}
                className="rounded bg-amber-500 px-5 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
              >
                Prova la demo →
              </a>
              <a
                href="#cosa"
                className="rounded border border-stone-700 px-5 py-2.5 text-sm text-stone-300 transition hover:border-amber-500/60 hover:text-amber-300"
              >
                Cosa c'è dentro
              </a>
              <span className="text-[11px] text-stone-500">gratis · nessun account · gira nel browser</span>
            </div>

            <figure className="mt-12 overflow-hidden rounded-xl border border-stone-800 bg-stone-900 shadow-2xl shadow-black/60">
              <img
                src="./shots/app.jpg"
                alt="Zer0lab Vol.1: interfaccia con stack di layer e anteprima"
                className="w-full"
                loading="eager"
              />
            </figure>
          </div>
        </section>

        {/* FEATURES */}
        <section id="cosa" className="border-t border-stone-800/80">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-xs uppercase tracking-[0.3em] text-stone-500">Cosa c'è dentro</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {features.map((f) => (
                <article
                  key={f.title}
                  className="rounded-lg border border-stone-800 bg-stone-900/40 p-5 transition hover:border-stone-700"
                >
                  <div className="text-[10px] tracking-[0.25em] text-amber-500/80">{f.tag}</div>
                  <h3 className="mt-2 text-base font-bold">{f.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-stone-400">{f.body}</p>
                </article>
              ))}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-lg border border-stone-800">
                <img src="./shots/recipes.jpg" alt="Pannello Ricette con miniature dei preset" className="w-full" loading="lazy" />
                <figcaption className="border-t border-stone-800 bg-stone-900/60 px-4 py-2 text-[11px] text-stone-500">
                  Ricette con anteprima, pronte da applicare.
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-lg border border-stone-800">
                <img src="./shots/edge.jpg" alt="Sobel Edge Detection con bordi colorati" className="w-full" loading="lazy" />
                <figcaption className="border-t border-stone-800 bg-stone-900/60 px-4 py-2 text-[11px] text-stone-500">
                  Contorni, grana, aloni: parametri veri, non decorazione.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* RICETTE */}
        <section id="ricette" className="border-t border-stone-800/80">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xs uppercase tracking-[0.3em] text-stone-500">Ricette</h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-400">
                  {ricette.length} stack pronti, ognuno provato su tre soggetti: ritratto, città, paesaggio.
                  Clicca una ricetta per vederla grande e leggere cosa fa.
                </p>
              </div>
              <div className="flex gap-1 rounded-lg border border-stone-800 bg-stone-900/50 p-1">
                {SOGGETTI.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSoggetto(s)}
                    className={`rounded px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest transition ${
                      soggetto === s ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-amber-300'
                    }`}
                  >
                    {s === 'citta' ? 'Città' : s}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {ricette.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setScelta(r)}
                  className="group overflow-hidden rounded-lg border border-stone-800 bg-stone-900/40 text-left transition hover:border-amber-500/50"
                >
                  <img
                    src={`${BASE}ricette/${soggetto}/${r.id}.jpg`}
                    alt={`${r.nome} su ${soggetto}`}
                    loading="lazy"
                    className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="p-3">
                    <div className="text-[13px] font-bold leading-tight">{r.nome}</div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-widest text-stone-500">{r.gruppo}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* MANIFESTO */}
        <section id="manifesto" className="border-t border-stone-800/80">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="text-xs uppercase tracking-[0.3em] text-stone-500">Manifesto</h2>
            <div className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {manifesto.map(([n, title, body]) => (
                <div key={n} className="flex gap-4">
                  <span className="mt-0.5 text-[11px] font-bold text-amber-500/80">{n}</span>
                  <div>
                    <div className="text-sm font-bold text-stone-100">{title}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-stone-400">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* NUMBERS */}
        <section id="numeri" className="border-t border-stone-800/80 bg-stone-900/30">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {numbers.map(([n, label]) => (
                <div key={label}>
                  <div className="text-3xl font-bold text-amber-500">{n}</div>
                  <div className="mt-1 text-[11px] uppercase tracking-widest text-stone-500">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-stone-800/80">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold">Aprilo e guarda.</h2>
              <p className="mt-2 text-sm text-stone-400">L'immagine demo è già caricata: basta applicare una ricetta.</p>
            </div>
            <a
              href={DEMO}
              className="rounded bg-amber-500 px-6 py-3 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
            >
              Prova Zer0lab Vol.1 →
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-800/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-[11px] text-stone-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Zer0lab Vol.1 — camera oscura digitale</span>
          <span className="flex gap-4">
            <a className="hover:text-amber-400" href={DEMO}>Demo</a>
            <a className="hover:text-amber-400" href="#top">Torna su</a>
          </span>
        </div>
      </footer>

      {scelta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6"
          onClick={() => setScelta(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-auto rounded-xl border border-stone-700 bg-stone-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid sm:grid-cols-2">
              <img
                src={`${BASE}ricette/${soggetto}/${scelta.id}.jpg`}
                alt={`${scelta.nome} su ${soggetto}`}
                className="max-h-[70vh] w-full object-cover sm:max-h-none"
              />
              <div className="flex flex-col p-6">
                <div className="text-[10px] uppercase tracking-[0.25em] text-amber-500/80">{scelta.gruppo}</div>
                <h3 className="mt-1 text-2xl font-bold">{scelta.nome}</h3>
                <p className="mt-3 text-[13px] leading-relaxed text-stone-400">{scelta.lunga || scelta.breve}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {scelta.stack.map((e) => (
                    <span key={e} className="rounded border border-stone-700 px-2 py-0.5 text-[10px] text-stone-300">
                      {e}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex gap-3 pt-6">
                  <a
                    href={DEMO}
                    className="rounded bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-400"
                  >
                    Provala nella demo →
                  </a>
                  <button
                    onClick={() => setScelta(null)}
                    className="rounded border border-stone-700 px-4 py-2 text-xs text-stone-300 transition hover:border-stone-500"
                  >
                    Chiudi
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
