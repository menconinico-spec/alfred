// Regole dello storico dell'anno delle abitudini (passo 3c). Funzioni pure: non leggono l'orologio.
//
// Nessuna tabella nuova: tutto si ricava da abitudini, spunte, pomodori, titoli e macro obiettivi già salvati.
// Le abitudini archiviate restano fuori (come per i titoli): l'archivio non sa da quando lo sono.
// Un giorno futuro, o prima della prima abitudine, resta vuoto: nessuno zero inventato.

import { aggiungiGiorni, lunediDi, giornoRoma } from './fuso.js';
import { prevista, fatta, perGiorno } from './abitudini.js';
import { rispetto, TEMI } from './macro_obiettivi.js';

export const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const due = (n) => String(n).padStart(2, '0');
const primoDellAnno = (anno) => `${anno}-01-01`;
const ultimoDellAnno = (anno) => `${anno}-12-31`;
const ultimoDelMese = (anno, m) => aggiungiGiorni(m === 12 ? `${anno + 1}-01-01` : `${anno}-${due(m + 1)}-01`, -1);

/** Abitudini non archiviate che rientrano nel filtro: 'tutte', 'tema:<tema>' oppure 'abitudine:<id>'. */
export function abitudiniFiltrate(abitudini, filtro = 'tutte') {
  const attive = abitudini.filter((a) => !a.archiviata);
  if (filtro.startsWith('tema:')) return attive.filter((a) => a.tema === filtro.slice(5));
  if (filtro.startsWith('abitudine:')) return attive.filter((a) => a.id === filtro.slice(10));
  return attive;
}

/** Scelte del filtro: tutte, i temi presenti (prima i cinque di Alfred, poi quelli scritti a mano), le singole abitudini. */
export function sceltaFiltri(abitudini) {
  const attive = abitudini.filter((a) => !a.archiviata);
  const temi = [...new Set(attive.map((a) => a.tema).filter(Boolean))]
    .sort((x, y) => (TEMI.indexOf(x) + 1 || 99) - (TEMI.indexOf(y) + 1 || 99) || x.localeCompare(y));
  return [
    ['tutte', 'Tutte le abitudini'],
    ...temi.map((t) => [`tema:${t}`, `Tema: ${t}`]),
    ...attive.map((a) => [`abitudine:${a.id}`, a.nome]),
  ];
}

/** Anni da mostrare: dal primo inizio di un'abitudine all'anno di oggi. */
export function anniDisponibili(abitudini, oggi) {
  const adesso = Number(oggi.slice(0, 4));
  const inizi = abitudini.map((a) => Number(String(a.inizio || '').slice(0, 4))).filter((n) => n > 1900 && n <= adesso);
  const primo = inizi.length ? Math.min(...inizi) : adesso;
  const anni = [];
  for (let a = primo; a <= adesso; a++) anni.push(a);
  return anni;
}

/**
 * Esito di un giorno per un insieme di abitudini (mappe = abitudine → registrazioni per giorno).
 * stato: 'futuro' | 'vuoto' (nessuna abitudine iniziata) | 'libero' (nessuna prevista) | 'previsto' | 'oggi'.
 * Abitudini a giorni: contano se previste quel giorno. Abitudini a volte a settimana: contano solo se fatte
 * (non hanno un giorno fisso, quindi non abbassano mai un giorno). Una spunta in un giorno non previsto è «in più».
 * livello 0 = prevista e nulla fatto, 1–4 = sempre più fatto (4 = tutto).
 */
