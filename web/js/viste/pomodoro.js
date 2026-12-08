// Pomodoro in Gestione del tempo: sequenze di concentrazione e pausa, tempi modificabili,
// voce registrata a inizio e fine del tempo (se c'è il file; altrimenti un rintocco e la frase scritta).
// Un orologio unico gira in tutta la pagina: il pomodoro va avanti anche se si passa a un'altra sezione di Alfred.

import { h, avviso } from '../ui.js';
import { S, crea, modifica, notifica } from '../archivio.js';
import { giornoRoma } from '../fuso.js';
import {
  impostazioni, nuovoPomodoro, fase, prossimoPasso, ultimo, delGiorno, minutiTotali, orologio, LIMITI, MARGINE_RIPRESA_SECONDI,
} from '../pomodoro.js';
import { MINUTI_POMODORO } from '../titoli.js';
import { suonaVoce, rintocco, FRASE_INIZIO_POMODORO, FRASE_FINE_POMODORO } from '../voci.js';

const imp = () => impostazioni((S.pomodoro_impostazioni || [])[0]);
const pomodori = () => S.pomodori || [];
const TITOLO_PAGINA = document.title;

/** Voce registrata, oppure un rintocco (mai una voce meccanica). Con più file, il primo che c'è. */
async function annuncia(...file) {
  for (const f of file) if (await suonaVoce(f)) return;
  rintocco();
}

async function avviaSequenza() {
  const i = imp();
  try {
    await crea('pomodori', nuovoPomodoro(i, { sequenza_id: crypto.randomUUID(), inizio: new Date().toISOString() }));
    annuncia('pomodoro-inizio.mp3');
  } catch (e) { avviso(e.message, 'errore'); }
}

async function prossimo(u, inizio) {
  const i = imp();
  await crea('pomodori', nuovoPomodoro({ ...i, minuti_lavoro: u.minuti_lavoro }, { sequenza_id: u.sequenza_id, numero: u.numero + 1, totale: u.totale, inizio }));
  annuncia('pomodoro-ripartenza.mp3', 'pomodoro-inizio.mp3'); // dal secondo pomodoro: «Ripartenza del tempo»
}

let inPasso = false;
let ultimaFase = null;
/** Ogni secondo: segna i pomodori finiti, fa partire il successivo della sequenza, aggiorna gli orologi visibili. */
async function battito() {
  const u = ultimo(pomodori());
  const adesso = new Date();
  if (u && !inPasso) {
    const passo = prossimoPasso(u, adesso);
    if (passo === 'completa' || passo === 'avvia_prossimo') {
      inPasso = true;
      try {
        const f = fase(u, adesso);
        if (passo === 'completa') {
          await modifica('pomodori', u.id, { stato: 'completato' });
          if ((+adesso - f.fineLavoro) / 1000 <= MARGINE_RIPRESA_SECONDI) annuncia('pomodoro-fine.mp3');
        } else await prossimo(u, new Date(f.finePausa).toISOString());
      } catch (e) { avviso(`Pomodoro non salvato: ${e.message}`, 'errore'); } finally { inPasso = false; }
    }
  }
  const f = u ? fase(u, adesso) : null;
  // Cambio di fase senza un cambio nei dati (per esempio la fine della pausa lunga): si ridisegna la pagina.
  const segno = u ? `${u.id}:${f.fase}:${prossimoPasso(u, adesso)}` : '';
  if (segno !== ultimaFase) { const prima = ultimaFase; ultimaFase = segno; if (prima !== null) notifica(); }
  const attivo = f && f.fase !== 'finito';
  for (const el of document.querySelectorAll('[data-pomodoro-orologio]')) el.textContent = attivo ? orologio(f.resta) : orologio(imp().minuti_lavoro * 60);
  document.title = attivo ? `${orologio(f.resta)} ${f.fase === 'lavoro' ? 'concentrazione' : 'pausa'} · ${TITOLO_PAGINA}` : TITOLO_PAGINA;
}

let avviato = false;
/** Fa partire l'orologio unico della pagina (una volta, dopo l'accesso). */
export function avviaOrologioPomodoro() {
  if (avviato) return;
  avviato = true;
  setInterval(battito, 1000);
}

