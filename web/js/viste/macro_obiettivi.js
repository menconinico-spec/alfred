// Macro obiettivi: riquadro in cima alla pagina Abitudini, fascia nella schermata principale, scheda e modulo.

import { h, apriFinestra, conferma, avviso, riga } from '../ui.js';
import { S, crea, modifica, elimina, trova, prossimaPosizione, alCambio } from '../archivio.js';
import { giornoRoma, giornoTesto, aggiungiGiorni } from '../fuso.js';
import { frequenzaTesto } from '../abitudini.js';
import { MISURE, TEMI, SCADENZE, LIMITE_ATTIVI, avanzamento, attivi } from '../macro_obiettivi.js';

const numero = (v) => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
const oggiRoma = () => giornoRoma(new Date());
const calcola = (ob, oggi) => avanzamento(ob, S.abitudini, S.abitudini_registrazioni, oggi);
const contaAttivi = (oggi) => attivi(S.macro_obiettivi || [], S.abitudini, S.abitudini_registrazioni, oggi).length;

/** Che cosa misura, in parole. */
function valoreTesto(ob, a) {
  const unita = ob.unita ? ` ${ob.unita}` : '';
  if (ob.misura === 'numero') {
    return a.valore == null ? `Valore non ancora indicato · traguardo ${numero(a.traguardo)}${unita}` : `${numero(a.valore)} di ${numero(a.traguardo)}${unita}`;
  }
  if (ob.misura === 'serie') return a.serie == null ? 'Collega almeno un\'abitudine' : `${a.serie} di ${numero(a.traguardo)} giorni di fila`;
  if (ob.misura === 'percentuale') {
    if (!a.collegate.length) return 'Collega almeno un\'abitudine';
    if (!a.richieste) return `Nessuna volta ancora richiesta · obiettivo ${numero(a.traguardo)}%`;
    return `${Math.round(a.rispettoPercentuale)}% rispettate (${a.fatte} su ${a.richieste}) · obiettivo ${numero(a.traguardo)}%`;
  }
  return ob.raggiunto_il ? 'Segnato come raggiunto' : 'Si segna a mano';
}

/** Scadenza o esito, in parole. */
function scadenzaTesto(ob, a, oggi) {
  if (a.stato === 'raggiunto') return `Raggiunto ${giornoTesto(ob.raggiunto_il || oggi)}`;
  if (a.stato === 'scaduto') return `Scaduto ${giornoTesto(ob.scadenza)}`;
  if (!ob.scadenza) return 'Senza scadenza';
  if (ob.misura === 'percentuale') return `Giorno ${a.giornoCorrente} di ${a.giorniTotali} · scade ${giornoTesto(ob.scadenza)}`;
  const resto = a.mancano === 0 ? 'scade oggi' : (a.mancano === 1 ? 'manca 1 giorno' : `mancano ${a.mancano} giorni`);
  return `Scade ${giornoTesto(ob.scadenza)} · ${resto}`;
}

/** Scadenza in poche parole, per le carte compatte della schermata principale. */
function scadenzaBreve(ob, a) {
  if (a.stato === 'raggiunto') return 'Raggiunto';
  if (a.stato === 'scaduto') return 'Scaduto';
  if (!ob.scadenza) return 'Senza scadenza';
  if (ob.misura === 'percentuale') return `Giorno ${a.giornoCorrente} di ${a.giorniTotali}`;
  return a.mancano === 0 ? 'Scade oggi' : (a.mancano === 1 ? 'Manca 1 giorno' : `Mancano ${a.mancano} giorni`);
}

