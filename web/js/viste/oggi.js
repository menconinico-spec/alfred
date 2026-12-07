// Pezzi del riepilogo del giorno, usati dalla schermata principale e dal widget:
// anelli di completamento, attività di oggi, rimaste indietro, impegni in calendario, abitudini di oggi.

import { h } from '../ui.js';
import { S, contesto, crea, modifica, togli } from '../archivio.js';
import { eventi, googleCollegato } from '../google.js';
import { giornoRoma, aggiungiGiorni, istanteDi, oraTesto, giornoTesto, lunediDi } from '../fuso.js';
import { COLORI } from '../stato.js';
import { daFareOggi, rimasteIndietro, completamentoGiorno, completamentoSettimana, ETICHETTE_PRIORITA } from '../riepilogo.js';
import { perGiorno, prevista, fatta } from '../abitudini.js';
import { colore } from './attivita.js';

/** Dati del riepilogo calcolati sull'archivio in memoria. */
export function datiDiOggi(adesso = new Date()) {
  const oggi = giornoRoma(adesso);
  return {
    oggi,
    daFare: daFareOggi(S.attivita, S.blocchi, oggi, adesso),
    indietro: rimasteIndietro(S.attivita, S.blocchi, oggi, adesso),
    giorno: completamentoGiorno(S.blocchi, oggi, adesso),
    settimana: completamentoSettimana(S.blocchi, oggi, adesso),
  };
}

/** Elemento grafico SVG (gli elementi SVG vanno creati nel loro spazio dei nomi). */
function svg(tag, attributi = {}, ...figli) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attributi)) if (v != null) el.setAttribute(k, v);
  figli.flat().filter(Boolean).forEach((f) => el.append(f));
  return el;
}

/** Anello di completamento. Senza nulla di programmato mostra un trattino, non uno zero. */
export function anello(titolo, c) {
  const p = c.percentuale;
  const r = 34, giro = 2 * Math.PI * r;
  return h('div', { class: 'anello', role: 'img', 'aria-label': `${titolo}: ${p == null ? 'nulla di programmato' : `${p}%, ${c.fatti} su ${c.totale}`}` },
    svg('svg', { viewBox: '0 0 84 84', 'aria-hidden': 'true' },
      svg('circle', { cx: 42, cy: 42, r, class: 'anello-fondo' }),
      p == null ? null : svg('circle', { cx: 42, cy: 42, r, class: 'anello-pieno', 'stroke-dasharray': `${(giro * p) / 100} ${giro}`, transform: 'rotate(-90 42 42)' })),
    h('div', { class: 'anello-testo' }, h('strong', {}, p == null ? '—' : `${p}%`), h('small', {}, titolo)),
    h('small', { class: 'anello-dettaglio' }, p == null ? 'nulla in programma' : `${c.fatti} su ${c.totale}${c.daConfermare ? ` · ${c.daConfermare} da confermare` : ''}`));
}

const progettoDi = (a) => contesto(a).progetto;

export function listaDaFare(voci, { massimo = Infinity, alClic } = {}) {
  if (!voci.length) return h('p', { class: 'vuoto-riepilogo' }, 'Nessuna attività programmata per oggi.');
  const mostrate = voci.slice(0, massimo);
  return h('ol', { class: 'lista-oggi' },
    mostrate.map((v) => h('li', {},
      h('button', { class: 'voce-oggi', style: `--colore:${colore(progettoDi(v.attivita))}`, onclick: () => alClic?.(v.attivita) },
        h('span', { class: `targa-priorita p${v.priorita}` }, ETICHETTE_PRIORITA[v.priorita]),
        h('span', { class: 'voce-titolo' }, v.attivita.titolo),
        h('small', {}, [v.blocco ? `${oraTesto(v.blocco.inizio)}–${oraTesto(v.blocco.fine)}` : null, v.scadeOggi ? 'scade oggi' : null, v.daConfermare ? 'da confermare' : null].filter(Boolean).join(' · '))))),
    voci.length > mostrate.length ? h('li', { class: 'altre' }, `+${voci.length - mostrate.length} altre`) : null);
}