export function giornoStorico(abitudini, mappe, giorno, oggi) {
  if (giorno > oggi) return { giorno, stato: 'futuro', voci: [] };
  const iniziate = abitudini.filter((a) => a.inizio && a.inizio <= giorno);
  if (!iniziate.length) return { giorno, stato: 'vuoto', voci: [] };
  let previste = 0, fatte = 0;
  const voci = [];
  for (const ab of iniziate) {
    const ok = fatta(ab, mappe.get(ab.id)?.get(giorno));
    if (ab.frequenza === 'volte_settimana') {
      if (ok) { previste++; fatte++; }
      voci.push({ abitudine: ab, esito: ok ? 'fatta' : 'libera' });
    } else if (prevista(ab, giorno)) {
      previste++;
      if (ok) fatte++;
      voci.push({ abitudine: ab, esito: ok ? 'fatta' : (giorno === oggi ? 'da-fare' : 'mancata') });
    } else if (ok) {
      voci.push({ abitudine: ab, esito: 'in-piu' });
    }
  }
  if (!previste) return { giorno, stato: 'libero', voci, previste: 0, fatte: 0, percentuale: null, livello: null };
  const percentuale = Math.round((fatte / previste) * 100);
  const livello = fatte === 0 ? 0 : percentuale < 34 ? 1 : percentuale < 67 ? 2 : percentuale < 100 ? 3 : 4;
  return { giorno, stato: giorno === oggi ? 'oggi' : 'previsto', voci, previste, fatte, percentuale, livello };
}

/** Mappe delle registrazioni per abitudine. */
export const mappeDi = (abitudini, registrazioni) => new Map(abitudini.map((a) => [a.id, perGiorno(registrazioni, a.id)]));

/**
 * Mappa a quadretti dell'anno: colonne da lunedì a domenica; null fuori dall'anno.
 * mesi: per ogni mese la colonna in cui cade il suo primo giorno (per le etichette).
 */
export function mappaAnno(abitudini, registrazioni, anno, oggi) {
  const mappe = mappeDi(abitudini, registrazioni);
  const inizio = primoDellAnno(anno), fine = ultimoDellAnno(anno);
  const settimane = [];
  const mesi = [];
  for (let l = lunediDi(inizio); l <= fine; l = aggiungiGiorni(l, 7)) {
    const colonna = [];
    for (let i = 0; i < 7; i++) {
      const g = aggiungiGiorni(l, i);
      if (g < inizio || g > fine) { colonna.push(null); continue; }
      if (g.endsWith('-01')) mesi.push({ mese: Number(g.slice(5, 7)), colonna: settimane.length });
      colonna.push(giornoStorico(abitudini, mappe, g, oggi));
    }
    settimane.push(colonna);
  }
  return { settimane, mesi };
}

/**
 * Rispetto mese per mese (stesse regole della percentuale dei macro obiettivi: le spunte in più della settimana
 * non contano, oggi e la settimana in corso non abbassano). percentuale null se nel mese non c'era nulla da fare.
 */
export function mesiAnno(abitudini, registrazioni, anno, oggi) {
  return MESI.map((nome, i) => {
    const da = `${anno}-${due(i + 1)}-01`, a = ultimoDelMese(anno, i + 1);
    if (da > oggi) return { mese: i + 1, nome, fatte: null, richieste: null, percentuale: null, futuro: true };
    const r = rispetto(abitudini, registrazioni, da, a, oggi);
    return { mese: i + 1, nome, ...r, percentuale: r.richieste ? Math.round((r.fatte / r.richieste) * 100) : null, futuro: false };
  });
}

/** Rispetto dell'intero anno, con le stesse regole dei mesi. */
export function rispettoAnno(abitudini, registrazioni, anno, oggi) {
  if (primoDellAnno(anno) > oggi) return { fatte: null, richieste: null, percentuale: null };
  const r = rispetto(abitudini, registrazioni, primoDellAnno(anno), ultimoDellAnno(anno), oggi);
  return { ...r, percentuale: r.richieste ? Math.round((r.fatte / r.richieste) * 100) : null };
}

/** Volte fatte nell'anno (tutte le spunte valide, anche quelle in più). */
export function volteFatteAnno(abitudini, registrazioni, anno) {
  const ids = new Map(abitudini.map((a) => [a.id, a]));
  return registrazioni.filter((r) => r.giorno?.startsWith(`${anno}-`) && ids.has(r.abitudine_id) && fatta(ids.get(r.abitudine_id), r)).length;
}

/**
 * Serie più lunga dentro l'anno per un'abitudine.
 * A giorni: giorni previsti consecutivi fatti. A volte a settimana: settimane consecutive riuscite (quelle che iniziano
 * nell'anno). Il giorno o la settimana in corso, se non ancora fatti, non interrompono.
 */