/** Una carta: titolo, percentuale, barra, valore, scadenza. Con alClic è un pulsante. */
function carta(ob, a, oggi, { alClic = null, compatta = false } = {}) {
  const p = a.percentuale;
  const barra = h('span', { class: 'macro-barra', role: 'img', 'aria-label': p == null ? 'Avanzamento non ancora misurabile' : `Avanzamento ${p}%` },
    h('span', { class: 'macro-pieno', style: `width:${p ?? 0}%` }),
    ob.misura === 'percentuale' && a.traguardo ? h('span', { class: 'macro-soglia', style: `left:${Math.min(100, a.traguardo)}%`, title: `Obiettivo ${numero(a.traguardo)}%` }) : null);
  const figli = [
    h('span', { class: 'macro-testa' },
      h('strong', { class: 'macro-titolo' }, ob.titolo),
      h('span', { class: 'macro-perc' }, p == null ? '—' : `${p}%`)),
    !compatta && (ob.tema || a.stato !== 'attivo') ? h('span', { class: 'macro-segni' },
      ob.tema ? h('span', { class: 'macro-tema' }, ob.tema) : null,
      a.stato !== 'attivo' ? h('span', { class: `macro-esito ${a.stato}` }, a.stato === 'raggiunto' ? 'Raggiunto' : 'Scaduto') : null) : null,
    !compatta && ob.descrizione ? h('span', { class: 'macro-descrizione' }, ob.descrizione) : null,
    barra,
    compatta ? null : h('span', { class: 'macro-valore' }, valoreTesto(ob, a)),
    h('span', { class: 'macro-scadenza' }, compatta ? scadenzaBreve(ob, a) : scadenzaTesto(ob, a, oggi)),
  ];
  const classe = `macro-carta stato-${a.stato}${compatta ? ' compatta' : ''}`;
  const titolo = compatta ? `${ob.titolo}: ${valoreTesto(ob, a)} · ${scadenzaTesto(ob, a, oggi)}` : null;
  return alClic ? h('button', { class: classe, onclick: alClic, title: titolo }, ...figli) : h('div', { class: classe, title: titolo }, ...figli);
}

// Un traguardo raggiunto si registra una volta sola, con la data: da lì non si perde più.
const inRegistrazione = new Set();
function registraTraguardi(lista, oggi) {
  for (const [ob, a] of lista) {
    if (!a.daRegistrare || inRegistrazione.has(ob.id)) continue;
    inRegistrazione.add(ob.id);
    setTimeout(() => modifica('macro_obiettivi', ob.id, { raggiunto_il: oggi })
      .then(() => avviso(`Traguardo raggiunto: «${ob.titolo}».${ob.premio ? ` Premio: ${ob.premio}` : ''}`))
      .catch((e) => avviso(e.message, 'errore'))
      .finally(() => inRegistrazione.delete(ob.id)), 0);
  }
}

/** Riquadro in cima alla pagina Abitudini. */
export function riquadroMacro() {
  const oggi = oggiRoma();
  const visibili = (S.macro_obiettivi || []).filter((o) => !o.archiviato);
  const lista = visibili.map((o) => [o, calcola(o, oggi)]);
  registraTraguardi(lista, oggi);
  const nAttivi = lista.filter(([, a]) => a.stato === 'attivo').length;
  const archiviati = (S.macro_obiettivi || []).filter((o) => o.archiviato);
  return h('section', { class: 'riquadro macro-riquadro' },
    h('header', { class: 'testata' }, h('h2', {}, 'Macro obiettivi'),
      h('button', { class: 'piccolo', onclick: () => moduloMacro(null) }, '+ Nuovo macro obiettivo')),
    nAttivi > LIMITE_ATTIVI ? h('p', { class: 'nota allerta' },
      `Hai ${nAttivi} macro obiettivi attivi. Oltre ${LIMITE_ATTIVI} è difficile mantenerli tutti: valuta di archiviarne qualcuno.`) : null,
    lista.length ? h('div', { class: 'macro-griglia' }, lista.map(([o, a]) => carta(o, a, oggi, { alClic: () => apriMacro(o.id) })))
      : h('p', { class: 'nota' }, 'Nessun macro obiettivo. Creane uno con «+ Nuovo macro obiettivo»: scegli come misurarlo (un numero, giorni di fila, percentuale delle abitudini collegate, oppure a mano), la scadenza e il premio.'),
    archiviati.length ? h('details', { class: 'macro-archivio' }, h('summary', {}, `Archiviati (${archiviati.length})`),
      h('div', { class: 'fila' }, archiviati.map((o) => h('button', { class: 'piccolo', onclick: () => apriMacro(o.id) },
        o.titolo, o.raggiunto_il ? ` · raggiunto ${giornoTesto(o.raggiunto_il)}` : '')))) : null);
}

/** Fascia per la schermata principale (opzione A): una carta compatta per macro obiettivo, fino a 5. */
export function fasciaMacro({ alClic }) {
  const oggi = oggiRoma();
  const visibili = (S.macro_obiettivi || []).filter((o) => !o.archiviato);
  if (!visibili.length) return null;
  const lista = visibili.map((o) => [o, calcola(o, oggi)]);
  registraTraguardi(lista, oggi);
  const mostrati = lista.slice(0, LIMITE_ATTIVI);
  return h('section', { class: 'pr-macro', 'aria-label': 'Macro obiettivi' },
    h('p', { class: 'pr-etichetta' }, 'Macro obiettivi'),
    h('div', { class: 'pr-macro-fila' },
      mostrati.map(([o, a]) => carta(o, a, oggi, { alClic, compatta: true })),
      lista.length > mostrati.length ? h('button', { class: 'macro-altri', onclick: alClic }, `+${lista.length - mostrati.length} altri`) : null));
}

