// Schede delle abitudini (routine): riquadro nella pagina Abitudini, modulo, scrittura in Google Calendar.

import { h, apriFinestra, conferma, avviso, riga } from '../ui.js';
import { S, crea, modifica, elimina, trova, prossimaPosizione, notifica } from '../archivio.js';
import { googleCollegato, scriviScheda, togliScheda } from '../google.js';
import { GIORNI, prevista } from '../abitudini.js';
import { TEMI } from '../macro_obiettivi.js';
import { sequenza, sposta, inCalendario, giorniTesto, orarioTesto, ora } from '../schede.js';

const schede = () => (S.abitudini_schede || []);
export const schedeAttive = () => schede().filter((s) => !s.archiviata);

/** L'abitudine sta in una scheda attiva? Le altre restano «sciolte», raggruppate per momento della giornata. */
export const inScheda = (ab) => !!ab.scheda_id && schedeAttive().some((s) => s.id === ab.scheda_id);

const SPIEGAZIONE = 'Come funziona la sequenza: ogni abitudine nasce da un segnale, si ripete con un\'azione e si rinforza con una ricompensa. '
  + 'Legala alla precedente («dopo questo, faccio quello»), comincia in piccolo e tieni lo stesso orario e lo stesso posto: '
  + 'la prima abitudine parte dal trigger della scheda, le altre dall\'abitudine che le precede.';

/** Riporta nella copia in memoria la scheda aggiornata dalla funzione (identificativo dell'evento Google). */
function recepisci(r) {
  const nuova = r?.scheda;
  if (!nuova) return;
  const i = schede().findIndex((x) => x.id === nuova.id);
  if (i >= 0) { S.abitudini_schede[i] = nuova; notifica(); }
}

/**
 * Scrive la scheda in Google Calendar (se Google è collegato). Se l'evento è stato cambiato in Google,
 * chiede prima di sovrascrivere. Gli errori diventano un avviso: la scheda resta salvata in ogni caso.
 */
export async function allineaScheda(id, { silenzioso = false } = {}) {
  if (!googleCollegato()) return;
  try {
    let r = await scriviScheda(id);
    if (r.conflitto) {
      const s = trova('abitudini_schede', id);
      if (await conferma(`La routine «${s?.titolo || ''}» è stata cambiata in Google Calendar. Vuoi riscriverla com'è in Alfred? Le modifiche fatte in Google andranno perse.`, 'Riscrivi da Alfred')) {
        r = await scriviScheda(id, true);
      } else return;
    }
    recepisci(r);
    if (!silenzioso && !r.senza_orario) avviso('Routine aggiornata in Google Calendar.');
  } catch (e) { avviso(`Scheda salvata, ma non scritta in Google Calendar: ${e.message}`, 'errore'); }
}

