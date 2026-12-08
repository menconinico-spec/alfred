// Titoli e livelli delle abitudini: riquadro nella pagina Abitudini, titolo accanto a ogni abitudine,
// festa a tutto schermo con il complimento (scritto e, se registrato, a voce) quando si sale di gradino.

import { h, avviso } from '../ui.js';
import { sb, S, notifica } from '../archivio.js';
import { titoli, nuoviTraguardi, gradinoMostrato, titoloAbitudine, titoloDi, SOGLIE_POMODORI } from '../titoli.js';
import { suonaVoce, prossimoComplimento } from '../voci.js';
import { minutiTotali } from '../pomodoro.js';
import { casellaStorico, pannelloStorico } from './storico.js';

/** Minuti di concentrazione dei pomodori completati (Gestione del tempo). */
export const minutiConcentrazione = () => minutiTotali(S.pomodori || []);

/** Miglior gradino già raggiunto per chiave: un titolo raggiunto non si perde. */
export function raggiunti() {
  const m = new Map();
  for (const r of S.titoli_raggiunti || []) m.set(r.chiave, Math.max(m.get(r.chiave) ?? 0, r.gradino));
  return m;
}

const tuttiITitoli = () => titoli(S.abitudini, S.abitudini_registrazioni, minutiConcentrazione());

/** Titolo da mostrare accanto a un'abitudine (il migliore raggiunto), oppure null. */
export function titoloDellAbitudine(ab) {
  const t = titoloAbitudine(ab, S.abitudini_registrazioni);
  const g = gradinoMostrato(t, raggiunti());
  return titoloDi(t.scala, g);
}

const nomeDi = (x) => x.chiave === 'generale' ? 'Titolo generale' : x.tema ? x.tema : x.abitudine?.nome || '';
const peso = (x) => (x.chiave === 'generale' ? 3 : x.chiave.startsWith('area:') ? 2 : 1) * 100 + x.gradino;

let inCorso = false;
/**
 * Controlla se qualche titolo è salito; se sì lo registra nell'archivio e fa la festa per il più importante
 * (generale, poi aree, poi abitudini). Le feste si possono spegnere solo per le prove automatiche.
 */
export async function controllaTitoli() {
  if (inCorso || !S.caricato) return;
  const nuovi = nuoviTraguardi(tuttiITitoli(), raggiunti());
  if (!nuovi.length) return;
  inCorso = true;
  try {
    const righe = nuovi.map((x) => ({ chiave: x.chiave, gradino: x.gradino, titolo: x.titolo, nome: nomeDi(x) }));
    const { data, error } = await sb.from('titoli_raggiunti')
      .upsert(righe, { onConflict: 'proprietario,chiave,gradino', ignoreDuplicates: true }).select();
    if (error) throw error;
    S.titoli_raggiunti = [...(S.titoli_raggiunti || []), ...(data || [])];
    const principale = [...nuovi].sort((a, b) => peso(b) - peso(a))[0];
    if (localStorage.getItem('alfred-feste') !== 'no') festa(principale, nuovi.length - 1);
    notifica();
  } catch (e) {
    avviso(`Titolo raggiunto, ma non salvato: ${e.message}`, 'errore');
  } finally { inCorso = false; }
}

/** Festa a tutto schermo: titolo nuovo, a chi appartiene, complimento scritto e (se c'è il file) a voce. */
export function festa(x, altri = 0) {
  document.querySelector('.festa-titolo')?.remove();
  const c = prossimoComplimento();
  const chiudi = () => { radice.classList.add('in-uscita'); setTimeout(() => radice.remove(), 400); };
  const radice = h('div', { class: 'festa-titolo', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Nuovo titolo: ${x.titolo}`, onclick: chiudi },
    h('div', { class: 'festa-raggi', 'aria-hidden': 'true' }),
    h('div', { class: 'festa-corpo' },
      h('p', { class: 'festa-etichetta' }, 'Nuovo titolo'),
      h('h2', { class: 'festa-titolo-nome' }, x.titolo),
      h('p', { class: 'festa-di' }, nomeDi(x), x.chiave.startsWith('abitudine:') && x.abitudine?.tema ? ` · ${x.abitudine.tema}` : ''),
      h('p', { class: 'festa-complimento' }, c.testo),
      altri > 0 ? h('p', { class: 'festa-altri' }, `E ${altri === 1 ? 'un altro titolo' : `altri ${altri} titoli`}: li trovi nella pagina Abitudini.`) : null,
      h('button', { class: 'primario', onclick: (e) => { e.stopPropagation(); chiudi(); } }, 'Grazie Alfred')));
  document.body.append(radice);
  suonaVoce(c.file);
  setTimeout(() => { if (radice.isConnected) chiudi(); }, 12000);
  return radice;
}

/** Riquadro «Titoli» nella pagina Abitudini: titolo generale, le cinque aree e (a destra di Produttività) lo storico dell'anno. */
export function riquadroTitoli() {
  const t = tuttiITitoli();
  const r = raggiunti();
  const voce = (x, nome, dettaglio) => {
    const g = gradinoMostrato(x, r);
    const titolo = titoloDi(x.scala, g);
    return h('div', { class: `titolo-voce ${x.chiave === 'generale' ? 'generale' : ''}` },
      h('p', { class: 'titolo-area' }, nome),
      h('p', { class: 'titolo-nome' }, titolo || '—'),
      h('div', { class: 'titolo-gradini', 'aria-label': `Gradino ${g} di ${x.scala.length}` },
        x.scala.map((_, i) => h('span', { class: i < g ? 'pieno' : '' }))),
      h('small', { class: 'nota' }, dettaglio(x, g)));
  };
  const perAbitudini = (x, g) => {
    if (!x.richieste) return 'Nessuna abitudine attiva in quest\'area.';
    const prossimo = x.scala[g];
    return `${x.fatte} di ${x.richieste} volte (${x.percentuale}%)${prossimo ? ` · ${x.mancano} ${x.mancano === 1 ? 'volta' : 'volte'} a «${prossimo}»` : ' · titolo massimo'}`;
  };
  const perPomodori = (x, g) => {
    const prossimo = x.scala[g];
    return `${x.pomodori} pomodori da 30 minuti${prossimo ? ` · ${SOGLIE_POMODORI[g] - x.pomodori} a «${prossimo}»` : ' · titolo massimo'}`;
  };
  return h('section', { class: 'riquadro titoli-riquadro' },
    h('h2', {}, 'Titoli'),
    voce(t.generale, 'Titolo generale', perAbitudini),
    h('div', { class: 'titoli-aree' }, t.aree.map((a) => voce(a, a.tema, a.tema === 'Produttività' ? perPomodori : perAbitudini)), casellaStorico()),
    pannelloStorico(),
    h('details', { class: 'spiegazione' }, h('summary', {}, 'Come si sale di titolo'),
      h('p', { class: 'nota' }, 'Ogni abitudine chiede un certo numero di volte nella sua durata (per esempio ogni giorno per 90 giorni = 90 volte). '
        + 'Ogni 10% delle volte fatte sali di un gradino; al 100% entro la scadenza arrivi al titolo massimo. Le spunte in più non contano, '
        + 'farla fuori orario sì. Il titolo generale somma tutte le abitudini attive; quello di un\'area le abitudini con quel tema; '
        + 'Produttività conta i pomodori da 30 minuti. Un titolo raggiunto non si perde.')));
}
