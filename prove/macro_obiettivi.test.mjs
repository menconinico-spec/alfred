// Prove delle regole dei macro obiettivi. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { avanzamento, serieCollegata, rispetto, giorniTra, attivi } from '../web/js/macro_obiettivi.js';

// Il 2 novembre 2026 è un lunedì.
const quotidiana = { id: 'q', frequenza: 'giorni', giorni: [1, 2, 3, 4, 5, 6, 7], volte_settimana: 3, obiettivo: 'spunta', quantita: 1, inizio: '2026-11-02' };
const treVolte = { ...quotidiana, id: 't', frequenza: 'volte_settimana', volte_settimana: 3 };
const reg = (id, giorni) => giorni.map((g) => ({ abitudine_id: id, giorno: g, valore: 1 }));
const giorniDal = (da, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${da}T12:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
const ob = (campi) => ({ id: 'o', titolo: 'Prova', misura: 'manuale', traguardo: null, valore: null, abitudini: [], inizio: '2026-11-02', scadenza: null, raggiunto_il: null, archiviato: false, ...campi });

test('giorni tra due date', () => {
  assert.equal(giorniTra('2026-12-01', '2026-12-31'), 30);
  assert.equal(giorniTra('2026-03-28', '2026-03-30'), 2); // passaggio all'ora legale
});

test('numero da raggiungere: senza valore nessuna percentuale inventata', () => {
  const a = avanzamento(ob({ misura: 'numero', traguardo: 200 }), [], [], '2026-11-10');
  assert.equal(a.percentuale, null);
  assert.equal(a.stato, 'attivo');
  const b = avanzamento(ob({ misura: 'numero', traguardo: 200, valore: 64 }), [], [], '2026-11-10');
  assert.equal(b.percentuale, 32);
  const c = avanzamento(ob({ misura: 'numero', traguardo: 200, valore: 210 }), [], [], '2026-11-10');
  assert.equal(c.percentuale, 100);
  assert.equal(c.stato, 'raggiunto');
  assert.equal(c.daRegistrare, true);
});

test('serie: giorni di fila dall\'ultimo giorno mancato; oggi non fatto non interrompe', () => {
  const r = reg('q', ['2026-11-02', '2026-11-03', '2026-11-05', '2026-11-06', '2026-11-07']);
  assert.equal(serieCollegata([quotidiana], r, '2026-11-02', '2026-11-08'), 3); // manca il 4: 5, 6, 7
  assert.equal(serieCollegata([quotidiana], [...r, ...reg('q', ['2026-11-08'])], '2026-11-02', '2026-11-08'), 4); // oggi fatto conta
  assert.equal(serieCollegata([], r, '2026-11-02', '2026-11-08'), null);
});

test('serie con un\'abitudine a volte a settimana: manca solo a settimana chiusa senza le volte richieste', () => {
  const r = reg('t', ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-10']); // 3 la prima settimana, 1 la seconda
  assert.equal(serieCollegata([treVolte], r, '2026-11-02', '2026-11-12'), 11); // seconda settimana in corso
  assert.equal(serieCollegata([treVolte], r, '2026-11-02', '2026-11-17'), 2);  // domenica 15 mancata: si riparte dal 16 (16 e 17)
});

test('serie: raggiunta al traguardo e non persa dopo, una volta registrata', () => {
  const r = reg('q', giorniDal('2026-11-02', 10));
  const o = ob({ misura: 'serie', traguardo: 10, abitudini: ['q'] });
  const a = avanzamento(o, [quotidiana], r, '2026-11-11');
  assert.equal(a.serie, 10);
  assert.equal(a.stato, 'raggiunto');
  const dopo = avanzamento({ ...o, raggiunto_il: '2026-11-11' }, [quotidiana], r, '2026-11-20');
  assert.equal(dopo.stato, 'raggiunto');
  assert.equal(dopo.daRegistrare, false);
});

test('rispetto: le spunte in più nella settimana non contano, la settimana in corso non penalizza', () => {
  const r = reg('t', ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-10']); // 4 la prima (una in più), 1 la seconda
  assert.deepEqual(rispetto([treVolte], r, '2026-11-02', '2026-11-29', '2026-11-11'), { fatte: 4, richieste: 4 });
  assert.deepEqual(rispetto([treVolte], r, '2026-11-02', '2026-11-29', '2026-11-17'), { fatte: 4, richieste: 6 });
});

test('percentuale: raggiunto solo a periodo finito e sopra la soglia, altrimenti scaduto', () => {
  const o = ob({ misura: 'percentuale', traguardo: 80, abitudini: ['q'], inizio: '2026-11-02', scadenza: '2026-11-11' }); // 10 giorni
  const nove = reg('q', giorniDal('2026-11-02', 9));
  const durante = avanzamento(o, [quotidiana], nove, '2026-11-08');
  assert.equal(durante.percentuale, 100);
  assert.equal(durante.stato, 'attivo');
  assert.equal(durante.giornoCorrente, 7);
  assert.equal(durante.giorniTotali, 10);
  assert.equal(avanzamento(o, [quotidiana], nove, '2026-11-12').stato, 'raggiunto'); // 9 su 10 = 90%
  assert.equal(avanzamento(o, [quotidiana], reg('q', giorniDal('2026-11-02', 5)), '2026-11-12').stato, 'scaduto'); // 50%
});

test('manuale: raggiunto solo quando è segnato', () => {
  assert.equal(avanzamento(ob({}), [], [], '2026-11-10').percentuale, null);
  const a = avanzamento(ob({ raggiunto_il: '2026-11-09' }), [], [], '2026-11-10');
  assert.equal(a.percentuale, 100);
  assert.equal(a.stato, 'raggiunto');
});

test('attivi: esclusi archiviati, raggiunti e scaduti', () => {
  const lista = [ob({ id: '1' }), ob({ id: '2', archiviato: true }), ob({ id: '3', raggiunto_il: '2026-11-03' }), ob({ id: '4', scadenza: '2026-11-05' })];
  assert.deepEqual(attivi(lista, [], [], '2026-11-10').map((o) => o.id), ['1']);
});
