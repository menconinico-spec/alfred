// Calendario: viste giorno, settimana e mese con gli eventi di tutti i calendari Google (titoli compresi,
// solo da mostrare) e i blocchi di Alfred nel colore del loro progetto.
// Se Google non ha ancora concesso la lettura degli eventi, mostra come prima solo gli orari occupati.

import { h, avviso, eTelefono, apriFinestra } from '../ui.js';
import { S, trova, contesto } from '../archivio.js';
import { occupati, eventi, svuotaEventi, sincronizza, googleCollegato } from '../google.js';
import { unisciOccupati } from '../proposta.js';
import { COLORI } from '../stato.js';
import {
  giornoRoma, aggiungiGiorni, lunediDi, istanteDi, giornoTesto, oraTesto, partiRoma, intervalloTesto,
} from '../fuso.js';
import { apriAttivita, colore } from './attivita.js';
import { collegaGoogle } from './altre.js';
import { ripetizioni, sequenza, giorniTesto } from '../schede.js';

const ALTEZZA_ORA = 44;
const RILETTURA_MS = 110000; // gli eventi si rileggono da Google ogni due minuti circa, a pagina aperta
const MESI_LUNGHI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const VISTE = [['giorno', 'Giorno'], ['settimana', 'Settimana'], ['mese', 'Mese']];
const ALFRED = 'Attività di Alfred';
const ROUTINE = 'Routine delle abitudini';
const COLORE_ROUTINE = '#f6bf26';

const st = {
  vista: localStorage.getItem('alfred-vista-calendario'),
  rif: null, // giorno di riferimento 'AAAA-MM-GG'
  dati: {}, // per periodo: { quando, inCarico, modo: 'eventi'|'occupati', eventi, calendari, occupati, errore }
  permessoMancante: false,
  inCorso: false,
  nascosti: new Set(JSON.parse(localStorage.getItem('alfred-calendari-nascosti') || '[]')),
};
let ridisegnaCalendario = null;
let giri = 0;

