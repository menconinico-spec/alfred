// Frasi del giorno (una per tema), frasi scritte dall'utilizzatore, preferite e rimproveri di Alfred.
// Le frasi di base stanno in web/frasi/<tema>.json; quelle dell'utilizzatore solo nel suo archivio (frasi_mie).

import { h, apriFinestra, avviso, conferma, riga } from '../ui.js';
import { sb, S, crea, elimina, notifica } from '../archivio.js';
import { giornoRoma } from '../fuso.js';
import { TEMI_FRASI, scegli, livelloSbloccato, rispettoRecente, rimprovero } from '../frasi.js';
import { titoli, gradinoMostrato } from '../titoli.js';
import { raggiunti, minutiConcentrazione } from './titoli.js';

const BASE = new Map(); // tema → frasi del file
let caricate = false;

/** Legge i file delle frasi (una volta). Senza rete restano le frasi scritte dall'utilizzatore. */
export async function caricaFrasi() {
  if (caricate) return;
  await Promise.all(TEMI_FRASI.map(async ([tema, file]) => {
    try { BASE.set(tema, await (await fetch(`frasi/${file}.json`, { cache: 'no-cache' })).json()); } catch { BASE.set(tema, []); }
  }));
  caricate = true;
  notifica();
}

const mie = (tema) => (S.frasi_mie || []).filter((f) => f.tema === tema)
  .map((f) => ({ id: `mia:${f.id}`, testo: f.testo, autore: f.autore || 'Le mie frasi', fonte: '', livello: 1, mia: f }));
const elencoDi = (tema) => [...(BASE.get(tema) || []), ...mie(tema)];
const trovaFrase = (tema, id) => elencoDi(tema).find((f) => f.id === id) || null;
const preferite = () => new Set((S.frasi_preferite || []).map((p) => p.frase_id));

/** Livello sbloccato per tema, dal gradino (migliore raggiunto) della sua area. */
function livelli() {
  const r = raggiunti();
  const t = titoli(S.abitudini, S.abitudini_registrazioni, minutiConcentrazione());
  return new Map(t.aree.map((a) => [a.tema, livelloSbloccato(gradinoMostrato(a, r))]));
}

const inScrittura = new Set();
/** Frase di oggi per un tema: quella già fissata per oggi (anche da un altro dispositivo), altrimenti la sceglie e la fissa. */
export function fraseDelGiorno(tema, oggi = giornoRoma(new Date()), livello = 1) {
  const fissata = (S.frasi_del_giorno || []).find((r) => r.giorno === oggi && r.tema === tema);
  if (fissata) return trovaFrase(tema, fissata.frase_id);
  if (!caricate) return null;
  const ultimaVolta = new Map();
  for (const r of S.frasi_del_giorno || []) if (r.tema === tema && (ultimaVolta.get(r.frase_id) ?? '') < r.giorno) ultimaVolta.set(r.frase_id, r.giorno);
  const f = scegli(elencoDi(tema), { preferite: preferite(), ultimaVolta, oggi, livello });
  const chiave = `${oggi}:${tema}`;
  if (f && !inScrittura.has(chiave)) {
    inScrittura.add(chiave);
    sb.from('frasi_del_giorno').upsert({ giorno: oggi, tema, frase_id: f.id }, { onConflict: 'proprietario,giorno,tema', ignoreDuplicates: true }).select()
      .then(async ({ data, error }) => {
        if (error) throw error;
        // Se un altro dispositivo l'aveva già fissata, si rilegge quella.
        const riga = data?.[0] || (await sb.from('frasi_del_giorno').select('*').eq('giorno', oggi).eq('tema', tema).maybeSingle()).data;
        if (riga) { S.frasi_del_giorno = [...(S.frasi_del_giorno || []).filter((r) => r.id !== riga.id), riga]; notifica(); }
      })
      .catch(() => { /* resta la scelta del momento; si riprova al prossimo disegno */ })
      .finally(() => inScrittura.delete(chiave));
  }
  return f;
}

async function preferita(f) {
  const r = (S.frasi_preferite || []).find((p) => p.frase_id === f.id);
  try {
    if (r) await elimina('frasi_preferite', r.id);
    else await crea('frasi_preferite', { frase_id: f.id });
  } catch (e) { avviso(e.message, 'errore'); }
}

/** Rimprovero di oggi (ultimi 7 giorni sotto il 50%), oppure null. */
export const rimproveroDiOggi = () => rimprovero(rispettoRecente(S.abitudini, S.abitudini_registrazioni, giornoRoma(new Date())), giornoRoma(new Date()));

const testoRimprovero = (r) => h('div', { class: `rimprovero ${r.tono}`, role: 'note' },
  h('strong', {}, 'Alfred: '), r.testo,
  h('small', {}, ` Ultimi 7 giorni: ${r.fatte} su ${r.richieste} (${r.percentuale}%).`));

