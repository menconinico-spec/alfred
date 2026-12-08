// Prove delle regole dello storico dell'anno. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  abitudiniFiltrate, sceltaFiltri, anniDisponibili, giornoStorico, mappeDi, mappaAnno, mesiAnno, rispettoAnno,
  volteFatteAnno, serieMiglioreAnno, pomodoriMesi, traguardiAnno,
} from '../web/js/storico.js';
import { perGiorno } from '../web/js/abitudini.js';

// Il 2 novembre 2026 è un lunedì; il 1° gennaio 2026 è un giovedì.
const quotidiana = { id: 'q', nome: 'Quotidiana', tema: 'Corpo', frequenza: 'giorni', giorni: [1, 2, 3, 4, 5, 6, 7], volte_settimana: 3, obiettivo: 'spunta', quantita: 1, inizio: '2026-11-02' };
const lunMerVen = { ...quotidiana, id: 'l', nome: 'Lun Mer Ven', tema: 'Mente', giorni: [1, 3, 5] };
const treVolte = { ...quotidiana, id: 't', nome: 'Tre volte', tema: 'Spirito', frequenza: 'volte_settimana', volte_settimana: 3 };
const reg = (id, giorni) => giorni.map((g) => ({ abitudine_id: id, giorno: g, valore: 1 }));

test('filtro: tutte senza le archiviate, per tema, singola abitudine; scelte in ordine', () => {
  const arch = { ...quotidiana, id: 'a', nome: 'Archiviata', archiviata: true };
  const mano = { ...quotidiana, id: 'm', nome: 'Scritta a mano', tema: 'Famiglia' };
  const tutte = [mano, treVolte, quotidiana, arch, lunMerVen];
  assert.deepEqual(abitudiniFiltrate(tutte).map((a) => a.id), ['m', 't', 'q', 'l']);
  assert.deepEqual(abitudiniFiltrate(tutte, 'tema:Corpo').map((a) => a.id), ['q']);
  assert.deepEqual(abitudiniFiltrate(tutte, 'abitudine:l').map((a) => a.id), ['l']);
  assert.deepEqual(abitudiniFiltrate(tutte, 'abitudine:a'), []); // archiviata: fuori
  assert.deepEqual(sceltaFiltri(tutte).map(([k]) => k),
    ['tutte', 'tema:Corpo', 'tema:Mente', 'tema:Spirito', 'tema:Famiglia', 'abitudine:m', 'abitudine:t', 'abitudine:q', 'abitudine:l']);
});

test('anni disponibili: dal primo inizio all\'anno di oggi', () => {
  assert.deepEqual(anniDisponibili([{ ...quotidiana, inizio: '2024-05-01' }, quotidiana], '2026-12-08'), [2024, 2025, 2026]);
  assert.deepEqual(anniDisponibili([], '2026-12-08'), [2026]);
});

test('giorno: futuro e prima delle abitudini vuoti, nessuna prevista = libero, livelli dal nulla al tutto', () => {
  const ab = [quotidiana, lunMerVen, treVolte];
  const m = mappeDi(ab, [...reg('q', ['2026-11-03', '2026-11-04']), ...reg('l', ['2026-11-04']), ...reg('t', ['2026-11-07'])]);
  assert.equal(giornoStorico(ab, m, '2026-11-20', '2026-11-10').stato, 'futuro');
  assert.equal(giornoStorico(ab, m, '2026-11-01', '2026-11-10').stato, 'vuoto');
  // lun 2: quotidiana e lun/mer/ven previste, nulla fatto → livello 0, entrambe mancate; la tre volte non fatta non conta
  const lun = giornoStorico(ab, m, '2026-11-02', '2026-11-10');
  assert.equal(lun.stato, 'previsto'); assert.equal(lun.previste, 2); assert.equal(lun.fatte, 0); assert.equal(lun.livello, 0);
  assert.deepEqual(lun.voci.map((v) => `${v.abitudine.id}:${v.esito}`), ['q:mancata', 'l:mancata', 't:libera']);
  // mar 3: solo la quotidiana prevista e fatta → 100%
  const mar = giornoStorico(ab, m, '2026-11-03', '2026-11-10');
  assert.equal(mar.percentuale, 100); assert.equal(mar.livello, 4);
  // mer 4: entrambe fatte
  assert.equal(giornoStorico(ab, m, '2026-11-04', '2026-11-10').livello, 4);
  // ven 6: quotidiana mancata, lun/mer/ven mancata → 0
  assert.equal(giornoStorico(ab, m, '2026-11-06', '2026-11-10').livello, 0);
  // sab 7: quotidiana mancata, tre volte fatta → 1 di 2 = 50% (livello 2)
  const sab = giornoStorico(ab, m, '2026-11-07', '2026-11-10');
  assert.equal(sab.previste, 2); assert.equal(sab.fatte, 1); assert.equal(sab.livello, 2);
  // oggi non ancora fatto: «da fare», non «mancata»
  const oggi = giornoStorico(ab, m, '2026-11-10', '2026-11-10');
  assert.equal(oggi.stato, 'oggi');
  assert.equal(oggi.voci.find((v) => v.abitudine.id === 'q').esito, 'da-fare');
  // solo una lun/mer/ven fatta di martedì: giorno libero con la spunta «in più»
  const solo = [lunMerVen];
  const s = giornoStorico(solo, mappeDi(solo, reg('l', ['2026-11-03'])), '2026-11-03', '2026-11-10');
  assert.equal(s.stato, 'libero'); assert.equal(s.percentuale, null); assert.equal(s.voci[0].esito, 'in-piu');
});

