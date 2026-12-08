// Storico dell'anno delle abitudini (passo 3c): casella nascosta dentro il riquadro «Titoli», a destra di Produttività.
// Toccandola si apre sotto le aree il pannello: mappa a quadretti dell'anno, filtro, mesi, serie migliori, traguardi.

import { h } from '../ui.js';
import { S } from '../archivio.js';
import { giornoRoma, giornoTesto } from '../fuso.js';
import { frequenzaTesto } from '../abitudini.js';
import {
  MESI, abitudiniFiltrate, sceltaFiltri, anniDisponibili, mappaAnno, mesiAnno, rispettoAnno, volteFatteAnno,
  serieMiglioreAnno, mappeDi, pomodoriMesi, traguardiAnno,
} from '../storico.js';

// Stato della vista: resta finché la pagina è aperta (la pagina si ridisegna a ogni cambio di dati).
let aperto = false;
let anno = null;
let filtro = 'tutte';
let giornoScelto = null;
let scorrimento = null; // posizione della mappa che scorre di lato (iPhone)

const oggiRoma = () => giornoRoma(new Date());
const ridisegna = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
const perc = (x) => (x == null ? '—' : `${x}%`);
const ore = (minuti) => (minuti ? `${String(Math.round((minuti / 60) * 10) / 10).replace('.', ',')} h` : '—');
const GIORNI_RIGA = ['lun', '', 'mer', '', 'ven', '', 'dom'];

function annoInUso(oggi) {
  const anni = anniDisponibili(S.abitudini, oggi);
  if (anno == null || !anni.includes(anno)) anno = anni[anni.length - 1];
  return anni;
}

function filtroInUso() {
  const scelte = sceltaFiltri(S.abitudini);
  if (!scelte.some(([k]) => k === filtro)) filtro = 'tutte';
  return scelte;
}

/** Sesta casella delle aree: si apre e si chiude con un tocco. */
export function casellaStorico() {
  const oggi = oggiRoma();
  annoInUso(oggi);
  filtroInUso();
  const abitudini = abitudiniFiltrate(S.abitudini, filtro);
  const mesi = mesiAnno(abitudini, S.abitudini_registrazioni, anno, oggi);
  const tot = rispettoAnno(abitudini, S.abitudini_registrazioni, anno, oggi);
  return h('button', {
    class: `titolo-voce storico-casella ${aperto ? 'aperta' : ''}`, 'aria-expanded': aperto ? 'true' : 'false', 'aria-controls': 'storico-pannello',
    onclick: () => { aperto = !aperto; if (!aperto) giornoScelto = null; ridisegna(); },
  },
  h('p', { class: 'titolo-area' }, 'Storico dell\'anno'),
  h('p', { class: 'titolo-nome' }, `${anno}`, h('span', { class: 'storico-casella-perc' }, tot.percentuale == null ? '' : ` · ${tot.percentuale}%`)),
  h('div', { class: 'storico-mini', 'aria-hidden': 'true' },
    mesi.map((m) => h('span', { class: m.percentuale == null ? 'vuoto' : '', style: `--altezza:${m.percentuale == null ? 8 : Math.max(8, m.percentuale)}%`, title: `${m.nome}: ${perc(m.percentuale)}` }))),
  h('small', { class: 'nota' }, aperto ? '▴ Tocca per chiudere' : '▾ Tocca per aprire'));
}