/** Riquadro «Frasi del giorno» nella pagina Abitudini. */
export function riquadroFrasi() {
  const oggi = giornoRoma(new Date());
  const liv = livelli();
  const pref = preferite();
  const r = rimproveroDiOggi();
  const carte = TEMI_FRASI.map(([tema]) => {
    const f = fraseDelGiorno(tema, oggi, liv.get(tema) ?? 1);
    if (!f) return h('div', { class: 'frase-carta' }, h('p', { class: 'frase-tema' }, tema), h('p', { class: 'nota' }, caricate ? 'Nessuna frase per questo tema.' : 'Carico le frasi…'));
    const piace = pref.has(f.id);
    return h('figure', { class: 'frase-carta' },
      h('p', { class: 'frase-tema' }, tema, f.livello > 1 ? h('span', { class: 'frase-livello', title: 'Frase sbloccata salendo di titolo' }, ` · livello ${f.livello}`) : null),
      h('blockquote', {}, `«${f.testo}»`),
      h('figcaption', {}, f.autore, f.fonte ? h('small', {}, ` · ${f.fonte}`) : null),
      h('button', { class: `icona stella ${piace ? 'attiva' : ''}`, 'aria-pressed': String(piace), 'aria-label': piace ? `Togli dalle preferite: ${tema}` : `Frase preferita: ${tema}`,
        title: piace ? 'Preferita: torna ogni settimana' : 'Segna come preferita', onclick: () => preferita(f) }, piace ? '★' : '☆'));
  });
  const nMie = (S.frasi_mie || []).length;
  return h('section', { class: 'riquadro frasi-riquadro' },
    h('header', { class: 'testata' }, h('h2', {}, 'Frasi del giorno'),
      h('button', { class: 'piccolo', onclick: () => moduloFrase() }, '+ Aggiungi una tua frase')),
    r ? testoRimprovero(r) : null,
    h('div', { class: 'frasi-griglia' }, carte),
    nMie ? h('details', { class: 'spiegazione' }, h('summary', {}, `Le mie frasi (${nMie})`),
      h('ul', { class: 'mie-frasi' }, (S.frasi_mie || []).map((f) => h('li', {}, h('span', {}, `${f.tema}: «${f.testo}»${f.autore ? ` — ${f.autore}` : ''}`),
        h('button', { class: 'icona', 'aria-label': `Elimina la frase «${f.testo.slice(0, 30)}»`, onclick: async () => {
          if (await conferma('Eliminare questa frase?', 'Elimina', true)) elimina('frasi_mie', f.id).catch((e) => avviso(e.message, 'errore'));
        } }, '✕'))))) : null,
    h('p', { class: 'nota' }, 'Una frase per tema al giorno. ☆ = preferita: torna ogni settimana. Salendo di titolo nell\'area si sbloccano frasi più profonde.'));
}

/** Modulo per aggiungere una frase propria. */
function moduloFrase() {
  const c = {
    tema: h('select', { name: 'tema' }, TEMI_FRASI.map(([t]) => h('option', { value: t }, t))),
    testo: h('textarea', { name: 'testo', rows: 3, required: true, placeholder: 'La frase' }),
    autore: h('input', { name: 'autore', type: 'text', placeholder: 'Facoltativo: chi l\'ha detta' }),
  };
  apriFinestra({
    titolo: 'Una tua frase',
    corpo: (finestra) => h('form', { class: 'modulo', onsubmit: async (e) => {
      e.preventDefault();
      const testo = c.testo.value.trim();
      if (!testo) return;
      try { await crea('frasi_mie', { tema: c.tema.value, testo, autore: c.autore.value.trim() }); finestra.chiudi(); avviso('Frase aggiunta: uscirà nei prossimi giorni.'); } catch (err) { avviso(err.message, 'errore'); }
    } },
      riga('Tema', c.tema), riga('Frase', c.testo), riga('Autore', c.autore),
      h('p', { class: 'nota' }, 'Le tue frasi restano solo nel tuo archivio, non nel codice pubblico.'),
      h('div', { class: 'azioni' }, h('button', { type: 'button', onclick: () => finestra.chiudi() }, 'Annulla'), h('button', { type: 'submit', class: 'primario' }, 'Aggiungi'))),
  });
}

/** Per la schermata principale: il rimprovero se c'è, altrimenti la frase di un tema (a rotazione per giorno). */
export function fraseSchermataPrincipale() {
  const r = rimproveroDiOggi();
  if (r) return h('p', { class: `pr-frase rimprovero ${r.tono}` }, r.testo);
  const oggi = giornoRoma(new Date());
  const [tema] = TEMI_FRASI[Number(oggi.replaceAll('-', '')) % TEMI_FRASI.length];
  const f = fraseDelGiorno(tema, oggi, livelli().get(tema) ?? 1);
  return f ? h('p', { class: 'pr-frase' }, `«${f.testo}» `, h('small', {}, `— ${f.autore}`)) : null;
}