/** Scheda di un macro obiettivo. */
export function apriMacro(id) {
  const f = apriFinestra({
    titolo: 'Macro obiettivo', larga: true,
    allaChiusura: () => smetti(),
    corpo: (finestra) => {
      const ob = trova('macro_obiettivi', id);
      if (!ob) return h('p', { class: 'nota' }, 'Macro obiettivo non trovato.');
      const oggi = oggiRoma(), a = calcola(ob, oggi);
      finestra.titolo(ob.titolo);
      const valore = h('input', { type: 'number', min: 0, step: 'any', class: 'corto', value: ob.valore == null ? '' : Number(ob.valore), 'aria-label': 'Valore raggiunto' });
      return h('div', { class: 'modulo' },
        carta(ob, a, oggi),
        h('p', { class: 'nota' }, `${MISURE.find(([k]) => k === ob.misura)?.[1] || ''} · dal ${giornoTesto(ob.inizio)}${ob.archiviato ? ' · archiviato' : ''}`),
        ob.premio ? h('p', {}, h('strong', {}, 'Premio: '), ob.premio) : h('p', { class: 'nota' }, 'Nessun premio indicato.'),
        ob.misura === 'numero' ? h('form', { class: 'fila-valore', onsubmit: async (e) => {
          e.preventDefault();
          const t = String(valore.value).trim();
          const v = t === '' ? null : Number(t.replace(',', '.'));
          if (v != null && !(Number.isFinite(v) && v >= 0)) { avviso('Scrivi un numero, oppure lascia vuoto.', 'errore'); return; }
          try { await modifica('macro_obiettivi', ob.id, { valore: v }); avviso('Valore salvato.'); } catch (err) { avviso(err.message, 'errore'); }
        } }, h('label', {}, `Valore raggiunto${ob.unita ? ` (${ob.unita})` : ''}`), valore, h('button', { type: 'submit' }, 'Salva il valore')) : null,
        h('div', {},
          h('h3', {}, 'Abitudini collegate'),
          a.collegate.length ? h('ul', { class: 'macro-collegate' }, a.collegate.map((x) => h('li', {}, x.segno ? `${x.segno} ` : '', x.nome, h('small', {}, ` · ${frequenzaTesto(x)}`))))
            : h('p', { class: 'nota' }, 'Nessuna.')),
        h('div', { class: 'azioni' },
          h('button', { class: 'pericolo-tenue', onclick: async () => {
            if (await conferma(`Eliminare «${ob.titolo}»? Non si può annullare. Se vuoi solo toglierlo dalla vista, archivialo: resta nello storico.`, 'Elimina', true)) {
              try { await elimina('macro_obiettivi', ob.id); finestra.chiudi(); } catch (e) { avviso(e.message, 'errore'); }
            }
          } }, 'Elimina'),
          h('span', { class: 'spazio' }),
          ob.raggiunto_il ? h('button', { onclick: () => modifica('macro_obiettivi', ob.id, { raggiunto_il: null }).catch((e) => avviso(e.message, 'errore')) }, 'Riapri')
            : (ob.misura === 'manuale' ? h('button', { onclick: () => modifica('macro_obiettivi', ob.id, { raggiunto_il: oggi })
              .then(() => avviso(`Traguardo raggiunto: «${ob.titolo}».${ob.premio ? ` Premio: ${ob.premio}` : ''}`)).catch((e) => avviso(e.message, 'errore')) }, 'Segna come raggiunto') : null),
          h('button', { onclick: () => {
            const riattiva = ob.archiviato;
            modifica('macro_obiettivi', ob.id, { archiviato: !ob.archiviato })
              .then(() => { if (riattiva && contaAttivi(oggiRoma()) > LIMITE_ATTIVI) avviso(`Ora hai più di ${LIMITE_ATTIVI} macro obiettivi attivi: difficili da mantenere tutti.`, 'nota'); })
              .catch((e) => avviso(e.message, 'errore'));
          } }, ob.archiviato ? 'Riattiva' : 'Archivia'),
          h('button', { class: 'primario', onclick: () => moduloMacro(ob) }, 'Modifica')));
    },
  });
  const smetti = alCambio(() => f.ridisegna());
}