/** Riquadro «Pomodoro» in cima a Gestione del tempo. */
export function riquadroPomodoro() {
  const i = imp();
  const u = ultimo(pomodori());
  const adesso = new Date();
  const f = u ? fase(u, adesso) : null;
  const passo = u ? prossimoPasso(u, adesso) : 'nessuno';
  const oggi = delGiorno(pomodori(), giornoRoma(adesso));
  const totali = Math.floor(minutiTotali(pomodori()) / MINUTI_POMODORO);
  const inLavoro = f?.fase === 'lavoro';
  const inPausa = f?.fase === 'pausa';
  const etichetta = inLavoro ? `Concentrazione · ${u.numero} di ${u.totale}`
    : inPausa ? `${u.numero >= u.totale ? 'Pausa lunga' : 'Pausa'} · dopo il ${u.numero} di ${u.totale}`
      : passo === 'fermo' ? `Sequenza in attesa · fatti ${u.numero} di ${u.totale}` : 'Pronto';
  const frase = inLavoro ? FRASE_INIZIO_POMODORO : inPausa ? FRASE_FINE_POMODORO : null;
  const pallini = u && (inLavoro || inPausa || passo === 'fermo')
    ? h('div', { class: 'pomodoro-pallini', 'aria-hidden': 'true' }, Array.from({ length: u.totale }, (_, k) =>
      h('span', { class: k + 1 < u.numero || (k + 1 === u.numero && !inLavoro) ? 'fatto' : k + 1 === u.numero ? 'ora' : '' })))
    : null;

  const azioni = [];
  if (inLavoro) {
    azioni.push(h('button', { class: 'pericolo-tenue', onclick: () => modifica('pomodori', u.id, { stato: 'interrotto' }).catch((e) => avviso(e.message, 'errore')) }, 'Interrompi (non conta)'));
  } else {
    if (inPausa && u.numero < u.totale) azioni.push(h('button', { onclick: () => prossimo(u, new Date().toISOString()).catch((e) => avviso(e.message, 'errore')) }, 'Salta la pausa'));
    if (inPausa && u.numero < u.totale) azioni.push(h('button', { onclick: () => modifica('pomodori', u.id, { totale: u.numero }).catch((e) => avviso(e.message, 'errore')) }, 'Ferma dopo questa pausa'));
    if (passo === 'fermo') azioni.push(h('button', { class: 'primario', onclick: () => prossimo(u, new Date().toISOString()).catch((e) => avviso(e.message, 'errore')) }, `Continua la sequenza (${u.numero + 1} di ${u.totale})`));
    azioni.push(h('button', { class: inPausa || passo === 'fermo' ? '' : 'primario', onclick: avviaSequenza },
      `▶ ${inPausa || passo === 'fermo' ? 'Nuova sequenza' : 'Avvia'} (${i.pomodori_sequenza} × ${i.minuti_lavoro} min)`));
  }

  return h('section', { class: `riquadro pomodoro ${inLavoro ? 'in-lavoro' : inPausa ? 'in-pausa' : ''}` },
    h('header', { class: 'testata' }, h('h2', {}, 'Pomodoro'),
      h('small', { class: 'nota' }, `Oggi ${oggi.pomodori} ${oggi.pomodori === 1 ? 'pomodoro' : 'pomodori'}${oggi.minuti ? ` (${oggi.minuti} min)` : ''} · in tutto ${totali} da 30 minuti`)),
    h('div', { class: 'pomodoro-centro' },
      h('p', { class: 'pomodoro-fase' }, etichetta),
      h('p', { class: 'pomodoro-orologio', 'data-pomodoro-orologio': '', role: 'timer', 'aria-live': 'off' },
        f && f.fase !== 'finito' ? orologio(f.resta) : orologio(i.minuti_lavoro * 60)),
      pallini,
      frase ? h('p', { class: 'pomodoro-frase' }, frase) : null,
      h('div', { class: 'azioni' }, azioni)),
    moduloTempi(i));
}

/** Tempi del pomodoro: lavoro, pausa, quanti in sequenza, pausa lunga dopo l'ultimo. */
function moduloTempi(i) {
  const campo = (nome, etichetta) => h('label', { class: 'campo-tempo' }, h('span', {}, etichetta),
    h('input', { type: 'number', name: nome, min: LIMITI[nome][0], max: LIMITI[nome][1], step: 1, value: i[nome], class: 'corto' }));
  return h('details', { class: 'pomodoro-tempi' }, h('summary', {}, 'Tempi del pomodoro'),
    h('form', { class: 'modulo', onsubmit: async (e) => {
      e.preventDefault();
      const dati = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)]));
      const fuori = Object.entries(LIMITI).find(([k, [min, max]]) => !Number.isInteger(dati[k]) || dati[k] < min || dati[k] > max);
      if (fuori) { avviso(`«${fuori[0].replaceAll('_', ' ')}» va da ${fuori[1][0]} a ${fuori[1][1]}.`, 'errore'); return; }
      try {
        const riga = (S.pomodoro_impostazioni || [])[0];
        if (riga) await modifica('pomodoro_impostazioni', riga.id, dati); else await crea('pomodoro_impostazioni', dati);
        avviso('Tempi del pomodoro salvati: valgono dalla prossima sequenza.');
      } catch (err) { avviso(err.message, 'errore'); }
    } },
      h('div', { class: 'griglia-campi' },
        campo('minuti_lavoro', 'Concentrazione (minuti)'), campo('minuti_pausa', 'Pausa (minuti)'),
        campo('pomodori_sequenza', 'Pomodori in sequenza'), campo('minuti_pausa_lunga', 'Pausa lunga dopo l\'ultimo (minuti)')),
      h('p', { class: 'nota' }, 'Per i titoli di Produttività conta il tempo di concentrazione: ogni 30 minuti è un pomodoro. Un pomodoro interrotto non conta.'),
      h('div', { class: 'azioni sinistra' }, h('button', { type: 'submit', class: 'primario' }, 'Salva i tempi'))));
}
