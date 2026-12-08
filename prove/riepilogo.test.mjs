// Prove delle regole del riepilogo del giorno. Avvio: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { daRoma } from '../web/js/fuso.js';
import {
  priorita, daFareOggi, rimasteIndietro, completamentoGiorno, completamentoSettimana, fasciaAccoglienza,
} from '../web/js/riepilogo.js';

const OGGI = '2026-11-30'; // lunedì
const ADESSO = daRoma(2026, 11, 30, 12, 0);
const att = (id, campi = {}) => ({ id, tipo: 'attivita', titolo: id, stato: 'da_fare', importante: null, urgente: null, scadenza: null, ...campi });
const blocco = (id, attivita_id, g, oraDa, oraA, stato = 'in_calendario') => {
  const [a, m, gg] = g.split('-').map(Number);
  return { id, attivita_id, inizio: daRoma(a, m, gg, oraDa).toISOString(), fine: daRoma(a, m, gg, oraA).toISOString(), stato };
};

test('priorità dalla matrice: subito, importante, urgente, resto, da valutare', () => {
  assert.equal(priorita(att('a', { importante: true, urgente: true })), 1);
  assert.equal(priorita(att('a', { importante: true, urgente: false })), 2);
  assert.equal(priorita(att('a', { importante: false, urgente: true })), 3);
  assert.equal(priorita(att('a', { importante: false, urgente: false })), 4);
  assert.equal(priorita(att('a', { importante: true })), 5);
});

test('da fare oggi: blocco di oggi o scadenza oggi, in ordine di priorità e poi di orario', () => {
  const attivita = [
    att('tardi-urgente', { importante: true, urgente: true }),
    att('presto-urgente', { importante: true, urgente: true }),
    att('importante', { importante: true, urgente: false }),
    att('scade-oggi', { scadenza: OGGI }),
    att('domani'),
    att('completata', { stato: 'completata' }),
  ];
  const blocchi = [
    blocco('b1', 'tardi-urgente', OGGI, 16, 17),
    blocco('b2', 'presto-urgente', OGGI, 9, 10),
    blocco('b3', 'importante', OGGI, 8, 9),
    blocco('b4', 'domani', '2026-12-01', 9, 10),
    blocco('b5', 'completata', OGGI, 10, 11),
  ];
  const voci = daFareOggi(attivita, blocchi, OGGI, ADESSO);
  assert.deepEqual(voci.map((v) => v.attivita.id), ['presto-urgente', 'tardi-urgente', 'importante', 'scade-oggi']);
  assert.equal(voci[0].daConfermare, true); // 9–10 finito alle 12 senza conferma
  assert.equal(voci[1].daConfermare, false);
  assert.equal(voci[3].blocco, null);
  assert.equal(voci[3].scadeOggi, true);
});

test('rimaste indietro: scadenza passata o blocco mancato senza recupero futuro', () => {
  const attivita = [
    att('scaduta', { scadenza: '2026-11-27' }),
    att('saltata', { importante: true, urgente: true }),
    att('saltata-ma-ripianificata'),
    att('mai-pianificata'),
    att('fatta-ieri'),
  ];
  const blocchi = [
    blocco('s1', 'saltata', '2026-11-28', 9, 10, 'saltato'),
    blocco('s2', 'saltata-ma-ripianificata', '2026-11-28', 9, 10, 'saltato'),
    blocco('s3', 'saltata-ma-ripianificata', '2026-12-02', 9, 10),
    blocco('s4', 'fatta-ieri', '2026-11-29', 9, 10, 'svolto'),
  ];
  const voci = rimasteIndietro(attivita, blocchi, OGGI, ADESSO);
  assert.deepEqual(voci.map((v) => v.attivita.id), ['saltata', 'scaduta']);
  assert.equal(voci[0].dal, '2026-11-28');
  assert.equal(voci[1].motivo, 'scadenza passata');
});

test('completamento: svolti sul totale programmato; niente programmato = nessuna percentuale', () => {
  const blocchi = [
    blocco('g1', 'x', OGGI, 8, 9, 'svolto'),
    blocco('g2', 'x', OGGI, 9, 10), // finito, da confermare
    blocco('g3', 'x', OGGI, 15, 16),
    blocco('g4', 'x', OGGI, 17, 18, 'annullato'),
    blocco('w1', 'x', '2026-12-02', 9, 10, 'svolto'),
    blocco('w2', 'x', '2026-12-03', 9, 10, 'saltato'),
    blocco('fuori', 'x', '2026-12-08', 9, 10, 'svolto'),
  ];
  const g = completamentoGiorno(blocchi, OGGI, ADESSO);
  assert.deepEqual(g, { fatti: 1, totale: 3, percentuale: 33, daConfermare: 1 });
  const s = completamentoSettimana(blocchi, OGGI, ADESSO);
  assert.equal(s.fatti, 2); assert.equal(s.totale, 5); assert.equal(s.percentuale, 40);
  assert.equal(completamentoGiorno([], OGGI, ADESSO).percentuale, null);
});

test('accoglienza: brano del mattino dalle 6 alle 19, musica classica dalle 19 alle 22, silenzio dopo', () => {
  assert.equal(fasciaAccoglienza(5).musica, null);
  assert.equal(fasciaAccoglienza(6).musica, 'mattina');
  assert.match(fasciaAccoglienza(6).frase, /^Buongiorno Signore, oggi sarà una grande giornata!/);
  assert.equal(fasciaAccoglienza(18).musica, 'mattina');
  assert.equal(fasciaAccoglienza(13).fascia, 'mattina'); // buongiorno fino alle 14
  assert.equal(fasciaAccoglienza(14).fascia, 'pomeriggio');
  assert.equal(fasciaAccoglienza(19).musica, 'sera');
  assert.equal(fasciaAccoglienza(19).frase, 'Buonasera Signore, rendiamo questa serata produttiva.');
  assert.equal(fasciaAccoglienza(21).musica, 'sera');
  assert.equal(fasciaAccoglienza(22).musica, null);
  assert.equal(fasciaAccoglienza(22).frase, null);
});
