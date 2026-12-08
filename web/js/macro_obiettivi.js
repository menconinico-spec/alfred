// Regole dei macro obiettivi: avanzamento, serie delle abitudini collegate, rispetto entro la scadenza, stato.
// Funzioni pure: lavorano su giorni scritti 'AAAA-MM-GG' e non leggono l'orologio.

import { aggiungiGiorni, lunediDi } from './fuso.js';
import { prevista, fatta, perGiorno, giornoIso } from './abitudini.js';

export const MISURE = [
  ['numero', 'Un numero da raggiungere', 'Per esempio 200 km: aggiorni tu il valore raggiunto.'],
  ['serie', 'Giorni di fila', 'Giorni consecutivi senza mancare le abitudini collegate.'],
  ['percentuale', 'Percentuale delle abitudini collegate', 'Quante volte rispetti le abitudini collegate, entro la scadenza.'],
  ['manuale', 'Lo segno io a mano', 'Lo dichiari raggiunto tu, con un pulsante.'],
];
export const TEMI = ['Corpo', 'Mente', 'Spirito', 'Produttività', 'Business'];
export const SCADENZE = [30, 60, 90, 120, 180, 365];
/** Oltre questo numero di macro obiettivi attivi Alfred avvisa (senza bloccare). */
export const LIMITE_ATTIVI = 5;

const minimo = (a, b) => (a < b ? a : b);
const massimo = (a, b) => (a > b ? a : b);