export function serieMiglioreAnno(ab, mappa, anno, oggi) {
  const inizio = primoDellAnno(anno) > ab.inizio ? primoDellAnno(anno) : ab.inizio;
  const fine = ultimoDellAnno(anno) < oggi ? ultimoDellAnno(anno) : oggi;
  const esiti = [];
  if (ab.frequenza === 'volte_settimana') {
    const corrente = lunediDi(oggi);
    for (let l = lunediDi(inizio); l <= fine; l = aggiungiGiorni(l, 7)) {
      if (l < primoDellAnno(anno)) continue;
      let n = 0;
      for (let i = 0; i < 7; i++) if (fatta(ab, mappa.get(aggiungiGiorni(l, i)))) n++;
      esiti.push(n >= ab.volte_settimana ? true : (l === corrente ? null : false));
    }
  } else {
    for (let g = inizio; g <= fine; g = aggiungiGiorni(g, 1)) {
      if (!prevista(ab, g)) continue;
      const ok = fatta(ab, mappa.get(g));
      esiti.push(ok ? true : (g === oggi ? null : false));
    }
  }
  let migliore = 0, corsa = 0;
  for (const e of esiti) {
    if (e === true) { corsa++; migliore = Math.max(migliore, corsa); } else if (e === false) corsa = 0;
  }
  return { migliore, unita: ab.frequenza === 'volte_settimana' ? 'settimane' : 'giorni' };
}

/** Minuti di concentrazione dei pomodori completati, mese per mese (giorno di Roma dell'inizio). */
export function pomodoriMesi(pomodori, anno) {
  const minuti = MESI.map(() => 0);
  for (const p of pomodori) {
    if (p.stato !== 'completato') continue;
    const g = giornoRoma(p.inizio);
    if (!g.startsWith(`${anno}-`)) continue;
    minuti[Number(g.slice(5, 7)) - 1] += p.minuti_lavoro;
  }
  return minuti;
}

/**
 * Traguardi dell'anno: titoli raggiunti e macro obiettivi raggiunti, in ordine di data.
 * Con un filtro: tema = titolo dell'area, delle sue abitudini e macro obiettivi di quel tema;
 * abitudine = i suoi titoli e i macro obiettivi a cui è collegata. Il titolo generale solo con «tutte».
 */
export function traguardiAnno(titoliRaggiunti, macroObiettivi, abitudini, anno, filtro = 'tutte') {
  const temaDi = new Map(abitudini.map((a) => [a.id, a.tema]));
  const titoloValido = (t) => {
    if (filtro === 'tutte') return true;
    if (filtro.startsWith('tema:')) {
      const tema = filtro.slice(5);
      return t.chiave === `area:${tema}` || (t.chiave.startsWith('abitudine:') && temaDi.get(t.chiave.slice(10)) === tema);
    }
    return t.chiave === filtro;
  };
  const macroValido = (o) => {
    if (filtro === 'tutte') return true;
    if (filtro.startsWith('tema:')) return o.tema === filtro.slice(5);
    return (o.abitudini || []).includes(filtro.slice(10));
  };
  const titoli = titoliRaggiunti
    .map((t) => ({ t, giorno: giornoRoma(t.raggiunto_il) }))
    .filter(({ t, giorno }) => giorno.startsWith(`${anno}-`) && titoloValido(t))
    .map(({ t, giorno }) => ({ giorno, tipo: 'titolo', testo: t.titolo, di: t.chiave === 'generale' ? 'Titolo generale' : t.nome }));
  const macro = macroObiettivi
    .filter((o) => o.raggiunto_il && String(o.raggiunto_il).startsWith(`${anno}-`) && macroValido(o))
    .map((o) => ({ giorno: String(o.raggiunto_il).slice(0, 10), tipo: 'macro', testo: o.titolo, di: 'Macro obiettivo' }));
  return [...titoli, ...macro].sort((x, y) => x.giorno.localeCompare(y.giorno) || x.tipo.localeCompare(y.tipo));
}
