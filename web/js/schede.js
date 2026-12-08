// Regole delle schede delle abitudini (routine): sequenza, trigger suggerito, ripetizioni in calendario.
// Funzioni pure: lavorano su giorni 'AAAA-MM-GG' e orari 'HH:MM', non leggono l'orologio.

import { istanteDi } from './fuso.js';
import { giornoIso, GIORNI } from './abitudini.js';

export const DURATE = [30, 60, 90, 120, 180, 365];
export const DURATA_PREDEFINITA = 90;

/** 'HH:MM' da un orario dell'archivio ('07:30:00') o null. */
export const ora = (t) => (t ? String(t).slice(0, 5) : null);

/** Abitudini della scheda nell'ordine della sequenza (le archiviate restano fuori). */
export function sequenza(scheda, abitudini) {
  return abitudini
    .filter((a) => a.scheda_id === scheda.id && !a.archiviata)
    .sort((x, y) => (x.ordine_scheda ?? 0) - (y.ordine_scheda ?? 0) || String(x.creato_il).localeCompare(String(y.creato_il)));
}

/**
 * Trigger proposto per un'abitudine nella sequenza (metodo dell'aggancio: «dopo X faccio Y»).
 * La prima abitudine prende il trigger della scheda; le altre «Dopo: <abitudine precedente>».
 * Senza abitudineId: il trigger per una nuova abitudine messa in fondo.
 */
export function triggerSuggerito(scheda, abitudini, abitudineId = null) {
  const seq = sequenza(scheda, abitudini);
  const i = abitudineId ? seq.findIndex((a) => a.id === abitudineId) : seq.length;
  if (i <= 0) return scheda.trigger_testo || '';
  return `Dopo: ${seq[i - 1].nome}`;
}

/**
 * Nuovo ordine dopo aver spostato un'abitudine di un posto (-1 su, +1 giù): elenco di { id, ordine_scheda } da salvare.
 * I trigger proposti da Alfred (quello della scheda o «Dopo: <abitudine della scheda>») seguono il nuovo ordine
 * e compaiono come trigger_testo; quelli scritti a mano e quelli vuoti non si toccano.
 */
export function sposta(scheda, abitudini, abitudineId, verso) {
  const seq = sequenza(scheda, abitudini);
  const i = seq.findIndex((a) => a.id === abitudineId), j = i + verso;
  if (i < 0 || j < 0 || j >= seq.length) return [];
  const nomi = new Set(seq.map((a) => a.nome));
  const proposto = (t) => !!t && (t === scheda.trigger_testo || (t.startsWith('Dopo: ') && nomi.has(t.slice(6))));
  [seq[i], seq[j]] = [seq[j], seq[i]];
  return seq.map((a, n) => {
    const nuovo = n === 0 ? (scheda.trigger_testo || '') : `Dopo: ${seq[n - 1].nome}`;
    const t = a.trigger_testo ?? '';
    return proposto(t) && t !== nuovo ? { id: a.id, ordine_scheda: n, trigger_testo: nuovo } : { id: a.id, ordine_scheda: n };
  });
}

/** La scheda va in calendario? Serve orario di inizio e fine e almeno un giorno. */
export const inCalendario = (s) => !s.archiviata && !!s.ora_inizio && !!s.ora_fine && (s.giorni || []).length > 0;

/** Ripetizioni delle schede nei giorni indicati, con istanti di inizio e fine (fuso di Roma). */
export function ripetizioni(schede, giorni) {
  const elenco = [];
  for (const s of schede) {
    if (!inCalendario(s)) continue;
    for (const g of giorni) {
      if (!s.giorni.includes(giornoIso(g))) continue;
      elenco.push({ scheda: s, giorno: g, inizio: istanteDi(g, ora(s.ora_inizio)).toISOString(), fine: istanteDi(g, ora(s.ora_fine)).toISOString() });
    }
  }
  return elenco;
}

/** 'lun, mer, ven' oppure 'ogni giorno' / 'dal lunedì al venerdì'. */
export function giorniTesto(giorni = []) {
  if (giorni.length === 7) return 'ogni giorno';
  if (giorni.length === 5 && [1, 2, 3, 4, 5].every((g) => giorni.includes(g))) return 'dal lunedì al venerdì';
  return GIORNI.filter(([n]) => giorni.includes(n)).map(([, t]) => t).join(', ');
}

/** '07:00–07:45', solo inizio, oppure null. */
export function orarioTesto(x) {
  const a = ora(x.ora_inizio), b = ora(x.ora_fine);
  if (a && b) return `${a}–${b}`;
  return a ? `dalle ${a}` : null;
}
