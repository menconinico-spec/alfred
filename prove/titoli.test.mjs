// Prove delle regole dei titoli e dei livelli. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { aggiungiGiorni } from '../web/js/fuso.js';
import {
  conteggio, gradino, titoloAbitudine, titoloPomodori, titoli, nuoviTraguardi, gradinoMostrato, scadenzaDi, mancanoAlProssimo, SCALE, GENERALE,
} from '../web/js/titoli.js';

const INIZIO = '2026-11-02'; // lunedì
const ab = (campi = {}) => ({ id: 'a', nome: 'Meditazione', frequenza: 'giorni', giorni: [1, 2, 3, 4, 5, 6, 7], volte_settimana: 3, obiettivo: 'spunta', quantita: 1, inizio: INIZIO, durata_giorni: 90, tema: 'Spirito', archiviata: false, ...campi });
const reg = (id, giorni, valore = 1) => giorni.map((giorno) => ({ abitudine_id: id, giorno, valore }));
const primi = (n, passo = 1) => Array.from({ length: n }, (_, i) => aggiungiGiorni(INIZIO, i * passo));

test('ogni giorno per 90 giorni: 90 volte richieste; la scadenza è l\'ultimo giorno compreso', () => {
  assert.equal(scadenzaDi(ab()), aggiungiGiorni(INIZIO, 89));
  assert.deepEqual(conteggio(ab(), []), { richieste: 90, fatte: 0 });
});

test('un gradino ogni 10%: 9 volte su 90 = primo titolo, 90 su 90 = titolo massimo', () => {
  assert.equal(titoloAbitudine(ab(), reg('a', primi(8))).titolo, null);
  const nove = titoloAbitudine(ab(), reg('a', primi(9)));
  assert.equal(nove.titolo, 'Cercatore');
  assert.equal(nove.prossimo, 'Pellegrino');
  assert.equal(nove.mancano, 9);
  assert.equal(titoloAbitudine(ab(), reg('a', primi(90))).titolo, 'Illuminato');
});

test('le spunte in più non contano: giorni non previsti e dopo la scadenza', () => {
  const lunMerVen = ab({ giorni: [1, 3, 5] });
  const tutti = reg('a', primi(120)); // anche martedì, giovedì, weekend e oltre i 90 giorni
  const c = conteggio(lunMerVen, tutti);
  assert.equal(c.fatte, c.richieste);
  assert.equal(c.richieste, 39); // 13 settimane × 3 giorni (dal 2 novembre al 30 gennaio)
});

test('volte a settimana: al massimo le volte stabilite per settimana', () => {
  const tre = ab({ frequenza: 'volte_settimana', volte_settimana: 3, durata_giorni: 14 });
  assert.equal(conteggio(tre, []).richieste, 6);
  assert.deepEqual(conteggio(tre, reg('a', primi(7))), { richieste: 6, fatte: 3 }); // 7 spunte nella prima settimana contano 3
});

test('volte a settimana con una settimana tagliata: non si chiedono più volte dei giorni disponibili', () => {
  const tre = ab({ frequenza: 'volte_settimana', volte_settimana: 3, inizio: '2026-11-07', durata_giorni: 9 }); // sab 7 → dom 15
  assert.equal(conteggio(tre, []).richieste, 2 + 3); // sabato e domenica, poi una settimana intera
});

test('quantità: conta solo il giorno in cui è raggiunta', () => {
  const acqua = ab({ obiettivo: 'quantita', quantita: 8, durata_giorni: 10 });
  assert.equal(conteggio(acqua, [...reg('a', [INIZIO], 8), ...reg('a', [aggiungiGiorni(INIZIO, 1)], 5)]).fatte, 1);
});

test('tema scritto a mano o assente: scala generale da 12 titoli', () => {
  const t = titoloAbitudine(ab({ tema: 'Castità' }), reg('a', primi(90)));
  assert.equal(t.titolo, 'Padre degli Dei');
  assert.equal(titoloAbitudine(ab({ tema: '' }), reg('a', primi(8))).titolo, 'Inetto'); // 8/90 ≥ 1/12
});

test('gradino e volte mancanti ai bordi', () => {
  assert.equal(gradino(0, 0, 10), 0);
  assert.equal(gradino(10, 10, 10), 10);
  assert.equal(mancanoAlProssimo(10, 10, 10), null);
  assert.equal(mancanoAlProssimo(0, 39, 10), 4);
});

test('produttività: pomodori da 30 minuti sulle soglie fisse', () => {
  assert.equal(titoloPomodori(299).titolo, null); // 9 pomodori
  const dieci = titoloPomodori(300);
  assert.equal(dieci.titolo, 'Apprendista del workflow');
  assert.equal(dieci.mancano, 15);
  assert.equal(titoloPomodori(2500 * 30).titolo, 'Maestro assoluto del flow');
});

test('titolo generale e aree: somma delle fatte su somma delle richieste, archiviate escluse', () => {
  const corsa = ab({ id: 'b', tema: 'Corpo', durata_giorni: 10 });
  const vecchia = ab({ id: 'c', tema: 'Corpo', archiviata: true });
  const t = titoli([ab({ durata_giorni: 10 }), corsa, vecchia], [...reg('a', primi(10)), ...reg('b', primi(5))], 0);
  assert.equal(t.generale.fatte, 15);
  assert.equal(t.generale.richieste, 20);
  assert.equal(t.generale.titolo, GENERALE[8]); // 75% di 12 = gradino 9
  assert.equal(t.aree.find((a) => a.tema === 'Corpo').titolo, SCALE.Corpo[4]); // 50%
  assert.equal(t.abitudini.length, 2);
});

test('un titolo raggiunto non si perde e si registra solo quando sale', () => {
  const t = titoli([ab({ durata_giorni: 10 })], reg('a', primi(5)), 0);
  const area = t.aree.find((a) => a.tema === 'Spirito');
  const raggiunti = new Map([['area:Spirito', 7], ['generale', 2]]);
  const nuovi = nuoviTraguardi(t, raggiunti).map((x) => x.chiave);
  assert.ok(!nuovi.includes('area:Spirito'));
  assert.ok(nuovi.includes('generale'));
  assert.ok(nuovi.includes('abitudine:a'));
  assert.equal(gradinoMostrato(area, raggiunti), 7);
});