/** Riquadro di una scheda: intestazione, trigger, sequenza con le spunte, stato del calendario. */
export function riquadroScheda(s, { giorno, rigaAbitudine }) {
  const seq = sequenza(s, S.abitudini);
  const orario = orarioTesto(s);
  const statoCalendario = !inCalendario(s)
    ? h('small', { class: 'nota' }, 'Non in calendario: servono orario di inizio, di fine e almeno un giorno.')
    : s.google_evento_id
      ? h('small', { class: 'nota' }, '▦ In Google Calendar («Alfred prova»)')
      : h('span', { class: 'fila-valore' }, h('small', { class: 'nota allerta' }, googleCollegato() ? 'Non ancora in Google Calendar.' : 'Google Calendar non collegato: la routine si vede solo nel calendario di Alfred.'),
        googleCollegato() ? h('button', { class: 'piccolo', onclick: () => allineaScheda(s.id) }, 'Scrivi in Google Calendar') : null);
  const passo = (ab, i) => {
    const spostaDi = async (verso) => {
      try { for (const { id, ...campi } of sposta(s, S.abitudini, ab.id, verso)) await modifica('abitudini', id, campi); allineaScheda(s.id, { silenzioso: true }); } catch (e) { avviso(e.message, 'errore'); }
    };
    return h('div', { class: `passo ${prevista(ab, giorno) ? '' : 'non-prevista'}` },
      h('span', { class: 'passo-numero', 'aria-hidden': 'true' }, i + 1),
      h('div', { class: 'passo-corpo' },
        prevista(ab, giorno) ? rigaAbitudine(ab) : h('p', { class: 'nota' }, ab.nome, ' · non prevista in questo giorno'),
        ab.trigger_testo || ab.trigger_ora ? h('small', { class: 'passo-trigger' }, '⚡ ', ab.trigger_testo || 'Trigger', ab.trigger_ora ? ` · ${ora(ab.trigger_ora)}` : '') : null),
      h('div', { class: 'passo-frecce' },
        h('button', { class: 'icona', 'aria-label': `Sposta su ${ab.nome}`, disabled: i === 0, onclick: () => spostaDi(-1) }, '↑'),
        h('button', { class: 'icona', 'aria-label': `Sposta giù ${ab.nome}`, disabled: i === seq.length - 1, onclick: () => spostaDi(1) }, '↓')));
  };
  return h('section', { class: 'riquadro scheda-routine' },
    h('header', { class: 'testata' },
      h('div', {},
        h('h2', {}, s.titolo),
        h('small', { class: 'nota' }, [s.tema, orario, (s.giorni || []).length ? giorniTesto(s.giorni) : null].filter(Boolean).join(' · '))),
      h('button', { class: 'piccolo', onclick: () => moduloScheda(s) }, 'Modifica')),
    s.trigger_testo || s.trigger_ora ? h('p', { class: 'scheda-trigger' }, '⚡ Trigger: ', s.trigger_testo || '—', s.trigger_ora ? ` · ore ${ora(s.trigger_ora)}` : '') : null,
    s.descrizione ? h('p', { class: 'nota' }, s.descrizione) : null,
    seq.length ? h('div', { class: 'sequenza' }, seq.map(passo)) : h('p', { class: 'nota' }, 'Nessuna abitudine in questa scheda. Aggiungine una: la prima parte dal trigger della scheda.'),
    h('div', { class: 'azioni sinistra' },
      h('button', { class: 'piccolo', onclick: () => import('./abitudini.js').then((m) => m.nuovaAbitudineInScheda(s.id)) }, '+ Aggiungi abitudine'),
      statoCalendario),
    h('details', { class: 'spiegazione' }, h('summary', {}, 'Come funziona la sequenza'), h('p', { class: 'nota' }, SPIEGAZIONE)));
}

