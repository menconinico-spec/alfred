// Regole pure del riepilogo del giorno (schermata principale e widget): attività di oggi in ordine di priorità,
// attività rimaste indietro, percentuale di completamento del giorno e della settimana.
// Nessun accesso all'archivio: ricevono i dati e restituiscono risultati. Provate da prove/riepilogo.test.mjs.

import { giornoRoma, aggiungiGiorni, lunediDi, istanteDi } from './fuso.js';
import { eAperta } from './stato.js';

const ms = (x) => new Date(x).getTime();

/** Blocchi che contano come «programmati»: scritti, in attesa di scrittura, svolti o saltati. */
const PROGRAMMATI = ['in_calendario', 'da_scrivere', 'svolto', 'saltato'];

/**
 * Priorità dalla matrice di Eisenhower: 1 importante e urgente, 2 importante, 3 urgente,
 * 4 né l'uno né l'altro, 5 non ancora valutata.
 */
export function priorita(a) {
  if (a.importante == null || a.urgente == null) return 5;
  if (a.importante && a.urgente) return 1;
  if (a.importante) return 2;
  if (a.urgente) return 3;
  return 4;
}

export const ETICHETTE_PRIORITA = { 1: 'Subito', 2: 'Importante', 3: 'Urgente', 4: 'Quando puoi', 5: 'Da valutare' };

const nelGiorno = (b, giorno) => giornoRoma(b.inizio) === giorno;

/**
 * Attività aperte da fare oggi: con un blocco programmato oggi oppure con scadenza oggi.
 * Ordine: priorità, poi orario del primo blocco di oggi (senza orario in fondo), poi titolo.
 * Ogni voce dice se un blocco di oggi è già finito senza conferma.
 */
export function daFareOggi(attivita, blocchi, oggi, adesso = new Date()) {
  const voci = [];
  for (const a of attivita) {
    if (!eAperta(a)) continue;
    const diOggi = blocchi.filter((b) => b.attivita_id === a.id && ['in_calendario', 'da_scrivere', 'svolto'].includes(b.stato) && nelGiorno(b, oggi))
      .sort((x, y) => ms(x.inizio) - ms(y.inizio));
    if (!diOggi.length && a.scadenza !== oggi) continue;
    voci.push({
      attivita: a,
      priorita: priorita(a),
      blocco: diOggi.find((b) => b.stato !== 'svolto') || diOggi[0] || null,
      daConfermare: diOggi.some((b) => b.stato === 'in_calendario' && ms(b.fine) <= ms(adesso)),
      scadeOggi: a.scadenza === oggi,
    });
  }
  return voci.sort((x, y) => x.priorita - y.priorita
    || (x.blocco ? ms(x.blocco.inizio) : Infinity) - (y.blocco ? ms(y.blocco.inizio) : Infinity)
    || x.attivita.titolo.localeCompare(y.attivita.titolo, 'it'));
}

/**
 * Attività aperte rimaste indietro (escluse quelle già da fare oggi):
 * scadenza passata, oppure un blocco di un giorno precedente saltato, rimosso in Google o finito senza conferma,
 * senza alcun blocco futuro che le recuperi. Ordine: priorità, poi la più vecchia.
 */
export function rimasteIndietro(attivita, blocchi, oggi, adesso = new Date()) {
  const oggiIds = new Set(daFareOggi(attivita, blocchi, oggi, adesso).map((v) => v.attivita.id));
  const inizioOggi = ms(istanteDi(oggi));
  const voci = [];
  for (const a of attivita) {
    if (!eAperta(a) || oggiIds.has(a.id)) continue;
    const propri = blocchi.filter((b) => b.attivita_id === a.id);
    const futuro = propri.some((b) => ['in_calendario', 'da_scrivere'].includes(b.stato) && ms(b.fine) > ms(adesso));
    const mancati = propri.filter((b) => ms(b.fine) <= inizioOggi && ['saltato', 'rimosso_in_google', 'in_calendario'].includes(b.stato));
    const scaduta = a.scadenza && a.scadenza < oggi;
    if (!scaduta && (futuro || !mancati.length)) continue;
    const dal = [scaduta ? a.scadenza : null, ...mancati.map((b) => giornoRoma(b.inizio))].filter(Boolean).sort()[0];
    voci.push({ attivita: a, priorita: priorita(a), dal, motivo: scaduta ? 'scadenza passata' : 'blocco non svolto' });
  }
  return voci.sort((x, y) => x.priorita - y.priorita || x.dal.localeCompare(y.dal));
}

/**
 * Completamento di un periodo [da, a): blocchi svolti (confermati) sul totale dei blocchi programmati nel periodo.
 * `percentuale` è null quando non c'è nulla di programmato: nessuno zero inventato.
 * `daConfermare`: blocchi finiti di cui manca la conferma (contano nel totale, non tra i fatti).
 */
export function completamento(blocchi, da, a, adesso = new Date()) {
  const nel = blocchi.filter((b) => PROGRAMMATI.includes(b.stato) && ms(b.inizio) >= ms(da) && ms(b.inizio) < ms(a));
  const fatti = nel.filter((b) => b.stato === 'svolto').length;
  return {
    fatti,
    totale: nel.length,
    percentuale: nel.length ? Math.round((fatti / nel.length) * 100) : null,
    daConfermare: nel.filter((b) => b.stato === 'in_calendario' && ms(b.fine) <= ms(adesso)).length,
  };
}

export const completamentoGiorno = (blocchi, giorno, adesso) =>
  completamento(blocchi, istanteDi(giorno), istanteDi(aggiungiGiorni(giorno, 1)), adesso);

export const completamentoSettimana = (blocchi, giorno, adesso) =>
  completamento(blocchi, istanteDi(lunediDi(giorno)), istanteDi(aggiungiGiorni(lunediDi(giorno), 7)), adesso);

/** Frase di Alfred.app alle aperture successive alla prima della giornata (stessa frase in app-mac/Alfred.swift). */
export const FRASE_RITORNO = 'Ben trovato Signore, a sua disposizione per raggiungere gli obiettivi.';

/**
 * Saluto della schermata principale (e frase di Alfred.app) secondo l'ora di Roma.
 * 6–12 mattina e 12–19 pomeriggio con Back in Black; 19–22 sera con musica classica; dalle 22 alle 6 silenzio.
 */
export function fasciaAccoglienza(ora) {
  if (ora >= 6 && ora < 12) return { fascia: 'mattina', saluto: 'Buongiorno Signore', frase: 'Buongiorno Signore, oggi sarà una grande giornata! Come posso esserti utile?', musica: 'mattina' };
  if (ora >= 12 && ora < 19) return { fascia: 'pomeriggio', saluto: 'Buon pomeriggio Signore', frase: 'Buon pomeriggio Signore, oggi sarà una grande giornata! Come posso esserti utile?', musica: 'mattina' };
  if (ora >= 19 && ora < 22) return { fascia: 'sera', saluto: 'Buonasera Signore', frase: 'Buonasera Signore, rendiamo questa serata produttiva.', musica: 'sera' };
  return { fascia: 'notte', saluto: 'Buonanotte Signore', frase: null, musica: null };
}