export function listaIndietro(voci, { massimo = Infinity, alClic } = {}) {
  if (!voci.length) return h('p', { class: 'vuoto-riepilogo' }, 'Niente in arretrato.');
  const mostrate = voci.slice(0, massimo);
  return h('ol', { class: 'lista-oggi' },
    mostrate.map((v) => h('li', {},
      h('button', { class: 'voce-oggi', style: `--colore:${colore(progettoDi(v.attivita))}`, onclick: () => alClic?.(v.attivita) },
        h('span', { class: `targa-priorita p${v.priorita}` }, ETICHETTE_PRIORITA[v.priorita]),
        h('span', { class: 'voce-titolo' }, v.attivita.titolo),
        h('small', {}, `${v.motivo} · dal ${giornoTesto(v.dal)}`)))),
    voci.length > mostrate.length ? h('li', { class: 'altre' }, `+${voci.length - mostrate.length} altre`) : null);
}

/**
 * Impegni di oggi: eventi di tutti i calendari Google (se il permesso c'è) e blocchi di Alfred, in ordine di orario.
 * `alPronto(voci, errore)` riceve l'elenco quando gli eventi arrivano.
 */
export function impegniDiOggi(alPronto, adesso = new Date()) {
  const oggi = giornoRoma(adesso);
  const da = istanteDi(oggi), a = istanteDi(aggiungiGiorni(oggi, 1));
  const blocchi = S.blocchi.filter((b) => ['in_calendario', 'da_scrivere', 'svolto'].includes(b.stato) && giornoRoma(b.inizio) === oggi)
    .map((b) => {
      const att = S.attivita.find((x) => x.id === b.attivita_id);
      return { titolo: att?.titolo || 'Attività', inizio: b.inizio, fine: b.fine, colore: colore(progettoDi(att)), alfred: true };
    });
  const unisci = (google) => [...google, ...blocchi].sort((x, y) => (x.giornata ? -1 : 0) - (y.giornata ? -1 : 0) || new Date(x.inizio) - new Date(y.inizio));
  if (!googleCollegato()) { alPronto(unisci([]), null); return; }
  eventi(da, a).then((r) => {
    const cal = Object.fromEntries(r.calendari.map((c) => [c.cal, c]));
    alPronto(unisci(r.eventi.map((e) => ({ ...e, colore: e.colore && COLORI[e.colore] ? COLORI[e.colore][1] : cal[e.cal]?.colore }))), null);
  }).catch((e) => alPronto(unisci([]), e.message));
}

export function listaImpegni(voci, adesso = new Date()) {
  if (!voci.length) return h('p', { class: 'vuoto-riepilogo' }, 'Nessun impegno in calendario oggi.');
  return h('ol', { class: 'lista-impegni' }, voci.map((v) => {
    const passato = !v.giornata && new Date(v.fine) <= adesso;
    const inCorso = !v.giornata && new Date(v.inizio) <= adesso && new Date(v.fine) > adesso;
    return h('li', { class: `${passato ? 'passato' : ''} ${inCorso ? 'in-corso' : ''}`, style: `--colore:${v.colore}` },
      h('span', { class: 'orario' }, v.giornata ? 'tutto il giorno' : `${oraTesto(v.inizio)}–${oraTesto(v.fine)}`),
      h('span', { class: 'voce-titolo' }, v.titolo), v.alfred ? h('small', {}, 'Alfred') : null);
  }));
}

/** Prossimo impegno con orario che non è ancora finito. */
export function prossimo(voci, adesso = new Date()) {
  return voci.filter((v) => !v.giornata && new Date(v.fine) > adesso).sort((x, y) => new Date(x.inizio) - new Date(y.inizio))[0] || null;
}

export function traQuanto(inizio, adesso = new Date()) {
  const min = Math.round((new Date(inizio) - adesso) / 60000);
  if (min <= 0) return 'in corso';
  if (min < 60) return `tra ${min} min`;
  const ore = Math.floor(min / 60), resto = min % 60;
  return `tra ${ore} h${resto ? ` ${resto} min` : ''}`;
}