test('giorno: livelli intermedi (1 di 3 = livello 1, 2 di 3 = livello 3)', () => {
  const tre = ['a', 'b', 'c'].map((id) => ({ ...quotidiana, id }));
  const uno = giornoStorico(tre, mappeDi(tre, reg('a', ['2026-11-05'])), '2026-11-05', '2026-11-10');
  assert.equal(uno.percentuale, 33); assert.equal(uno.livello, 1);
  const duo = giornoStorico(tre, mappeDi(tre, [...reg('a', ['2026-11-05']), ...reg('b', ['2026-11-05'])]), '2026-11-05', '2026-11-10');
  assert.equal(duo.percentuale, 67); assert.equal(duo.livello, 3);
});

test('mappa dell\'anno: settimane da lunedì, giorni fuori dall\'anno vuoti, etichette dei mesi', () => {
  const { settimane, mesi } = mappaAnno([quotidiana], [], 2026, '2026-12-08');
  assert.equal(settimane.length, 53);
  assert.deepEqual(settimane[0].slice(0, 3), [null, null, null]); // 29, 30, 31 dicembre 2025
  assert.equal(settimane[0][3].giorno, '2026-01-01');
  assert.equal(settimane.flat().filter(Boolean).length, 365);
  assert.deepEqual(mesi[0], { mese: 1, colonna: 0 });
  assert.deepEqual(mesi[1], { mese: 2, colonna: 4 }); // 1° febbraio 2026 è domenica
  assert.equal(mesi.length, 12);
  assert.equal(settimane[0][3].stato, 'vuoto'); // la quotidiana inizia il 2 novembre
  const dicembre = settimane.flat().find((g) => g?.giorno === '2026-12-20');
  assert.equal(dicembre.stato, 'futuro');
});