// A pagina del calendario aperta e visibile: ogni due minuti rilegge gli eventi, ogni sei minuti allinea anche i blocchi.
setInterval(() => {
  if (!location.hash.startsWith('#/calendario') || document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
  giri++;
  if (giri % 3 === 0 && googleCollegato()) sincronizza().catch(() => {}).finally(() => ridisegnaCalendario?.());
  else ridisegnaCalendario?.();
}, 120000);

/** Periodo mostrato dalla vista: giorni (testi 'AAAA-MM-GG') e istanti di inizio e fine. */
function periodo(vista, rif) {
  let primo, n;
  if (vista === 'giorno') { primo = rif; n = 1; } else if (vista === 'settimana') { primo = lunediDi(rif); n = 7; } else {
    const inizioMese = `${rif.slice(0, 8)}01`;
    primo = lunediDi(inizioMese);
    const ultimoMese = aggiungiGiorni(`${aggiungiGiorni(inizioMese, 32).slice(0, 8)}01`, -1);
    n = 7 * Math.ceil((Math.round((istanteDi(ultimoMese) - istanteDi(primo)) / 86400000) + 1) / 7);
  }
  const giorni = Array.from({ length: n }, (_, i) => aggiungiGiorni(primo, i));
  return { giorni, da: istanteDi(primo), a: istanteDi(aggiungiGiorni(primo, n)), chiave: `${vista}|${primo}` };
}

function carica(p, ridisegna) {
  const voce = st.dati[p.chiave] || (st.dati[p.chiave] = {});
  voce.inCarico = true;
  const fine = () => { voce.inCarico = false; voce.quando = Date.now(); ridisegna(); };
  eventi(p.da, p.a)
    .then((r) => { Object.assign(voce, { modo: 'eventi', eventi: r.eventi, calendari: r.calendari, errore: null }); st.permessoMancante = false; })
    .catch(async (e) => {
      if (e.codice !== 'google_permesso_eventi') { voce.errore = e.message; return; }
      // Permesso non ancora concesso: si mostrano gli orari occupati come prima e si spiega come rimediare.
      st.permessoMancante = true;
      S.erroreGoogle = null;
      try {
        const r = await occupati(p.da, p.a);
        Object.assign(voce, { modo: 'occupati', occupati: unisciOccupati(r.occupati), errore: null });
      } catch (e2) { voce.errore = e2.message; }
    })
    .finally(fine);
}

/** Voci da mostrare: eventi Google (o orari occupati) e blocchi di Alfred. */
function voci(p, voce) {
  const elenco = [];
  if (!st.nascosti.has(ALFRED)) {
    for (const b of S.blocchi) {
      if (!['in_calendario', 'da_scrivere', 'svolto', 'saltato'].includes(b.stato)) continue;
      if (!(new Date(b.fine) > p.da && new Date(b.inizio) < p.a)) continue;
      const att = trova('attivita', b.attivita_id);
      const { progetto } = contesto(att);
      elenco.push({ tipo: 'alfred', id: b.id, b, att, titolo: att?.titolo || 'Attività', inizio: b.inizio, fine: b.fine, colore: colore(progetto), progetto: progetto?.nome });
    }
  }
  if (!st.nascosti.has(ROUTINE)) {
    for (const r of ripetizioni(S.abitudini_schede || [], p.giorni)) {
      elenco.push({ tipo: 'routine', id: `r-${r.scheda.id}-${r.giorno}`, scheda: r.scheda, titolo: r.scheda.titolo, inizio: r.inizio, fine: r.fine, colore: COLORE_ROUTINE, calendario: ROUTINE });
    }
  }
  if (voce?.modo === 'eventi') {
    const cal = Object.fromEntries((voce.calendari || []).map((c) => [c.cal, c]));
    for (const ev of voce.eventi || []) {
      const c = cal[ev.cal];
      if (!c || st.nascosti.has(c.nome)) continue;
      elenco.push({ ...ev, tipo: 'google', calendario: c.nome, colore: ev.colore && COLORI[ev.colore] ? COLORI[ev.colore][1] : c.colore });
    }
  } else if (voce?.modo === 'occupati') {
    for (const o of voce.occupati || []) elenco.push({ tipo: 'occupato', titolo: 'Occupato', inizio: o.inizio, fine: o.fine, colore: null });
  }
  return elenco;
}

/** Parte di una voce con orario che cade nel giorno, in minuti dalla mezzanotte di Roma. */
function nelGiorno(giorno, inizio, fine) {
  const g0 = istanteDi(giorno).getTime(), g1 = istanteDi(aggiungiGiorni(giorno, 1)).getTime();
  const i = Math.max(new Date(inizio).getTime(), g0), f = Math.min(new Date(fine).getTime(), g1);
  if (f <= i) return null;
  const minuti = (t) => { const x = partiRoma(t); return giornoRoma(t) === giorno ? x.ora * 60 + x.minuto : 24 * 60; };
  return { da: minuti(i), a: minuti(f), i, f };
}

const tuttoIlGiorno = (v, giorno) => v.giornata && v.inizio <= giorno && giorno < v.fine;

/** Affianca le voci che si sovrappongono: a ognuna una colonna e il numero di colonne del suo gruppo. */
function affianca(lista) {
  const ordinate = [...lista].sort((x, y) => x.r.da - y.r.da || (y.r.a - y.r.da) - (x.r.a - x.r.da));
  let gruppo = [], colonne = [], fineGruppo = -1;
  const chiudi = () => { gruppo.forEach((v) => { v.colonne = colonne.length; }); gruppo = []; colonne = []; };
  for (const v of ordinate) {
    if (v.r.da >= fineGruppo) { chiudi(); fineGruppo = -1; }
    let c = colonne.findIndex((fineCol) => fineCol <= v.r.da);
    if (c < 0) { c = colonne.length; colonne.push(0); }
    colonne[c] = v.r.a;
    v.colonna = c;
    gruppo.push(v);
    fineGruppo = Math.max(fineGruppo, v.r.a);
  }
  chiudi();
  return ordinate;
}

function apriEvento(v) {
  if (v.tipo === 'alfred') { if (v.att) apriAttivita(v.att.id); return; }
  if (v.tipo === 'routine') {
    const seq = sequenza(v.scheda, S.abitudini);
    apriFinestra({
      titolo: v.titolo,
      corpo: (f) => h('div', { class: 'modulo' },
        h('p', {}, intervalloTesto(v.inizio, v.fine), ' · ', giorniTesto(v.scheda.giorni)),
        seq.length ? h('ol', {}, seq.map((a) => h('li', {}, a.nome))) : h('p', { class: 'nota' }, 'Nessuna abitudine nella scheda.'),
        h('p', { class: 'nota' }, v.scheda.google_evento_id ? 'Routine scritta anche in Google Calendar («Alfred prova»).' : 'Routine non ancora scritta in Google Calendar.'),
        h('div', { class: 'azioni sinistra' }, h('button', { onclick: () => { f.chiudi(); location.hash = '#/abitudini'; } }, 'Apri le abitudini'))),
    });
    return;
  }
  if (v.tipo !== 'google') return;
  const quando = v.giornata
    ? (aggiungiGiorni(v.inizio, 1) === v.fine ? `${giornoTesto(v.inizio)}, tutto il giorno` : `Dal ${giornoTesto(v.inizio)} al ${giornoTesto(aggiungiGiorni(v.fine, -1))}`)
    : intervalloTesto(v.inizio, v.fine);
  apriFinestra({
    titolo: v.titolo,
    corpo: h('div', { class: 'modulo' },
      h('p', {}, quando),
      h('p', { class: 'nota' }, h('span', { class: 'pallino', style: `--colore:${v.colore}` }), ' ', v.calendario),
      v.luogo ? h('p', {}, 'Luogo: ', v.luogo) : null,
      h('p', { class: 'nota' }, 'Evento di Google Calendar: Alfred lo mostra soltanto e non lo modifica.'),
      v.link ? h('div', { class: 'azioni sinistra' }, h('a', { class: 'bottone', href: v.link, target: '_blank', rel: 'noopener' }, 'Apri in Google Calendar')) : null),
  });
}

function etichettaOrario(v) {
  if (v.tipo === 'alfred') {
    const s = v.b.stato;
    return `${oraTesto(v.inizio)}–${oraTesto(v.fine)}${s === 'da_scrivere' ? ' · non scritto' : s === 'saltato' ? ' · saltato' : s === 'svolto' ? ' · svolto' : ''}`;
  }
  return `${oraTesto(v.inizio)}–${oraTesto(v.fine)}`;
}

function elementoVoce(v, classe = '') {
  if (v.tipo === 'occupato') {
    return h('div', { class: `evento occupato ${classe}`, title: `Occupato ${oraTesto(v.inizio)}–${oraTesto(v.fine)}` },
      classe ? [h('strong', {}, 'Occupato'), h('small', {}, etichettaOrario(v))] : null);
  }
  const tipoClasse = v.tipo === 'alfred' ? `alfred b-${v.b.stato}` : v.tipo === 'routine' ? 'routine' : 'google';
  return h('button', {
    class: `evento ${tipoClasse} ${classe}`, style: `--colore:${v.colore};`,
    title: `${v.titolo} · ${v.giornata ? 'tutto il giorno' : etichettaOrario(v)}${v.calendario ? ` · ${v.calendario}` : v.progetto ? ` · ${v.progetto}` : ''}`,
    onclick: () => apriEvento(v),
  }, h('strong', {}, v.titolo), v.giornata ? null : h('small', {}, etichettaOrario(v)));
}

export function vistaCalendario(ridisegna) {
  ridisegnaCalendario = ridisegna;
  const telefono = eTelefono();
  const oggi = giornoRoma(new Date());
  if (!st.rif) st.rif = oggi;
  const vista = VISTE.some(([v]) => v === st.vista) ? st.vista : (telefono ? 'giorno' : 'settimana');
  const p = periodo(vista, st.rif);
  const voce = st.dati[p.chiave];
  if (googleCollegato() && !voce?.inCarico && !(voce?.errore) && (!voce?.quando || Date.now() - voce.quando > RILETTURA_MS)) carica(p, ridisegna);
  const tutte = voci(p, voce);

  const scegliVista = (v) => { st.vista = v; localStorage.setItem('alfred-vista-calendario', v); ridisegna(); };
  const vai = (n) => {
    if (vista === 'giorno') st.rif = aggiungiGiorni(st.rif, n);
    else if (vista === 'settimana') st.rif = aggiungiGiorni(st.rif, 7 * n);
    else { const [a, m] = st.rif.split('-').map(Number); const t = new Date(Date.UTC(a, m - 1 + n, 1)); st.rif = t.toISOString().slice(0, 10); }
    ridisegna();
  };
  const apriGiorno = (g) => { st.rif = g; scegliVista('giorno'); };
  const aggiorna = async () => {
    st.inCorso = true; ridisegna();
    try {
      const r = await sincronizza();
      st.dati = {}; svuotaEventi();
      avviso(r.modifiche.length ? `Recepite ${r.modifiche.length} modifiche fatte in Google.` : 'Calendario aggiornato.');
    } catch (e) { avviso(e.message, 'errore'); }
    st.inCorso = false; ridisegna();
  };
  const commuta = (nome) => {
    if (st.nascosti.has(nome)) st.nascosti.delete(nome); else st.nascosti.add(nome);
    localStorage.setItem('alfred-calendari-nascosti', JSON.stringify([...st.nascosti]));
    ridisegna();
  };

  const [anno, mese] = st.rif.split('-').map(Number);
  const titolo = vista === 'giorno' ? giornoTesto(st.rif)
    : vista === 'settimana' ? `${giornoTesto(p.giorni[0])} – ${giornoTesto(p.giorni[6])}`
      : `${MESI_LUNGHI[mese - 1]} ${anno}`;

  const testa = h('header', { class: 'testata' },
    h('h1', {}, 'Calendario'),
    h('div', { class: 'azioni strette' },
      h('div', { class: 'scelta-vista', role: 'group', 'aria-label': 'Vista' },
        VISTE.map(([v, nome]) => h('button', { class: v === vista ? 'attiva' : '', 'aria-pressed': String(v === vista), onclick: () => scegliVista(v) }, nome))),
      h('button', { onclick: () => vai(-1), 'aria-label': 'Indietro' }, '◀'),
      h('button', { onclick: () => { st.rif = oggi; ridisegna(); } }, 'Oggi'),
      h('button', { onclick: () => vai(1), 'aria-label': 'Avanti' }, '▶'),
      h('button', { class: 'primario', disabled: st.inCorso || !googleCollegato(), onclick: aggiorna }, st.inCorso ? 'Aggiorno…' : 'Aggiorna da Google')));

  const calendari = voce?.modo === 'eventi' ? voce.calendari : [];
  const legenda = h('div', { class: 'legenda-calendari' },
    [{ nome: ALFRED, colore: 'var(--accento)' }, { nome: ROUTINE, colore: COLORE_ROUTINE }, ...calendari].map((c) => h('label', { class: `voce-legenda ${st.nascosti.has(c.nome) ? 'spenta' : ''}`, title: c.non_letto ? 'Google non ha restituito gli eventi di questo calendario' : '' },
      h('input', { type: 'checkbox', checked: !st.nascosti.has(c.nome), onchange: () => commuta(c.nome) }),
      h('span', { class: 'pallino', style: `--colore:${c.colore}` }), c.nome, c.non_letto ? ' (non letto)' : '')));

  const avvisi = [
    h('p', { class: 'titolo-periodo' }, titolo, voce?.inCarico ? h('small', {}, ' · aggiorno…') : null),
    googleCollegato() ? null : h('p', { class: 'nota allerta' }, 'Google Calendar non è collegato: vedi solo i blocchi già noti ad Alfred. Collegalo da «Dati e collegamenti».'),
    st.permessoMancante ? h('p', { class: 'nota allerta' }, 'Per vedere gli eventi di tutti i tuoi calendari, Google deve concedere ad Alfred un permesso nuovo (sola lettura). Per ora vedi gli orari occupati in grigio. ',
      h('button', { class: 'piccolo primario', onclick: collegaGoogle }, 'Ricollega Google')) : null,
    voce?.errore ? h('p', { class: 'nota allerta' }, `Eventi di Google non disponibili: ${voce.errore} `, h('button', { class: 'piccolo', onclick: () => { delete st.dati[p.chiave]; ridisegna(); } }, 'Riprova')) : null,
    legenda,
  ];

  let corpo;
  if (vista === 'mese') corpo = vistaMese(p, tutte, oggi, mese, telefono, apriGiorno);
  else if (vista === 'settimana' && telefono) corpo = agenda(p, tutte, oggi);
  else corpo = griglia(p, tutte, oggi, apriGiorno);
  return h('div', { class: 'pagina calendario' }, testa, avvisi, corpo);
}

/** Elenco giorno per giorno (settimana su iPhone). */
function agenda(p, tutte, oggi) {
  return h('div', { class: 'agenda' }, p.giorni.map((g) => {
    const giornata = tutte.filter((v) => tuttoIlGiorno(v, g));
    const conOra = tutte.filter((v) => !v.giornata).map((v) => ({ v, r: nelGiorno(g, v.inizio, v.fine) })).filter((x) => x.r).sort((x, y) => x.r.i - y.r.i);
    return h('section', { class: `agenda-giorno ${g === oggi ? 'oggi' : ''}` },
      h('h3', {}, giornoTesto(g)),
      giornata.map((v) => elementoVoce(v, 'in-lista giornata')),
      conOra.map(({ v }) => elementoVoce(v, 'in-lista')),
      giornata.length || conOra.length ? null : h('p', { class: 'nota' }, 'Nessun impegno'));
  }));
}

/** Griglia a ore per uno o sette giorni, con la fascia degli eventi di tutto il giorno in alto. */
function griglia(p, tutte, oggi, apriGiorno) {
  const giorni = p.giorni;
  const perGiorno = giorni.map((g) => affianca(tutte.filter((v) => !v.giornata).map((v) => ({ ...v, r: nelGiorno(g, v.inizio, v.fine) })).filter((v) => v.r)));
  const minuti = perGiorno.flat();
  const prima = Math.min(6, ...minuti.map((v) => Math.floor(v.r.da / 60)));
  const ultima = Math.max(22, ...minuti.map((v) => Math.ceil(v.r.a / 60)));
  const ore = Array.from({ length: ultima - prima }, (_, i) => prima + i);
  const colonne = `52px repeat(${giorni.length}, minmax(0, 1fr))`;
  const giornata = giorni.map((g) => tutte.filter((v) => tuttoIlGiorno(v, g)));
  const adesso = partiRoma(new Date());
  const minutoAdesso = adesso.ora * 60 + adesso.minuto;

  return h('div', { class: `settimana ${giorni.length === 1 ? 'un-giorno' : ''}` },
    h('div', { class: 'settimana-testa', style: `grid-template-columns:${colonne}` }, h('span', {}),
      giorni.map((g) => h('button', { class: `testa-giorno ${g === oggi ? 'oggi' : ''}`, onclick: () => apriGiorno(g) }, giornoTesto(g)))),
    giornata.some((x) => x.length) ? h('div', { class: 'fascia-giornata', style: `grid-template-columns:${colonne}` },
      h('span', { class: 'nota' }, 'tutto il giorno'),
      giornata.map((lista) => h('div', {}, lista.map((v) => elementoVoce(v, 'giornata'))))) : null,
    h('div', { class: 'settimana-corpo', style: `grid-template-columns:${colonne};height:${ore.length * ALTEZZA_ORA}px` },
      h('div', { class: 'ore' }, ore.map((o) => h('span', { style: `height:${ALTEZZA_ORA}px` }, `${String(o).padStart(2, '0')}:00`))),
      giorni.map((g, i) => h('div', { class: `giorno ${g === oggi ? 'oggi' : ''}` },
        perGiorno[i].map((v) => {
          const su = Math.max(v.r.da, prima * 60), giu = Math.min(v.r.a, ultima * 60);
          if (giu <= su) return null;
          const el = elementoVoce(v);
          el.style.top = `${((su - prima * 60) / 60) * ALTEZZA_ORA}px`;
          el.style.height = `${Math.max(((giu - su) / 60) * ALTEZZA_ORA, 16)}px`;
          el.style.left = `calc(${(v.colonna / v.colonne) * 100}% + 1px)`;
          el.style.width = `calc(${100 / v.colonne}% - 3px)`;
          el.style.right = 'auto';
          return el;
        }),
        g === oggi && minutoAdesso >= prima * 60 && minutoAdesso <= ultima * 60
          ? h('div', { class: 'linea-adesso', style: `top:${((minutoAdesso - prima * 60) / 60) * ALTEZZA_ORA}px` }) : null))));
}

/** Mese: una casella per giorno con i primi impegni; un clic sul giorno apre la vista del giorno. */
function vistaMese(p, tutte, oggi, mese, telefono, apriGiorno) {
  const massimo = telefono ? 0 : 3;
  return h('div', { class: 'mese' },
    ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map((g) => h('span', { class: 'mese-testa' }, g)),
    p.giorni.map((g) => {
      const delGiorno = [
        ...tutte.filter((v) => tuttoIlGiorno(v, g)).map((v) => ({ v, t: -1 })),
        ...tutte.filter((v) => !v.giornata && v.tipo !== 'occupato').map((v) => ({ v, r: nelGiorno(g, v.inizio, v.fine) })).filter((x) => x.r).map((x) => ({ v: x.v, t: x.r.i })),
      ].sort((x, y) => x.t - y.t).map((x) => x.v);
      const fuori = Number(g.slice(5, 7)) !== mese;
      return h('div', { class: `casella ${g === oggi ? 'oggi' : ''} ${fuori ? 'fuori' : ''}`, role: 'button', tabindex: '0',
        'aria-label': `${giornoTesto(g)}: ${delGiorno.length} impegni`, onclick: () => apriGiorno(g),
        onkeydown: (e) => { if (e.key === 'Enter') apriGiorno(g); } },
      h('span', { class: 'numero' }, Number(g.slice(8))),
      telefono
        ? h('div', { class: 'puntini' }, delGiorno.slice(0, 6).map((v) => h('span', { class: 'pallino', style: `--colore:${v.colore}` })))
        : [delGiorno.slice(0, massimo).map((v) => h('span', { class: `voce-mese ${v.tipo}`, style: `--colore:${v.colore}`, title: v.titolo },
          v.giornata ? null : h('small', {}, oraTesto(v.inizio)), ' ', v.titolo)),
        delGiorno.length > massimo ? h('small', { class: 'altri' }, `+${delGiorno.length - massimo} altri`) : null]);
    }));
}
