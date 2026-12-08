// Regole del pomodoro (Gestione del tempo): sequenze di tempi di concentrazione e pause. Funzioni pure.
// Ogni pomodoro è una riga dell'archivio con l'istante di inizio e i suoi minuti di lavoro e di pausa:
// lo stato si ricava dall'orologio, così il conto resta giusto anche se la pagina si chiude e si riapre.

import { giornoRoma } from './fuso.js';

export const PREDEFINITE = { minuti_lavoro: 30, minuti_pausa: 5, pomodori_sequenza: 4, minuti_pausa_lunga: 15 };
export const LIMITI = { minuti_lavoro: [1, 180], minuti_pausa: [1, 60], pomodori_sequenza: [1, 12], minuti_pausa_lunga: [1, 90] };
/** Oltre questo ritardo (pagina chiusa o telefono in tasca) la sequenza non riparte da sola: aspetta un tocco. */
export const MARGINE_RIPRESA_SECONDI = 90;

/** Impostazioni valide: interi dentro i limiti; un valore sbagliato torna al predefinito. */
export function impostazioni(riga = {}) {
  const r = {};
  for (const [k, [min, max]] of Object.entries(LIMITI)) {
    const v = Number(riga?.[k]);
    r[k] = Number.isInteger(v) && v >= min && v <= max ? v : PREDEFINITE[k];
  }
  return r;
}

/** Pausa che segue il pomodoro numero n di una sequenza di totale: l'ultima è la pausa lunga. */
export const pausaDopo = (n, totale, imp) => (n >= totale ? imp.minuti_pausa_lunga : imp.minuti_pausa);

/** Campi del prossimo pomodoro (numero 1 = inizio di una sequenza nuova). */
export function nuovoPomodoro(imp, { sequenza_id, numero = 1, totale = imp.pomodori_sequenza, inizio }) {
  return {
    sequenza_id, numero, totale, inizio, stato: 'in_corso',
    minuti_lavoro: imp.minuti_lavoro, minuti_pausa: pausaDopo(numero, totale, imp),
  };
}

const ms = (minuti) => minuti * 60000;

/**
 * Dove si trova un pomodoro all'istante dato: fase 'lavoro', 'pausa' o 'finito', secondi che restano alla fine della fase,
 * istanti di fine del lavoro e della pausa.
 */
export function fase(p, adesso) {
  const inizio = +new Date(p.inizio);
  const fineLavoro = inizio + ms(p.minuti_lavoro);
  const finePausa = fineLavoro + ms(p.minuti_pausa);
  const t = +adesso;
  if (p.stato === 'interrotto') return { fase: 'finito', resta: 0, fineLavoro, finePausa };
  if (t < fineLavoro) return { fase: 'lavoro', resta: Math.ceil((fineLavoro - t) / 1000), fineLavoro, finePausa };
  if (t < finePausa) return { fase: 'pausa', resta: Math.ceil((finePausa - t) / 1000), fineLavoro, finePausa };
  return { fase: 'finito', resta: 0, fineLavoro, finePausa };
}

/**
 * Cosa fare adesso con l'ultimo pomodoro:
 * 'completa' = il lavoro è finito ma la riga è ancora «in corso» (si segna completato, conta per i titoli);
 * 'avvia_prossimo' = la pausa è appena finita e la sequenza continua (il prossimo parte dalla fine della pausa);
 * 'fermo' = la pausa è finita da troppo tempo: la sequenza aspetta un tocco per continuare;
 * 'sequenza_finita' = era l'ultimo della sequenza; 'nessuno' = niente da fare.
 */
export function prossimoPasso(p, adesso) {
  if (!p || p.stato === 'interrotto') return 'nessuno';
  const f = fase(p, adesso);
  if (p.stato === 'in_corso' && f.fase !== 'lavoro') return 'completa';
  if (f.fase !== 'finito') return 'nessuno';
  if (p.numero >= p.totale) return 'sequenza_finita';
  return (+adesso - f.finePausa) / 1000 <= MARGINE_RIPRESA_SECONDI ? 'avvia_prossimo' : 'fermo';
}

/** Ultimo pomodoro (il più recente per inizio). */
export const ultimo = (pomodori) => pomodori.reduce((u, p) => (!u || p.inizio > u.inizio ? p : u), null);

/** Pomodori completati in un giorno (ora di Roma) e minuti di concentrazione. */
export function delGiorno(pomodori, giorno) {
  const fatti = pomodori.filter((p) => p.stato === 'completato' && giornoRoma(new Date(p.inizio)) === giorno);
  return { pomodori: fatti.length, minuti: fatti.reduce((m, p) => m + p.minuti_lavoro, 0) };
}

/** Minuti di concentrazione di tutti i pomodori completati (per i titoli di Produttività: un pomodoro ogni 30 minuti). */
export const minutiTotali = (pomodori) => pomodori.filter((p) => p.stato === 'completato').reduce((m, p) => m + p.minuti_lavoro, 0);

/** «mm:ss» (oltre l'ora «h:mm:ss»). */
export function orologio(secondi) {
  const s = Math.max(0, Math.round(secondi));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const due = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${due(m)}:${due(r)}` : `${due(m)}:${due(r)}`;
}