/** Abitudini previste oggi, con spunta (o + per le quantità). */
export function abitudiniDiOggi(adesso = new Date()) {
  const oggi = giornoRoma(adesso);
  const attive = S.abitudini.filter((a) => !a.archiviata && prevista(a, oggi)).sort((x, y) => x.posizione - y.posizione);
  if (!attive.length) return { fatte: 0, totale: 0, el: h('p', { class: 'vuoto-riepilogo' }, 'Nessuna abitudine prevista oggi.') };
  const registra = async (ab, valore) => {
    const esistente = S.abitudini_registrazioni.find((r) => r.abitudine_id === ab.id && r.giorno === oggi);
    try {
      if (valore <= 0) { if (esistente) await togli('abitudini_registrazioni', esistente.id); }
      else if (esistente) await modifica('abitudini_registrazioni', esistente.id, { valore });
      else await crea('abitudini_registrazioni', { abitudine_id: ab.id, giorno: oggi, valore });
    } catch { /* l'errore resta visibile tramite l'archivio */ }
  };
  let fatte = 0;
  const righe = attive.map((ab) => {
    const reg = perGiorno(S.abitudini_registrazioni, ab.id).get(oggi);
    const ok = fatta(ab, reg);
    if (ok) fatte++;
    const valore = Number(reg?.valore || 0);
    return h('li', {},
      h('button', {
        class: `spunta ${ok ? 'fatta' : ''}`, role: 'checkbox', 'aria-checked': ok ? 'true' : 'false',
        'aria-label': ok ? `Togli la spunta a ${ab.nome}` : `Segna ${ab.nome} come fatta`,
        onclick: () => (ab.obiettivo === 'quantita' ? registra(ab, ok ? 0 : Number(ab.quantita)) : registra(ab, ok ? 0 : 1)),
      }, ok ? '✓' : ''),
      h('span', { class: 'voce-titolo' }, ab.segno ? `${ab.segno} ` : '', ab.nome),
      ab.obiettivo === 'quantita' ? h('small', {}, `${String(valore).replace('.', ',')} / ${String(Number(ab.quantita)).replace('.', ',')} ${ab.unita || ''}`) : null);
  });
  return { fatte, totale: attive.length, el: h('ol', { class: 'lista-abitudini' }, righe) };
}

/** Ore della settimana per progetto, confrontate con il limite. */
export function orePerProgetto(adesso = new Date()) {
  const oggi = giornoRoma(adesso);
  const lun = istanteDi(lunediDi(oggi)), fine = istanteDi(aggiungiGiorni(lunediDi(oggi), 7));
  const minuti = new Map();
  for (const b of S.blocchi) {
    if (!['in_calendario', 'da_scrivere', 'svolto'].includes(b.stato)) continue;
    if (new Date(b.inizio) < lun || new Date(b.inizio) >= fine) continue;
    const p = progettoDi(S.attivita.find((x) => x.id === b.attivita_id));
    if (!p) continue;
    minuti.set(p.id, (minuti.get(p.id) || 0) + (new Date(b.fine) - new Date(b.inizio)) / 60000);
  }
  const righe = S.progetti.map((p) => ({ p, ore: (minuti.get(p.id) || 0) / 60, limite: p.limite_ore_settimana == null ? null : Number(p.limite_ore_settimana) }));
  return h('ol', { class: 'lista-ore' }, righe.map(({ p, ore, limite }) => h('li', { style: `--colore:${colore(p)}` },
    h('span', { class: 'voce-titolo' }, p.nome),
    h('small', {}, `${String(Math.round(ore * 10) / 10).replace('.', ',')} h${limite != null ? ` su ${String(limite).replace('.', ',')}` : ''}`),
    h('span', { class: `barra-ore ${limite != null && ore > limite ? 'oltre' : ''}` },
      h('span', { style: `width:${limite ? Math.min(100, (ore / limite) * 100) : ore ? 100 : 0}%` })))));
}
