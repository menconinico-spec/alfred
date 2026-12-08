// Prove delle regole delle schede delle abitudini. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { sequenza, triggerSuggerito, sposta, ripetizioni, inCalendario, giorniTesto, orarioTesto } from '../web/js/schede.js';

const scheda = { id: 's', titolo: 'Mattino', trigger_testo: 'Appena sveglio', ora_inizio: '06:30:00', ora_fine: '07:15:00', giorni: [1, 3, 5], archiviata: false };
const ab = (id, nome, ordine, altro = {}) => ({ id, nome, scheda_id: 's', ordine_scheda: ordine, archiviata: false, creato_il: `2026-12-0${ordine + 1}`, ...altro });
const lista = [ab('c', 'Meditazione', 2), ab('a', 'Acqua', 0), ab('b', 'Stretching', 1), ab('x', 'Vecchia', 3, { archiviata: true }), { id: 'y', nome: 'Sciolta', scheda_id: null }];

test('sequenza in ordine, senza archiviate e senza abitudini di altre schede', () => {
  assert.deepEqual(sequenza(scheda, lista).map((a) => a.id), ['a', 'b', 'c']);
});

test('trigger suggerito: la prima prende quello della scheda, le altre si agganciano alla precedente', () => {
  assert.equal(triggerSuggerito(scheda, lista, 'a'), 'Appena sveglio');
  assert.equal(triggerSuggerito(scheda, lista, 'c'), 'Dopo: Stretching');
  assert.equal(triggerSuggerito(scheda, lista), 'Dopo: Meditazione'); // nuova, in fondo
  assert.equal(triggerSuggerito({ ...scheda, id: 'vuota' }, lista), 'Appena sveglio');
});

test('spostare su e giù riscrive l\'ordine; ai bordi non cambia nulla', () => {
  assert.deepEqual(sposta(scheda, lista, 'c', -1), [{ id: 'a', ordine_scheda: 0 }, { id: 'c', ordine_scheda: 1 }, { id: 'b', ordine_scheda: 2 }]);
  assert.deepEqual(sposta(scheda, lista, 'a', -1), []);
  assert.deepEqual(sposta(scheda, lista, 'c', 1), []);
});

test('spostando, i trigger proposti seguono il nuovo ordine; quelli scritti a mano restano', () => {
  const conTrigger = [
    ab('a', 'Acqua', 0, { trigger_testo: 'Appena sveglio' }),
    ab('b', 'Stretching', 1, { trigger_testo: 'Dopo: Acqua' }),
    ab('c', 'Meditazione', 2, { trigger_testo: 'Quando mi siedo sul tappetino' }),
  ];
  assert.deepEqual(sposta(scheda, conTrigger, 'b', -1), [
    { id: 'b', ordine_scheda: 0, trigger_testo: 'Appena sveglio' },
    { id: 'a', ordine_scheda: 1, trigger_testo: 'Dopo: Stretching' },
    { id: 'c', ordine_scheda: 2 }, // scritto a mano: non si tocca
  ]);
});

test('ripetizioni solo nei giorni della scheda, all\'ora di Roma (anche con l\'ora legale)', () => {
  const r = ripetizioni([scheda], ['2026-12-07', '2026-12-08', '2026-12-09']); // lun, mar, mer
  assert.deepEqual(r.map((x) => x.giorno), ['2026-12-07', '2026-12-09']);
  assert.equal(r[0].inizio, '2026-12-07T05:30:00.000Z'); // inverno: UTC+1
  assert.equal(ripetizioni([scheda], ['2027-06-07'])[0].inizio, '2027-06-07T04:30:00.000Z'); // estate: UTC+2
});

test('senza orario, senza giorni o archiviata non va in calendario', () => {
  assert.equal(inCalendario(scheda), true);
  assert.equal(inCalendario({ ...scheda, ora_fine: null }), false);
  assert.equal(inCalendario({ ...scheda, giorni: [] }), false);
  assert.equal(inCalendario({ ...scheda, archiviata: true }), false);
  assert.deepEqual(ripetizioni([{ ...scheda, ora_inizio: null }], ['2026-12-07']), []);
});

test('testi di giorni e orario', () => {
  assert.equal(giorniTesto([1, 2, 3, 4, 5, 6, 7]), 'ogni giorno');
  assert.equal(giorniTesto([1, 2, 3, 4, 5]), 'dal lunedì al venerdì');
  assert.equal(giorniTesto([1, 3, 5]), 'lun, mer, ven');
  assert.equal(orarioTesto(scheda), '06:30–07:15');
  assert.equal(orarioTesto({ ora_inizio: '18:00:00' }), 'dalle 18:00');
  assert.equal(orarioTesto({}), null);
});