/** Giorni tra due date, estremi esclusi a destra: da '2026-12-01' a '2026-12-31' = 30. */
export function giorniTra(da, a) {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${da}T12:00:00Z`)) / 86400000);
}

/** Volte richieste in una settimana per un'abitudine «a volte a settimana», in proporzione ai giorni attivi. */
const richiesteSettimana = (ab, giorniAttivi) => Math.round((ab.volte_settimana * giorniAttivi) / 7);

/** Esito della settimana di un'abitudine a volte, tra i giorni [da, a] della settimana che inizia il lunedì indicato. */
function settimana(ab, mappa, lunedi, da, a) {
  let attivi = 0, fatte = 0;
  for (let i = 0; i < 7; i++) {
    const g = aggiungiGiorni(lunedi, i);
    if (g < da || g > a || g < ab.inizio) continue;
    attivi++;
    if (fatta(ab, mappa.get(g))) fatte++;
  }
  return { richieste: richiesteSettimana(ab, attivi), fatte };
}

/**
 * Giorni di fila senza mancare nessuna delle abitudini collegate, dal giorno di inizio a oggi.
 * Un'abitudine a giorni manca in un giorno previsto e passato senza registrazione.
 * Un'abitudine a volte a settimana manca la domenica di una settimana chiusa senza le volte richieste.
 * Oggi conta solo se le abitudini previste oggi sono già fatte; se non lo sono, oggi non interrompe.
 */
export function serieCollegata(abitudini, registrazioni, inizio, oggi) {
  if (!abitudini.length) return null;
  const mappe = new Map(abitudini.map((ab) => [ab.id, perGiorno(registrazioni, ab.id)]));
  let ultimoMancato = null;
  for (let g = inizio; g < oggi; g = aggiungiGiorni(g, 1)) {
    const mancato = abitudini.some((ab) => {
      const m = mappe.get(ab.id);
      if (ab.frequenza === 'volte_settimana') {
        if (giornoIso(g) !== 7) return false;
        const s = settimana(ab, m, lunediDi(g), inizio, g);
        return s.fatte < s.richieste;
      }
      return prevista(ab, g) && !fatta(ab, m.get(g));
    });
    if (mancato) ultimoMancato = g;
  }
  const da = ultimoMancato ? aggiungiGiorni(ultimoMancato, 1) : inizio;
  const oggiFatto = abitudini.every((ab) => ab.frequenza === 'volte_settimana' || !prevista(ab, oggi) || fatta(ab, mappe.get(ab.id).get(oggi)));
  return Math.max(0, giorniTra(da, oggi) + (oggiFatto ? 1 : 0));
}

/**
 * Volte fatte e volte richieste dalle abitudini collegate tra «da» e «a», contando fino a oggi.
 * Le spunte in più rispetto alle volte richieste in una settimana non contano.
 * Oggi e la settimana in corso entrano solo con ciò che è già fatto: non sono ancora mancati.
 */
export function rispetto(abitudini, registrazioni, da, a, oggi) {
  let fatte = 0, richieste = 0;
  const fine = minimo(a, oggi);
  for (const ab of abitudini) {
    const m = perGiorno(registrazioni, ab.id);
    if (ab.frequenza === 'volte_settimana') {
      for (let l = lunediDi(da); l <= fine; l = aggiungiGiorni(l, 7)) {
        const piano = settimana(ab, m, l, da, a);          // volte richieste nella settimana del periodo
        const finora = settimana(ab, m, l, da, fine);      // volte fatte finora
        const contate = minimo(finora.fatte, piano.richieste);
        const chiusa = minimo(aggiungiGiorni(l, 6), a) < oggi; // settimana finita, o periodo finito a metà settimana
        fatte += contate;
        richieste += chiusa ? piano.richieste : contate;
      }
    } else {
      for (let g = massimo(da, ab.inizio); g <= fine; g = aggiungiGiorni(g, 1)) {
        if (!prevista(ab, g)) continue;
        const ok = fatta(ab, m.get(g));
        if (ok) fatte++;
        if (ok || g < oggi) richieste++;
      }
    }
  }
  return { fatte, richieste };
}

/**
 * Avanzamento di un macro obiettivo.
 * percentuale: 0–100, oppure null se manca il dato (mai uno zero inventato).
 * stato: 'raggiunto' (registrato, o appena raggiunto e da registrare: daRegistrare), 'scaduto', 'attivo'.
 */
export function avanzamento(ob, tutteLeAbitudini, registrazioni, oggi) {
  const collegate = tutteLeAbitudini.filter((a) => ob.abitudini?.includes(a.id));
  const traguardo = ob.traguardo == null ? null : Number(ob.traguardo);
  let percentuale = null, raggiunto = false;
  const r = { collegate, traguardo, valore: null, serie: null, fatte: null, richieste: null, rispettoPercentuale: null };

  if (ob.misura === 'numero') {
    r.valore = ob.valore == null ? null : Number(ob.valore);
    if (r.valore != null && traguardo) { percentuale = Math.min(100, (r.valore / traguardo) * 100); raggiunto = r.valore >= traguardo; }
  } else if (ob.misura === 'serie') {
    r.serie = serieCollegata(collegate, registrazioni, ob.inizio, oggi);
    if (r.serie != null && traguardo) { percentuale = Math.min(100, (r.serie / traguardo) * 100); raggiunto = r.serie >= traguardo; }
  } else if (ob.misura === 'percentuale') {
    if (collegate.length && ob.scadenza) {
      const x = rispetto(collegate, registrazioni, ob.inizio, ob.scadenza, oggi);
      r.fatte = x.fatte; r.richieste = x.richieste;
      if (x.richieste) {
        r.rispettoPercentuale = (x.fatte / x.richieste) * 100;
        percentuale = r.rispettoPercentuale;
        raggiunto = oggi > ob.scadenza && traguardo != null && r.rispettoPercentuale >= traguardo;
      }
    }
  } else if (ob.raggiunto_il) {
    percentuale = 100;
  }

  const giorniTotali = ob.scadenza ? giorniTra(ob.inizio, ob.scadenza) + 1 : null;
  const giornoCorrente = Math.max(1, giorniTra(ob.inizio, oggi) + 1);
  const mancano = ob.scadenza ? giorniTra(oggi, ob.scadenza) : null;
  let stato = 'attivo';
  if (ob.raggiunto_il) { stato = 'raggiunto'; percentuale = percentuale == null ? 100 : percentuale; }
  else if (raggiunto && ob.misura !== 'manuale') stato = 'raggiunto';
  else if (ob.scadenza && oggi > ob.scadenza) stato = 'scaduto';
  return {
    ...r, percentuale: percentuale == null ? null : Math.round(percentuale), stato,
    daRegistrare: stato === 'raggiunto' && !ob.raggiunto_il,
    giorniTotali, giornoCorrente: giorniTotali ? Math.min(giornoCorrente, giorniTotali) : giornoCorrente, mancano,
  };
}

/** Macro obiettivi che contano per il limite: non archiviati, né raggiunti né scaduti. */
export function attivi(obiettivi, tutteLeAbitudini, registrazioni, oggi) {
  return obiettivi.filter((o) => !o.archiviato && avanzamento(o, tutteLeAbitudini, registrazioni, oggi).stato === 'attivo');
}
