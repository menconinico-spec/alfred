// Prove delle regole delle frasi e dei rimproveri, e controllo dei file web/frasi/*.json. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggiungiGiorni } from '../web/js/fuso.js';
import { scegli, livelloSbloccato, rispettoRecente, rimprovero, controllaElenco, TEMI_FRASI, SOGLIA_DURO, SOGLIA_VOLGARE } from '../web/js/frasi.js';

const PREFISSI = { corpo: 'co', mente: 'me', spirito: 'sp', business: 'bu', produttivita: 'pr' };

test('i file delle frasi sono validi: id unici col prefisso del tema, testo, autore, fonte, livello, nessun doppione', () => {
  const tutti = new Set();
  for (const [, file] of TEMI_FRASI) {
    const elenco = JSON.parse(readFileSync(new URL(`../web/frasi/${file}.json`, import.meta.url), 'utf8'));
    assert.deepEqual(controllaElenco(elenco, PREFISSI[file]), [], `errori in ${file}.json`);
    assert.ok(elenco.length >= 30, `${file}.json ha almeno 30 frasi`);
    assert.ok(elenco.some((f) => f.livello === 1), `${file}.json ha frasi di livello 1`);
    for (const f of elenco) { assert.ok(!tutti.has(f.testo), `frase in due temi: ${f.testo}`); tutti.add(f.testo); }
  }
});

test('il controllo trova gli errori', () => {
  const errori = controllaElenco([{ id: 'co-001', testo: 'A', autore: 'B', fonte: 'C', livello: 1 }, { id: 'co-001', testo: 'a!', autore: '', fonte: 'C', livello: 4 }], 'co');
  assert.equal(errori.length, 4); // id ripetuto, autore mancante, livello, frase ripetuta
});

test('livelli: le frasi profonde si sbloccano dal quarto e dal settimo gradino', () => {
  assert.deepEqual([0, 3, 4, 6, 7, 10].map(livelloSbloccato), [1, 1, 2, 2, 3, 3]);
});

const OGGI = '2026-12-08';
const frasi = [{ id: 'a', livello: 1 }, { id: 'b', livello: 1 }, { id: 'c', livello: 2 }, { id: 'd', livello: 1 }];

test('scelta: prima le mai uscite nell\'ordine; poi la meno recente (chi esce riparte dal fondo); livelli rispettati', () => {
  assert.equal(scegli(frasi, { oggi: OGGI }).id, 'a');
  const uscite = new Map([['a', '2026-12-07'], ['b', '2026-12-06']]);
  assert.equal(scegli(frasi, { oggi: OGGI, ultimaVolta: uscite }).id, 'd'); // c è di livello 2
  assert.equal(scegli(frasi, { oggi: OGGI, ultimaVolta: uscite, livello: 2 }).id, 'c');
  const tutte = new Map([['a', '2026-12-07'], ['b', '2026-12-06'], ['d', '2026-12-05']]);
  assert.equal(scegli(frasi, { oggi: OGGI, ultimaVolta: tutte }).id, 'd');
  assert.equal(scegli([], { oggi: OGGI }), null);
});

test('scelta: una preferita torna per prima se non esce da almeno 7 giorni', () => {
  const uscite = new Map([['a', '2026-12-01'], ['b', '2026-12-07']]);
  assert.equal(scegli(frasi, { oggi: OGGI, ultimaVolta: uscite, preferite: new Set(['b']) }).id, 'd'); // b uscita ieri
  assert.equal(scegli(frasi, { oggi: OGGI, ultimaVolta: uscite, preferite: new Set(['a']) }).id, 'a'); // a uscita 7 giorni fa
});

const ab = (campi = {}) => ({ id: 'x', frequenza: 'giorni', giorni: [1, 2, 3, 4, 5, 6, 7], volte_settimana: 3, obiettivo: 'spunta', quantita: 1, inizio: '2026-11-01', archiviata: false, ...campi });
const reg = (id, n) => Array.from({ length: n }, (_, i) => ({ abitudine_id: id, giorno: aggiungiGiorni(OGGI, -1 - i), valore: 1 }));

test('rispetto degli ultimi 7 giorni, oggi escluso; volte a settimana in proporzione', () => {
  assert.deepEqual(rispettoRecente([ab()], reg('x', 3), OGGI), { fatte: 3, richieste: 7, percentuale: 43 });
  assert.deepEqual(rispettoRecente([ab({ frequenza: 'volte_settimana' })], reg('x', 7), OGGI), { fatte: 3, richieste: 3, percentuale: 100 });
  assert.equal(rispettoRecente([ab({ archiviata: true })], [], OGGI), null);
  assert.equal(rispettoRecente([ab({ inizio: OGGI })], [], OGGI), null); // appena creata: nulla da chiedere
});

test('rimprovero: duro sotto il 50%, volgare sotto il 30%, nulla altrimenti; stesso per tutto il giorno', () => {
  assert.equal(rimprovero({ percentuale: SOGLIA_DURO, fatte: 1, richieste: 2 }, OGGI), null);
  assert.equal(rimprovero({ percentuale: 43, fatte: 3, richieste: 7 }, OGGI).tono, 'duro');
  assert.equal(rimprovero({ percentuale: SOGLIA_VOLGARE - 1, fatte: 2, richieste: 7 }, OGGI).tono, 'volgare');
  assert.equal(rimprovero({ percentuale: 10 }, OGGI).testo, rimprovero({ percentuale: 0 }, OGGI).testo);
  assert.equal(rimprovero(null, OGGI), null);
});