/** Modulo per creare o modificare un macro obiettivo. */
export function moduloMacro(ob) {
  const oggi = oggiRoma();
  const temaLibero = ob?.tema && !TEMI.includes(ob.tema);
  const st = {
    misura: ob?.misura ?? 'numero',
    tema: temaLibero ? 'altro' : (ob?.tema ?? ''),
    collegate: new Set(ob?.abitudini ?? []),
  };
  const c = {
    titolo: h('input', { name: 'titolo', type: 'text', required: true, value: ob?.titolo ?? '', placeholder: 'Per esempio: Corsa 200 km' }),
    descrizione: h('textarea', { name: 'descrizione', rows: 3, placeholder: 'Che cosa intendi, con parole tue' }),
    temaLibero: h('input', { type: 'text', value: temaLibero ? ob.tema : '', placeholder: 'Scrivi il tema' }),
    premio: h('input', { name: 'premio', type: 'text', value: ob?.premio ?? '', placeholder: 'Per esempio: weekend in montagna' }),
    traguardo: h('input', { name: 'traguardo', type: 'number', min: 0, step: 'any', class: 'corto', value: ob?.traguardo == null ? '' : Number(ob.traguardo) }),
    unita: h('input', { name: 'unita', type: 'text', value: ob?.unita ?? '', placeholder: 'km, kg, pagine…' }),
    valore: h('input', { name: 'valore', type: 'number', min: 0, step: 'any', class: 'corto', value: ob?.valore == null ? '' : Number(ob.valore) }),
    inizio: h('input', { name: 'inizio', type: 'date', required: true, value: ob?.inizio ?? oggi }),
    scadenza: h('input', { name: 'scadenza', type: 'date', value: ob?.scadenza ?? '' }),
  };
  c.descrizione.value = ob?.descrizione ?? '';
  const abitudini = S.abitudini.filter((x) => !x.archiviata || st.collegate.has(x.id));
  const numeroDa = (campo) => { const t = String(campo.value).trim(); return t === '' ? null : Number(t.replace(',', '.')); };

  apriFinestra({
    titolo: ob ? 'Modifica macro obiettivo' : 'Nuovo macro obiettivo', larga: true,
    corpo: (finestra) => {
      const nAttivi = contaAttivi(oggi);
      const giaAttivo = ob && !ob.archiviato && calcola(ob, oggi).stato === 'attivo';
      const etichettaTraguardo = { numero: 'Traguardo', serie: 'Giorni di fila', percentuale: 'Percentuale minima' }[st.misura];
      return h('form', { class: 'modulo', onsubmit: async (e) => {
        e.preventDefault();
        const titolo = c.titolo.value.trim();
        if (!titolo) return;
        const traguardo = numeroDa(c.traguardo), valore = numeroDa(c.valore);
        const inizio = c.inizio.value || oggi, scadenza = c.scadenza.value || null;
        const errore = (t) => { avviso(t, 'errore'); return true; };
        if (st.misura !== 'manuale' && !(traguardo > 0)) return errore(`Scrivi ${etichettaTraguardo.toLowerCase()} (un numero maggiore di zero).`);
        if (st.misura === 'percentuale' && traguardo > 100) return errore('La percentuale minima va da 1 a 100.');
        if (st.misura === 'serie' && !Number.isInteger(traguardo)) return errore('I giorni di fila sono un numero intero.');
        if (['serie', 'percentuale'].includes(st.misura) && !st.collegate.size) return errore('Collega almeno un\'abitudine.');
        if (st.misura === 'percentuale' && !scadenza) return errore('Con la percentuale serve una scadenza: è il periodo su cui si conta.');
        if (scadenza && scadenza < inizio) return errore('La scadenza viene prima dell\'inizio.');
        if (valore != null && !(valore >= 0)) return errore('Il valore raggiunto è un numero da zero in su, oppure vuoto.');
        const campi = {
          titolo, descrizione: c.descrizione.value.trim(),
          tema: st.tema === 'altro' ? c.temaLibero.value.trim() : st.tema,
          premio: c.premio.value.trim(), misura: st.misura,
          traguardo: st.misura === 'manuale' ? null : traguardo,
          valore: st.misura === 'numero' ? valore : null,
          unita: st.misura === 'numero' ? c.unita.value.trim() : '',
          abitudini: [...st.collegate], inizio, scadenza,
        };
        try {
          if (ob) await modifica('macro_obiettivi', ob.id, campi);
          else await crea('macro_obiettivi', { ...campi, posizione: prossimaPosizione(S.macro_obiettivi) });
          finestra.chiudi();
          if (!giaAttivo && contaAttivi(oggiRoma()) > LIMITE_ATTIVI) {
            avviso(`Ora hai ${contaAttivi(oggiRoma())} macro obiettivi attivi: oltre ${LIMITE_ATTIVI} è difficile mantenerli tutti.`, 'nota');
          }
        } catch (err) { avviso(err.message, 'errore'); }
      } },
        !giaAttivo && nAttivi >= LIMITE_ATTIVI ? h('p', { class: 'nota allerta' },
          `Hai già ${nAttivi} macro obiettivi attivi. Puoi aggiungerne altri, ma oltre ${LIMITE_ATTIVI} è difficile mantenerli tutti.`) : null,
        riga('Titolo', c.titolo),
        riga('Descrizione', c.descrizione),
        h('div', { class: 'griglia-campi' },
          riga('Tema', h('select', { onchange: (e) => { st.tema = e.target.value; finestra.ridisegna(); } },
            h('option', { value: '', selected: st.tema === '' }, 'Nessuno'),
            TEMI.map((t) => h('option', { value: t, selected: st.tema === t }, t)),
            h('option', { value: 'altro', selected: st.tema === 'altro' }, 'Altro: lo scrivo io'))),
          st.tema === 'altro' ? riga('Il tuo tema', c.temaLibero) : null,
          riga('Premio al raggiungimento', c.premio)),
        h('fieldset', { class: 'opzioni' }, h('legend', {}, 'Come si misura'),
          MISURE.map(([k, nome, spiega]) => h('label', { class: `opzione ${st.misura === k ? 'attiva' : ''}` },
            h('input', { type: 'radio', name: 'misura', checked: st.misura === k, onchange: () => { st.misura = k; finestra.ridisegna(); } }),
            h('span', {}, nome, h('small', { class: 'nota' }, ` — ${spiega}`)))),
          st.misura === 'numero' ? h('div', { class: 'griglia-campi' }, riga('Traguardo', c.traguardo), riga('Unità', c.unita), riga('Valore raggiunto finora', c.valore, 'Vuoto = non ancora indicato')) : null,
          st.misura === 'serie' ? riga('Giorni di fila', c.traguardo) : null,
          st.misura === 'percentuale' ? riga('Percentuale minima', c.traguardo, 'Da 1 a 100') : null),
        h('fieldset', { class: 'opzioni' }, h('legend', {}, ['serie', 'percentuale'].includes(st.misura) ? 'Abitudini collegate' : 'Abitudini collegate (facoltative)'),
          abitudini.length ? h('div', { class: 'macro-scelta' }, abitudini.map((x) => h('label', { class: `pastiglia ${st.collegate.has(x.id) ? 'attiva' : ''}` },
            h('input', { type: 'checkbox', checked: st.collegate.has(x.id), onchange: (e) => { e.target.checked ? st.collegate.add(x.id) : st.collegate.delete(x.id); finestra.ridisegna(); } }),
            x.segno ? `${x.segno} ` : '', x.nome)))
            : h('p', { class: 'nota' }, 'Non hai ancora abitudini da collegare.')),
        h('div', { class: 'griglia-campi' }, riga('Inizio', c.inizio), riga('Scadenza', c.scadenza, st.misura === 'percentuale' ? 'Obbligatoria con la percentuale' : 'Facoltativa')),
        h('div', { class: 'macro-scadenze', role: 'group', 'aria-label': 'Scadenza rapida' },
          h('small', { class: 'nota' }, 'Scadenza dall\'inizio:'),
          SCADENZE.map((n) => h('button', { type: 'button', class: 'piccolo', onclick: () => { c.scadenza.value = aggiungiGiorni(c.inizio.value || oggi, n - 1); } }, `${n} giorni`)),
          h('button', { type: 'button', class: 'piccolo', onclick: () => { c.scadenza.value = ''; } }, 'Nessuna')),
        h('div', { class: 'azioni' },
          h('button', { type: 'button', onclick: () => finestra.chiudi() }, 'Annulla'),
          h('button', { type: 'submit', class: 'primario' }, ob ? 'Salva' : 'Crea il macro obiettivo')));
    },
  });
  setTimeout(() => c.titolo.focus(), 50);
}
