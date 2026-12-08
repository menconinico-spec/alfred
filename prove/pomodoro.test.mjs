// Prove delle regole del pomodoro. Si eseguono con: npm run prove
import test from 'node:test';
import assert from 'node:assert/strict';
import { impostazioni, nuovoPomodoro, fase, prossimoPasso, ultimo, delGiorno, minutiTotali, orologio, pausaDopo, PREDEFINITE } from '../web/js/pomodoro.js';

const INIZIO = '2026-12-08T09:00:00.000Z';
const dopo = (minuti, secondi = 0) => new Date(+new Date(INIZIO) + minuti * 60000 + secondi * 1000);
const imp = impostazioni({ minuti_lavoro: 30, minuti_pausa: 5, pomodori_sequenza: 4, minuti_pausa_lunga: 15 });

test('impostazioni: valori sbagliati tornano ai predefiniti', () => {
  assert.deepEqual(impostazioni({ minuti_lavoro: 0, minuti_pausa: 'x', pomodori_sequenza: 13, minuti_pausa_lunga: 20 }),
    { ...PREDEFINITE, minuti_pausa_lunga: 20 });
  assert.deepEqual(impostazioni(null), PREDEFINITE);
});

test('la pausa dopo l\'ultimo pomodoro della sequenza è quella lunga', () => {
  assert.equal(pausaDopo(1, 4, imp), 5);
  assert.equal(pausaDopo(4, 4, imp), 15);
  assert.equal(nuovoPomodoro(imp, { sequenza_id: 's', numero: 4, inizio: INIZIO }).minuti_pausa, 15);
});

test('fasi: lavoro, pausa, finito, con i secondi che restano', () => {
  const p = nuovoPomodoro(imp, { sequenza_id: 's', inizio: INIZIO });
  assert.deepEqual([fase(p, dopo(0)).fase, fase(p, dopo(0)).resta], ['lavoro', 1800]);
  assert.deepEqual([fase(p, dopo(29, 59)).fase, fase(p, dopo(29, 59)).resta], ['lavoro', 1]);
  assert.deepEqual([fase(p, dopo(30)).fase, fase(p, dopo(30)).resta], ['pausa', 300]);
  assert.equal(fase(p, dopo(35)).fase, 'finito');
  assert.equal(fase({ ...p, stato: 'interrotto' }, dopo(1)).fase, 'finito');
});

test('prossimo passo: completa a fine lavoro, poi riparte solo se la pausa è appena finita', () => {
  const p = nuovoPomodoro(imp, { sequenza_id: 's', inizio: INIZIO });
  assert.equal(prossimoPasso(p, dopo(10)), 'nessuno');
  assert.equal(prossimoPasso(p, dopo(30)), 'completa');
  assert.equal(prossimoPasso(p, dopo(80)), 'completa'); // pagina riaperta tardi: il lavoro conta lo stesso
  const fatto = { ...p, stato: 'completato' };
  assert.equal(prossimoPasso(fatto, dopo(32)), 'nessuno');
  assert.equal(prossimoPasso(fatto, dopo(35, 30)), 'avvia_prossimo');
  assert.equal(prossimoPasso(fatto, dopo(40)), 'fermo');
  assert.equal(prossimoPasso({ ...fatto, numero: 4 }, dopo(50)), 'sequenza_finita');
  assert.equal(prossimoPasso({ ...p, stato: 'interrotto' }, dopo(50)), 'nessuno');
  assert.equal(prossimoPasso(null, dopo(1)), 'nessuno');
});

test('conti: pomodori del giorno (ora di Roma), minuti totali dei soli completati, ultimo', () => {
  const lista = [
    { inizio: '2026-12-08T08:00:00.000Z', stato: 'completato', minuti_lavoro: 30 },
    { inizio: '2026-12-08T09:00:00.000Z', stato: 'interrotto', minuti_lavoro: 30 },
    { inizio: '2026-12-07T23:30:00.000Z', stato: 'completato', minuti_lavoro: 50 }, // a Roma è già l'8 dicembre
    { inizio: '2026-12-07T10:00:00.000Z', stato: 'completato', minuti_lavoro: 25 },
  ];
  assert.deepEqual(delGiorno(lista, '2026-12-08'), { pomodori: 2, minuti: 80 });
  assert.equal(minutiTotali(lista), 105);
  assert.equal(ultimo(lista).inizio, '2026-12-08T09:00:00.000Z');
});

test('orologio', () => {
  assert.equal(orologio(1800), '30:00');
  assert.equal(orologio(61), '01:01');
  assert.equal(orologio(3725), '1:02:05');
});