/** Modulo per creare o modificare una scheda. */
export function moduloScheda(s) {
  const temaLibero = s?.tema && !TEMI.includes(s.tema);
  const st = { tema: temaLibero ? 'altro' : (s?.tema ?? ''), giorni: new Set(s?.giorni ?? [1, 2, 3, 4, 5, 6, 7]) };
  const c = {
    titolo: h('input', { name: 'titolo', type: 'text', required: true, value: s?.titolo ?? '', placeholder: 'Per esempio: Routine del mattino' }),
    temaLibero: h('input', { name: 'tema_libero', type: 'text', value: temaLibero ? s.tema : '', placeholder: 'Scrivi il tema' }),
    descrizione: h('textarea', { name: 'descrizione', rows: 2, placeholder: 'Facoltativa' }),
    trigger: h('input', { name: 'trigger', type: 'text', value: s?.trigger_testo ?? '', placeholder: 'Per esempio: appena suona la sveglia' }),
    triggerOra: h('input', { name: 'trigger_ora', type: 'time', value: ora(s?.trigger_ora) ?? '' }),
    inizio: h('input', { name: 'ora_inizio', type: 'time', value: ora(s?.ora_inizio) ?? '' }),
    fine: h('input', { name: 'ora_fine', type: 'time', value: ora(s?.ora_fine) ?? '' }),
  };
  c.descrizione.value = s?.descrizione ?? '';
  apriFinestra({
    titolo: s ? 'Modifica scheda' : 'Nuova scheda', larga: true,
    corpo: (finestra) => h('form', { class: 'modulo', onsubmit: async (e) => {
      e.preventDefault();
      const titolo = c.titolo.value.trim();
      if (!titolo) return;
      const inizio = c.inizio.value || null, fine = c.fine.value || null;
      if (inizio && fine && fine <= inizio) { avviso('L\'ora di fine viene prima di quella di inizio.', 'errore'); return; }
      const campi = {
        titolo, tema: st.tema === 'altro' ? c.temaLibero.value.trim() : st.tema, descrizione: c.descrizione.value.trim(),
        trigger_testo: c.trigger.value.trim(), trigger_ora: c.triggerOra.value || null, ora_inizio: inizio, ora_fine: fine,
        giorni: [...st.giorni].sort(),
      };
      try {
        const salvata = s ? await modifica('abitudini_schede', s.id, campi)
          : await crea('abitudini_schede', { ...campi, posizione: prossimaPosizione(schede()) });
        finestra.chiudi();
        if (inCalendario({ ...salvata, ...campi }) || s?.google_evento_id) allineaScheda((salvata || s).id);
      } catch (err) { avviso(err.message, 'errore'); }
    } },
      riga('Nome della scheda', c.titolo),
      h('div', { class: 'griglia-campi' },
        riga('Tema', h('select', { name: 'tema', onchange: (e) => { st.tema = e.target.value; finestra.ridisegna(); } },
          h('option', { value: '', selected: st.tema === '' }, 'Nessuno'),
          TEMI.map((t) => h('option', { value: t, selected: st.tema === t }, t)),
          h('option', { value: 'altro', selected: st.tema === 'altro' }, 'Altro: lo scrivo io'))),
        st.tema === 'altro' ? riga('Il tuo tema', c.temaLibero) : null),
      riga('Descrizione', c.descrizione),
      h('div', { class: 'griglia-campi' }, riga('Trigger', c.trigger, 'Il segnale che fa partire la routine'), riga('Ora del trigger', c.triggerOra)),
      h('div', { class: 'griglia-campi' }, riga('Inizio', c.inizio), riga('Fine', c.fine)),
      h('fieldset', { class: 'opzioni' }, h('legend', {}, 'Giorni'),
        h('div', { class: 'fila giorni-scelta' }, GIORNI.map(([n, nome]) => h('label', { class: `pastiglia ${st.giorni.has(n) ? 'attiva' : ''}` },
          h('input', { type: 'checkbox', checked: st.giorni.has(n), onchange: (e) => { e.target.checked ? st.giorni.add(n) : st.giorni.delete(n); finestra.ridisegna(); } }), nome)))),
      h('p', { class: 'nota' }, googleCollegato()
        ? 'Con inizio, fine e giorni la scheda diventa un evento che si ripete nel calendario «Alfred prova» di Google.'
        : 'Con inizio, fine e giorni la scheda compare nel calendario di Alfred; in Google andrà quando Google sarà collegato.'),
      h('div', { class: 'azioni' },
        s ? h('button', { type: 'button', class: 'pericolo-tenue', onclick: async () => {
          const n = sequenza(s, S.abitudini).length;
          if (!await conferma(`Eliminare la scheda «${s.titolo}»? ${n ? `Le sue ${n} abitudini restano, con tutta la storia, fra le abitudini sciolte.` : ''} L'evento in Google Calendar viene tolto.`, 'Elimina', true)) return;
          try {
            if (s.google_evento_id && googleCollegato()) await togliScheda(s.id);
            await elimina('abitudini_schede', s.id);
            finestra.chiudi();
          } catch (err) { avviso(err.message, 'errore'); }
        } }, 'Elimina') : null,
        s ? h('button', { type: 'button', onclick: async () => {
          try {
            if (!s.archiviata && s.google_evento_id && googleCollegato()) recepisci(await togliScheda(s.id));
            await modifica('abitudini_schede', s.id, { archiviata: !s.archiviata });
            finestra.chiudi();
            if (s.archiviata) allineaScheda(s.id);
          } catch (err) { avviso(err.message, 'errore'); }
        } }, s.archiviata ? 'Riattiva' : 'Archivia') : null,
        h('span', { class: 'spazio' }),
        h('button', { type: 'button', onclick: () => finestra.chiudi() }, 'Annulla'),
        h('button', { type: 'submit', class: 'primario' }, s ? 'Salva' : 'Crea la scheda'))),
  });
  setTimeout(() => c.titolo.focus(), 50);
}