test('mesi: niente percentuale inventata prima dell\'inizio, futuro segnato, spunte in più escluse', () => {
  // quotidiana dal 2 novembre: fatte 10 volte su 30 giorni passati di novembre
  const fatte = Array.from({ length: 10 }, (_, i) => `2026-11-${String(i + 2).padStart(2, '0')}`);
  const mesi = mesiAnno([quotidiana], reg('q', fatte), 2026, '2026-12-01');
  assert.equal(mesi[9].percentuale, null); // ottobre: nulla da fare
  assert.equal(mesi[10].fatte, 10); assert.equal(mesi[10].richieste, 29); assert.equal(mesi[10].percentuale, 34);
  assert.equal(mesi[11].futuro, false); assert.equal(mesi[11].richieste, 0); // oggi 1° dicembre, non fatto: non conta ancora
  assert.equal(mesiAnno([quotidiana], [], 2026, '2026-11-30')[11].futuro, true);
  // tre volte a settimana: 5 spunte in una settimana chiusa contano 3 su 3
  const sett = mesiAnno([treVolte], reg('t', ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06']), 2026, '2026-11-09');
  assert.equal(sett[10].fatte, 3); assert.equal(sett[10].richieste, 3);
  const anno = rispettoAnno([quotidiana], reg('q', fatte), 2026, '2026-12-01');
  assert.equal(anno.percentuale, 34);
  assert.equal(rispettoAnno([quotidiana], [], 2027, '2026-12-01').percentuale, null);
});

test('serie migliore dentro l\'anno: si ferma al 1° gennaio, oggi non interrompe', () => {
  const ab = { ...quotidiana, inizio: '2025-12-28' };
  const giorni = ['2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06'];
  const m = perGiorno(reg('q', giorni), 'q');
  assert.deepEqual(serieMiglioreAnno(ab, m, 2025, '2026-02-01'), { migliore: 4, unita: 'giorni' });
  assert.deepEqual(serieMiglioreAnno(ab, m, 2026, '2026-02-01'), { migliore: 3, unita: 'giorni' });
  assert.equal(serieMiglioreAnno(ab, m, 2026, '2026-01-07').migliore, 3);
  // settimane: due settimane riuscite di fila, la corrente non ancora
  const t = { ...treVolte, inizio: '2026-11-02' };
  const mt = perGiorno(reg('t', ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-16']), 't');
  assert.deepEqual(serieMiglioreAnno(t, mt, 2026, '2026-11-17'), { migliore: 2, unita: 'settimane' });
});

test('volte fatte nell\'anno e pomodori per mese (giorno di Roma)', () => {
  const q = { ...quotidiana, obiettivo: 'quantita', quantita: 5, inizio: '2025-12-01' };
  const r = [{ abitudine_id: 'q', giorno: '2025-12-31', valore: 5 }, { abitudine_id: 'q', giorno: '2026-01-02', valore: 5 },
    { abitudine_id: 'q', giorno: '2026-01-03', valore: 2 }, { abitudine_id: 'x', giorno: '2026-01-04', valore: 1 }];
  assert.equal(volteFatteAnno([q], r, 2026), 1); // quantità non raggiunta e abitudine estranea escluse
  const p = [
    { stato: 'completato', inizio: '2026-01-31T23:30:00Z', minuti_lavoro: 30 }, // a Roma è il 1° febbraio
    { stato: 'completato', inizio: '2026-01-10T09:00:00Z', minuti_lavoro: 25 },
    { stato: 'interrotto', inizio: '2026-01-11T09:00:00Z', minuti_lavoro: 30 },
    { stato: 'completato', inizio: '2025-12-31T10:00:00Z', minuti_lavoro: 30 },
  ];
  const minuti = pomodoriMesi(p, 2026);
  assert.equal(minuti[0], 25); assert.equal(minuti[1], 30); assert.equal(minuti.reduce((a, b) => a + b, 0), 55);
});

test('traguardi dell\'anno: titoli e macro obiettivi in ordine di data, con i filtri', () => {
  const titoli = [
    { chiave: 'generale', titolo: 'Novizio', nome: 'Titolo generale', raggiunto_il: '2026-03-01T10:00:00Z' },
    { chiave: 'area:Corpo', titolo: 'Soldato', nome: 'Corpo', raggiunto_il: '2026-02-01T10:00:00Z' },
    { chiave: 'abitudine:q', titolo: 'Recluta', nome: 'Quotidiana', raggiunto_il: '2025-12-31T23:30:00Z' }, // a Roma è il 1° gennaio 2026
    { chiave: 'abitudine:l', titolo: 'Uditore', nome: 'Lun Mer Ven', raggiunto_il: '2025-06-01T10:00:00Z' },
  ];
  const macro = [
    { titolo: 'Corsa', tema: 'Corpo', abitudini: ['q'], raggiunto_il: '2026-04-01' },
    { titolo: 'Libri', tema: 'Mente', abitudini: ['l'], raggiunto_il: null },
  ];
  const ab = [quotidiana, lunMerVen];
  assert.deepEqual(traguardiAnno(titoli, macro, ab, 2026).map((x) => `${x.giorno} ${x.testo}`),
    ['2026-01-01 Recluta', '2026-02-01 Soldato', '2026-03-01 Novizio', '2026-04-01 Corsa']);
  assert.deepEqual(traguardiAnno(titoli, macro, ab, 2026, 'tema:Corpo').map((x) => x.testo), ['Recluta', 'Soldato', 'Corsa']);
  assert.deepEqual(traguardiAnno(titoli, macro, ab, 2026, 'abitudine:q').map((x) => x.testo), ['Recluta', 'Corsa']);
  assert.deepEqual(traguardiAnno(titoli, macro, ab, 2025).map((x) => x.testo), ['Uditore']);
});