/** Pannello dello storico, a tutta larghezza sotto le aree. Nascosto finché non si tocca la casella. */
export function pannelloStorico() {
  if (!aperto) return null;
  const oggi = oggiRoma();
  const anni = annoInUso(oggi);
  const scelte = filtroInUso();
  const abitudini = abitudiniFiltrate(S.abitudini, filtro);
  const reg = S.abitudini_registrazioni;
  const { settimane, mesi: etichette } = mappaAnno(abitudini, reg, anno, oggi);
  const mesi = mesiAnno(abitudini, reg, anno, oggi);
  const tot = rispettoAnno(abitudini, reg, anno, oggi);
  const volte = volteFatteAnno(abitudini, reg, anno);
  const mappe = mappeDi(abitudini, reg);
  const serie = abitudini.map((ab) => ({ ab, ...serieMiglioreAnno(ab, mappe.get(ab.id), anno, oggi) }))
    .sort((a, b) => b.migliore - a.migliore || a.ab.nome.localeCompare(b.ab.nome));
  const conPomodori = filtro === 'tutte' || filtro === 'tema:Produttività';
  const minuti = conPomodori ? pomodoriMesi(S.pomodori || [], anno) : null;
  const traguardi = traguardiAnno(S.titoli_raggiunti || [], S.macro_obiettivi || [], S.abitudini, anno, filtro);
  const i = anni.indexOf(anno);
  if (giornoScelto && !giornoScelto.startsWith(`${anno}-`)) giornoScelto = null;

  const quadretto = (g) => {
    if (!g) return h('span', { class: 'storico-g fuori', 'aria-hidden': 'true' });
    const descrizione = g.stato === 'futuro' ? 'giorno futuro' : g.stato === 'vuoto' ? 'nessuna abitudine ancora iniziata'
      : g.stato === 'libero' ? 'nessuna abitudine prevista' : `${g.fatte} di ${g.previste} (${g.percentuale}%)${g.stato === 'oggi' ? ', oggi' : ''}`;
    const classe = ['storico-g', g.stato, g.livello != null ? `l${g.livello}` : '', g.giorno === giornoScelto ? 'scelto' : ''].join(' ');
    if (g.stato === 'futuro' || g.stato === 'vuoto') return h('span', { class: classe, title: `${giornoTesto(g.giorno)}: ${descrizione}` });
    return h('button', {
      class: classe, title: `${giornoTesto(g.giorno)}: ${descrizione}`, 'aria-label': `${giornoTesto(g.giorno)}: ${descrizione}`,
      onclick: () => { giornoScelto = giornoScelto === g.giorno ? null : g.giorno; ridisegna(); },
    });
  };

  const mappa = h('div', { class: 'storico-mappa', onscroll: (e) => { scorrimento = e.currentTarget.scrollLeft; } },
    h('div', { class: 'storico-griglia', style: `--colonne:${settimane.length}` },
      h('span', { class: 'storico-angolo' }),
      etichette.map((m) => h('span', { class: 'storico-mese', style: `grid-column:${m.colonna + 2} / span 4` }, MESI[m.mese - 1])),
      GIORNI_RIGA.map((t, r) => h('span', { class: 'storico-giorno-riga', style: `grid-row:${r + 2}` }, t)),
      settimane.map((col, c) => col.map((g, r) => {
        const el = quadretto(g);
        el.style.gridColumn = String(c + 2);
        el.style.gridRow = String(r + 2);
        return el;
      }))));
  // Sulla mappa che scorre di lato (iPhone) si parte dai mesi più recenti, poi si ricorda la posizione.
  requestAnimationFrame(() => { if (mappa.isConnected) mappa.scrollLeft = scorrimento ?? mappa.scrollWidth; });

  const scelto = giornoScelto ? settimane.flat().find((g) => g?.giorno === giornoScelto) : null;
  const ESITI = { fatta: ['✓', 'fatta'], mancata: ['✗', 'mancata'], 'da-fare': ['…', 'da fare oggi'], libera: ['·', 'non fatta (non ha un giorno fisso)'], 'in-piu': ['+', 'fatta in più (giorno non previsto)'] };

  return h('div', { class: 'storico-pannello', id: 'storico-pannello' },
    h('div', { class: 'storico-testa' },
      h('div', { class: 'storico-anno' },
        h('button', { class: 'icona', 'aria-label': 'Anno precedente', disabled: i <= 0, onclick: () => { anno = anni[i - 1]; scorrimento = null; ridisegna(); } }, '◀'),
        h('strong', {}, `${anno}`),
        h('button', { class: 'icona', 'aria-label': 'Anno successivo', disabled: i >= anni.length - 1, onclick: () => { anno = anni[i + 1]; scorrimento = null; ridisegna(); } }, '▶')),
      h('label', { class: 'storico-filtro' }, h('span', { class: 'nota' }, 'Mostra'),
        h('select', { 'aria-label': 'Abitudini da mostrare', onchange: (e) => { filtro = e.target.value; giornoScelto = null; ridisegna(); } },
          scelte.map(([k, t]) => h('option', { value: k, selected: k === filtro }, t)))),
      h('button', { class: 'piccolo', onclick: () => { aperto = false; giornoScelto = null; ridisegna(); } }, 'Chiudi lo storico')),
    !abitudini.length ? h('p', { class: 'nota' }, 'Nessuna abitudine attiva da mostrare.') : [
      h('div', { class: 'storico-cifre' },
        h('div', { class: 'cifra' }, h('strong', {}, perc(tot.percentuale)), h('span', {}, tot.richieste ? `rispetto dell'anno · ${tot.fatte} di ${tot.richieste} volte` : 'rispetto dell\'anno')),
        h('div', { class: 'cifra' }, h('strong', {}, String(volte)), h('span', {}, 'volte fatte nell\'anno (anche quelle in più)')),
        h('div', { class: 'cifra' }, h('strong', {}, serie[0]?.migliore ? `${serie[0].migliore}` : '—'),
          h('span', {}, serie[0]?.migliore ? `${serie[0].unita} di fila: serie migliore (${serie[0].ab.nome})` : 'serie migliore'))),
      mappa,
      h('div', { class: 'storico-legenda', 'aria-hidden': 'true' },
        h('span', { class: 'storico-voce-legenda' }, 'Nulla fatto', ['l0', 'l1', 'l2', 'l3', 'l4'].map((l) => h('span', { class: `storico-g previsto ${l}` })), 'Tutto fatto'),
        h('span', { class: 'storico-voce-legenda' }, h('span', { class: 'storico-g libero' }), 'Niente in programma'),
        h('span', { class: 'storico-voce-legenda' }, h('span', { class: 'storico-g futuro' }), 'Senza dati')),
      scelto ? h('div', { class: 'storico-dettaglio', role: 'status' },
        h('strong', {}, giornoTesto(scelto.giorno), scelto.percentuale != null ? ` · ${scelto.fatte} di ${scelto.previste} (${scelto.percentuale}%)` : ' · nessuna abitudine prevista'),
        h('ul', {}, scelto.voci.map((v) => h('li', { class: `esito-${v.esito}` },
          h('span', { class: 'storico-segno' }, ESITI[v.esito][0]), ` ${v.abitudine.nome} `, h('small', { class: 'nota' }, `${ESITI[v.esito][1]} · ${frequenzaTesto(v.abitudine)}`))))) : h('p', { class: 'nota' }, 'Tocca un quadretto per vedere cosa hai fatto quel giorno.'),
      h('div', { class: 'storico-colonne' },
        h('section', {}, h('h3', {}, 'Mese per mese'),
          h('table', { class: 'storico-mesi' },
            h('thead', {}, h('tr', {}, h('th', {}, 'Mese'), h('th', {}, 'Rispetto'), h('th', {}, 'Volte'), conPomodori ? h('th', {}, 'Pomodoro') : null)),
            h('tbody', {}, mesi.map((m, k) => h('tr', { class: m.futuro ? 'futuro' : '' },
              h('td', {}, m.nome),
              h('td', {}, m.percentuale == null ? '—' : h('span', { class: 'storico-barra' }, h('span', { style: `width:${m.percentuale}%` }), h('em', {}, `${m.percentuale}%`))),
              h('td', {}, m.richieste ? `${m.fatte} di ${m.richieste}` : '—'),
              conPomodori ? h('td', {}, ore(minuti[k])) : null))))),
        h('section', {}, h('h3', {}, 'Serie migliori dell\'anno'),
          h('ul', { class: 'storico-elenco' }, serie.map((s) => h('li', {}, h('span', {}, s.ab.nome), h('strong', {}, s.migliore ? `${s.migliore} ${s.unita}` : '—'))))),
        h('section', {}, h('h3', {}, 'Traguardi dell\'anno'),
          traguardi.length ? h('ul', { class: 'storico-elenco' }, traguardi.map((t) => h('li', {},
            h('span', {}, h('strong', {}, t.testo), h('small', { class: 'nota' }, ` · ${t.di}`)), h('small', {}, giornoTesto(t.giorno)))))
            : h('p', { class: 'nota' }, 'Nessun titolo o macro obiettivo raggiunto in quest\'anno.'))),
      h('p', { class: 'nota' }, 'Le abitudini archiviate non entrano nello storico. Le abitudini «a volte a settimana» colorano un giorno solo quando le fai: '
        + 'non hanno un giorno fisso, quindi non lo abbassano mai. Il rispetto dei mesi conta come i macro obiettivi: le spunte in più della settimana non contano, '
        + 'oggi e la settimana in corso non abbassano la percentuale finché non sono finiti.'),
    ]);
}
