// Prova con Google Calendar reale delle routine (schede delle abitudini).
// Usa l'utente reale, perché Google è collegato a lui, ma solo dati fittizi e solo il calendario «Alfred prova».
// Alla fine toglie tutto ciò che ha creato: evento in Google, scheda, abitudini, righe di cronologia.
//
//   node prove/routine.prova.mjs           prova completa
//   node prove/routine.prova.mjs pulisci   toglie soltanto ciò che una prova interrotta ha lasciato
import { sessioneUtilizzatore, chiudiSessione, funzioneCome, archivioCome, archivioDiServizio, esito, tutteRiuscite } from './attrezzi.mjs';
import { giornoRoma } from '../web/js/fuso.js';

const TITOLO = 'PROVA automatica routine (dati fittizi)';
const sessione = await sessioneUtilizzatore();
const arch = archivioCome(sessione);
const fn = funzioneCome(sessione);
const uid = sessione.user.id;
const q = encodeURIComponent;

async function pulisci() {
  const schede = await arch(`abitudini_schede?titolo=like.${q('PROVA automatica routine*')}&select=id,google_evento_id`);
  for (const s of schede) {
    if (s.google_evento_id) await fn('togli_scheda', { scheda_id: s.id }).catch((e) => console.log('togli_scheda:', e.message));
    await arch(`abitudini?scheda_id=eq.${s.id}`, 'DELETE');
    await arch(`abitudini_schede?id=eq.${s.id}`, 'DELETE');
  }
  await arch(`cronologia?tipo=like.routine_*&dettaglio->>titolo=like.${q('PROVA automatica routine*')}`, 'DELETE');
  return schede.length;
}

/** Rilegge da capo il calendario di prova: quanti eventi estranei (né blocchi né routine) contiene. */
async function rilettura() {
  await archivioDiServizio(`sincronizzazione?proprietario=eq.${uid}`, 'PATCH', { token_sync: null });
  return fn('sincronizza');
}

try {
  if (process.argv[2] === 'pulisci') {
    console.log(`Tolte ${await pulisci()} schede di prova.`);
  } else {
    await pulisci();
    const prima = await rilettura(); // se Google non è collegato qui si ferma, con il motivo

    const [s] = await arch('abitudini_schede', 'POST', {
      titolo: TITOLO, tema: 'Corpo', trigger_testo: 'Appena suona la sveglia', trigger_ora: '06:25',
      ora_inizio: '06:30', ora_fine: '07:00', giorni: [1, 3, 5],
    });
    await arch('abitudini', 'POST', [
      { nome: 'PROVA passo uno', scheda_id: s.id, ordine_scheda: 0, inizio: giornoRoma(new Date()) },
      { nome: 'PROVA passo due', scheda_id: s.id, ordine_scheda: 1, inizio: giornoRoma(new Date()) },
    ]);
    const idAtteso = s.id.replaceAll('-', '');

    // 1. Prima scrittura: evento che si ripete lun, mer, ven dalle 6:30 alle 7:00, ora di Roma
    const r1 = await fn('scrivi_scheda', { scheda_id: s.id });
    esito('R1', 'La scheda diventa un evento che si ripete nel calendario «Alfred prova»',
      r1.evento?.id === idAtteso && r1.scheda?.google_evento_id === idAtteso
        && JSON.stringify(r1.evento.ripetizione) === '["RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR"]'
        && /T06:30:00/.test(r1.evento.inizio?.dateTime) && /T07:00:00/.test(r1.evento.fine?.dateTime) && r1.evento.inizio?.timeZone === 'Europe/Rome',
      `evento ${JSON.stringify(r1.evento)}`);

    // 2. Seconda richiesta uguale: stesso evento, nessun doppione
    const r2 = await fn('scrivi_scheda', { scheda_id: s.id });
    esito('R2', 'Una seconda scrittura aggiorna lo stesso evento, non ne crea un altro',
      r2.evento?.id === idAtteso && r2.scheda?.google_evento_id === idAtteso, `evento ${r2.evento?.id}`);

    // 3. Cambio di orario e di giorni: ogni giorno, fino alle 7:15
    await arch(`abitudini_schede?id=eq.${s.id}`, 'PATCH', { ora_fine: '07:15', giorni: [1, 2, 3, 4, 5, 6, 7] });
    const r3 = await fn('scrivi_scheda', { scheda_id: s.id });
    esito('R3', 'Il cambio di orario e di giorni arriva in Google',
      r3.evento?.id === idAtteso && JSON.stringify(r3.evento.ripetizione) === '["RRULE:FREQ=DAILY"]' && /T07:15:00/.test(r3.evento.fine?.dateTime),
      `ripetizione ${JSON.stringify(r3.evento?.ripetizione)}, fine ${r3.evento?.fine?.dateTime}`);

    // 4. La rilettura del calendario non scambia la routine per un impegno estraneo né per un blocco
    const dopo = await rilettura();
    esito('R4', 'La rilettura del calendario non conta la routine fra gli eventi estranei',
      dopo.eventi_non_di_alfred === prima.eventi_non_di_alfred && dopo.modifiche.length === 0,
      `estranei prima ${prima.eventi_non_di_alfred}, dopo ${dopo.eventi_non_di_alfred}; modifiche ${JSON.stringify(dopo.modifiche)}`);

    // 5. Evento cambiato in Google (simulato con un'etichetta di versione vecchia): Alfred non sovrascrive senza permesso
    await archivioDiServizio(`abitudini_schede?id=eq.${s.id}`, 'PATCH', { google_etag: '"versione-vecchia"' });
    const r5 = await fn('scrivi_scheda', { scheda_id: s.id });
    const r5b = await fn('scrivi_scheda', { scheda_id: s.id, forza: true });
    esito('R5', 'Se l\'evento è cambiato in Google, Alfred si ferma; con il permesso riscrive',
      r5.conflitto === true && r5b.evento?.id === idAtteso, `senza permesso ${JSON.stringify(r5)}; con permesso evento ${r5b.evento?.id}`);

    // 6. Tolta dal calendario: la scheda resta, senza evento
    const r6 = await fn('togli_scheda', { scheda_id: s.id });
    const r6b = await fn('togli_scheda', { scheda_id: s.id });
    const cronaca = await arch(`cronologia?tipo=like.routine_*&dettaglio->>titolo=eq.${q(TITOLO)}&select=tipo&order=id`);
    esito('R6', 'La routine si toglie da Google e la scheda resta; la cronologia registra ogni passo',
      r6.scheda?.google_evento_id === null && r6b.gia_tolta === true
        && cronaca.map((c) => c.tipo).join(',') === 'routine_scritta,routine_aggiornata,routine_aggiornata,routine_aggiornata,routine_tolta',
      `dopo: evento ${r6.scheda?.google_evento_id}; seconda richiesta ${JSON.stringify(r6b.gia_tolta)}; cronologia ${cronaca.map((c) => c.tipo).join(', ')}`);
  }
} catch (e) {
  esito('!', 'La prova si è interrotta', false, e.message);
} finally {
  if (process.argv[2] !== 'pulisci') await pulisci().catch((e) => console.log('pulizia non riuscita:', e.message));
  await chiudiSessione(sessione);
}
process.exit(tutteRiuscite() ? 0 : 1);
