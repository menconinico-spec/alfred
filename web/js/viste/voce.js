// Voce di Alfred: scelta della voce, del tono e saluto parlato.
// Sul Mac, se la pagina è aperta da Alfred.app, la voce del saluto è quella dell'app: l'app passa l'elenco
// delle sue voci e il tono in uso (?voci=[[identificativo, nome], …]&voce=<identificativo>&tono=<velocità>,<altezza>)
// e la scelta torna all'app con l'indirizzo alfred-mac://voce?id=<identificativo>&velocita=<v>&altezza=<a>
// (con &prova=1 la fa solo ascoltare).
// Altrove la pagina parla con le voci del dispositivo; la scelta resta sul dispositivo
// (localStorage «alfred-voce» e «alfred-tono»).
// Il tono è fatto di velocità (1 = normale) e altezza (1 = naturale): sono le sole regolazioni che le voci
// del Mac e del browser permettono. I «toni» sono combinazioni pronte delle due; «Su misura» le lascia regolare.

import { h } from '../ui.js';

const CHIAVE = 'alfred-voce';
const CHIAVE_TONO = 'alfred-tono';
const FRASE_PROVA = 'Buongiorno Signore, sono Alfred. Come posso esserti utile?';
const FRASE_SCELTA = 'Perfetto Signore. Da ora in poi parlerò così.';

/** Toni pronti. Il primo è quello di sempre (predefinito anche in Alfred.app). */
export const TONI = [
  { id: 'maggiordomo', nome: 'Maggiordomo', descrizione: 'calmo e cortese, appena più grave', velocita: 0.94, altezza: 0.95 },
  { id: 'solenne', nome: 'Solenne', descrizione: 'lento e profondo', velocita: 0.82, altezza: 0.78 },
  { id: 'autorevole', nome: 'Autorevole', descrizione: 'deciso, voce bassa', velocita: 1, altezza: 0.85 },
  { id: 'confidenziale', nome: 'Confidenziale', descrizione: 'lento e morbido', velocita: 0.86, altezza: 1.05 },
  { id: 'naturale', nome: 'Naturale', descrizione: 'la voce così com\'è', velocita: 1, altezza: 1 },
  { id: 'energico', nome: 'Energico', descrizione: 'rapido e carico', velocita: 1.14, altezza: 1.08 },
  { id: 'brillante', nome: 'Brillante', descrizione: 'vivace e più acuto', velocita: 1.05, altezza: 1.25 },
];
const PREDEFINITO = TONI[0];
export const LIMITI = { velocita: [0.6, 1.5], altezza: [0.5, 2] };

const tra = (x, [a, b]) => Math.min(b, Math.max(a, x));
const due = (x) => Math.round(x * 100) / 100;

/** Legge un tono scritto «velocità,altezza». Se manca o è sbagliato: il tono predefinito. */
export function leggiTono(testo) {
  const [v, a] = String(testo || '').split(',').map(Number);
  if (!Number.isFinite(v) || !Number.isFinite(a)) return { velocita: PREDEFINITO.velocita, altezza: PREDEFINITO.altezza };
  return { velocita: due(tra(v, LIMITI.velocita)), altezza: due(tra(a, LIMITI.altezza)) };
}
const scriviTono = (t) => `${due(t.velocita)},${due(t.altezza)}`;
/** Il tono pronto che corrisponde a velocità e altezza date, oppure null («su misura»). */
export const tonoPronto = (t) => TONI.find((x) => Math.abs(x.velocita - t.velocita) < 0.011 && Math.abs(x.altezza - t.altezza) < 0.011) || null;

// I parametri si leggono subito: la pagina li toglie dall'indirizzo appena partita.
const parametri = new URLSearchParams(location.search);
if (parametri.get('app') === 'mac') {
  sessionStorage.setItem('alfred-da-app', 'mac');
  if (parametri.get('voci')) sessionStorage.setItem('alfred-voci-app', parametri.get('voci'));
  if (parametri.get('voce')) sessionStorage.setItem('alfred-voce-app', parametri.get('voce'));
  if (parametri.get('tono')) sessionStorage.setItem('alfred-tono-app', parametri.get('tono'));
  if (parametri.get('registrata') === '1') sessionStorage.setItem('alfred-voce-registrata', '1'); else sessionStorage.removeItem('alfred-voce-registrata');
}

/** Vero se Alfred.app saluta con la voce registrata (ElevenLabs): allora voce e toni del Mac non servono. */
export const voceRegistrata = () => daApp() && sessionStorage.getItem('alfred-voce-registrata') === '1';

/** Vero se la pagina è stata aperta da Alfred.app sul Mac. */
export const daApp = () => sessionStorage.getItem('alfred-da-app') === 'mac';

/** Voci di Alfred.app, come le ha passate l'app: [{ id, nome }]. */
export function vociDellApp() {
  try {
    return JSON.parse(sessionStorage.getItem('alfred-voci-app') || '[]')
      .filter((v) => Array.isArray(v) && v.length === 2)
      .map(([id, nome]) => ({ id: String(id), nome: String(nome) }));
  } catch { return []; }
}

/** Fa parlare Alfred.app con una voce e un tono (prova) o le fa salvare la scelta. Chrome chiede il permesso di aprire l'app. */
function chiediAllApp(id, tono, prova) {
  if (!id) return;
  h('a', { href: `alfred-mac://voce?id=${encodeURIComponent(id)}&velocita=${due(tono.velocita)}&altezza=${due(tono.altezza)}${prova ? '&prova=1' : ''}` }).click();
}

export const vociItaliane = () => (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^it/i.test(v.lang));
const nomeBreve = (v) => v.name.replace(/\s*\(.*\)\s*$/, '');

/** Voce scelta su questo dispositivo; altrimenti la migliore italiana disponibile. */
export function voceScelta() {
  const italiane = vociItaliane();
  const salvata = localStorage.getItem(CHIAVE);
  return italiane.find((v) => v.name === salvata)
    || ['Luca', 'Federica', 'Paola', 'Alice', 'Reed', 'Eddy'].map((n) => italiane.find((v) => v.name.startsWith(n))).find(Boolean)
    || italiane[0] || null;
}

/** Tono in uso: quello di Alfred.app se la pagina è aperta dall'app, altrimenti quello di questo dispositivo. */
export const tonoScelto = () => leggiTono(daApp() ? sessionStorage.getItem('alfred-tono-app') : localStorage.getItem(CHIAVE_TONO));

/** La pagina parla (serve un gesto dell'utilizzatore: i browser non lasciano parlare una pagina da sola). */
export function parla(frase, voce = voceScelta(), tono = leggiTono(localStorage.getItem(CHIAVE_TONO))) {
  if (!frase || !('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(frase);
  u.lang = 'it-IT'; u.rate = tono.velocita; u.pitch = tono.altezza;
  if (voce) u.voice = voce;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

function riga(nome, descrizione, inUso, ascolta, scegli, cosa) {
  return h('li', { class: inUso ? 'in-uso' : '' },
    h('span', { class: 'voce-titolo' }, nome, descrizione ? h('small', { class: 'voce-descrizione' }, descrizione) : null),
    inUso ? h('small', { class: 'in-uso-segno' }, 'in uso') : null,
    h('button', { onclick: ascolta, 'aria-label': `Ascolta ${cosa} ${nome}` }, '▶ Ascolta'),
    inUso ? null : h('button', { class: 'primario', onclick: scegli, 'aria-label': `Scegli ${cosa} ${nome}` }, 'Scegli'));
}

/**
 * Contenuto della scelta di voce e tono (usato da «Configura Alfred» e da «Dati e collegamenti»).
 * Si ridisegna da solo quando cambia una scelta.
 */
export function pannelloVoce() {
  const zona = h('div', { class: 'pannello-voce' });
  let suMisura = null; // valori dei cursori «su misura» finché la zona resta aperta

  const conApp = () => daApp() && vociDellApp().length > 0;

  // Cosa fanno «Ascolta» e «Scegli», sul Mac (attraverso Alfred.app) o sul dispositivo.
  const azioni = () => {
    if (conApp()) {
      const voce = () => sessionStorage.getItem('alfred-voce-app');
      return {
        tono: () => leggiTono(sessionStorage.getItem('alfred-tono-app')),
        ascolta: (id, t) => chiediAllApp(id, t, true),
        scegli: (id, t) => {
          chiediAllApp(id, t, false);
          sessionStorage.setItem('alfred-voce-app', id); sessionStorage.setItem('alfred-tono-app', scriviTono(t)); disegna();
        },
        voce,
      };
    }
    const perNome = (nome) => vociItaliane().find((v) => v.name === nome) || voceScelta();
    return {
      tono: () => leggiTono(localStorage.getItem(CHIAVE_TONO)),
      ascolta: (nome, t) => parla(FRASE_PROVA, perNome(nome), t),
      scegli: (nome, t) => {
        localStorage.setItem(CHIAVE, nome); localStorage.setItem(CHIAVE_TONO, scriviTono(t));
        parla(FRASE_SCELTA, perNome(nome), t); disegna();
      },
      voce: () => voceScelta()?.name || null,
    };
  };

  const partiVoci = (a) => {
    const t = a.tono();
    if (conApp()) {
      const scelta = a.voce();
      return [
        h('p', {}, 'La voce con cui Alfred.app ti saluta sul Mac a ogni apertura.'),
        h('ul', { class: 'lista-voci' }, vociDellApp().map((v) => riga(v.nome, null, v.id === scelta,
          () => a.ascolta(v.id, t), () => a.scegli(v.id, t), 'la voce'))),
        h('p', { class: 'nota' }, '«Ascolta» e «Scegli» fanno parlare Alfred.app: Chrome ti chiede il permesso di aprirla, rispondi di sì.'),
      ];
    }
    if (!('speechSynthesis' in window)) return [h('p', { class: 'nota' }, 'Questo browser non sa parlare: su questo dispositivo Alfred resta muto.')];
    const voci = vociItaliane();
    if (!voci.length) return [h('p', { class: 'nota' }, 'Nessuna voce italiana trovata su questo dispositivo.')];
    const attuale = voceScelta();
    return [
      h('p', {}, 'La voce con cui la pagina ti saluta su questo dispositivo, dopo un tocco su «Ascolta Alfred». Ogni dispositivo ha le sue voci e ricorda la sua scelta.'),
      h('ul', { class: 'lista-voci' }, voci.map((v) => riga(nomeBreve(v) + (v.localService ? '' : ' (in rete)'), null, v.name === attuale?.name,
        () => a.ascolta(v.name, t), () => a.scegli(v.name, t), 'la voce'))),
      /Mac/i.test(navigator.platform) ? h('p', { class: 'nota' }, 'Sul Mac il saluto lo fa Alfred.app: per sceglierne voce e tono apri Alfred dall\'icona Alfred.app e torna qui.') : null,
    ];
  };

  const partiToni = (a) => {
    const t = a.tono(), voce = a.voce(), pronto = tonoPronto(t);
    if (!suMisura) suMisura = { ...t };
    const etichetta = h('span', { class: 'cursori-valori' });
    const segna = () => { etichetta.textContent = `velocità ${suMisura.velocita.toFixed(2)} · altezza ${suMisura.altezza.toFixed(2)}`; };
    segna();
    const cursore = (nome, chiave, [min, max]) => h('label', { class: 'cursore' }, h('span', {}, nome),
      h('input', { type: 'range', min, max, step: 0.01, value: suMisura[chiave], 'aria-label': nome,
        oninput: (e) => { suMisura[chiave] = Number(e.target.value); segna(); } }));
    const ugualeAlSalvato = !pronto && Math.abs(suMisura.velocita - t.velocita) < 0.011 && Math.abs(suMisura.altezza - t.altezza) < 0.011;
    return [
      h('p', {}, 'Il modo di parlare di Alfred, con la voce scelta qui sopra. Le voci del Mac e del telefono permettono di regolare due cose: la velocità e l\'altezza (più grave o più acuta). Ogni tono è una loro combinazione.'),
      h('ul', { class: 'lista-toni' }, TONI.map((x) => riga(x.nome, x.descrizione, pronto?.id === x.id,
        () => a.ascolta(voce, x), () => { suMisura = { velocita: x.velocita, altezza: x.altezza }; a.scegli(voce, x); }, 'il tono'))),
      h('div', { class: `su-misura ${!pronto ? 'in-uso' : ''}` },
        h('strong', {}, 'Su misura'), !pronto ? h('small', { class: 'in-uso-segno' }, ' in uso') : null,
        cursore('Velocità', 'velocita', LIMITI.velocita),
        cursore('Altezza', 'altezza', LIMITI.altezza),
        h('div', { class: 'azioni sinistra' }, etichetta,
          h('button', { onclick: () => a.ascolta(voce, suMisura), 'aria-label': 'Ascolta il tono su misura' }, '▶ Ascolta'),
          ugualeAlSalvato ? null : h('button', { class: 'primario', onclick: () => a.scegli(voce, suMisura), 'aria-label': 'Scegli il tono su misura' }, 'Scegli'))),
    ];
  };

  const disegna = () => {
    if (voceRegistrata()) {
      zona.replaceChildren(h('h3', {}, 'Voce'),
        h('p', {}, 'Alfred.app ti saluta con la voce registrata (ElevenLabs): buongiorno dalle 6 alle 14, buon pomeriggio dalle 14 alle 19, buonasera dalle 19 alle 22, «Ben trovato» dalla seconda apertura del giorno.'),
        h('p', { class: 'nota' }, 'Per cambiare una frase: rigenerala su ElevenLabs, mettila nella cartella «accoglienza» con lo stesso nome e chiedi a Claude di ricreare Alfred.app.'));
      return;
    }
    const a = azioni();
    const parlante = conApp() || ('speechSynthesis' in window && vociItaliane().length);
    zona.replaceChildren(...[
      h('h3', {}, 'Voce'),
      ...partiVoci(a),
      parlante ? h('h3', {}, 'Tono di voce') : null,
      ...(parlante ? partiToni(a) : []),
    ].filter(Boolean));
  };
  // Le voci del browser a volte arrivano qualche istante dopo l'apertura.
  if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => { if (zona.isConnected) disegna(); };
  disegna();
  return zona;
}

/** Riquadro «Voce di Alfred» della pagina Dati e collegamenti. */
export function riquadroVoce() {
  return h('section', { class: 'riquadro' },
    h('h2', {}, 'Voce di Alfred'),
    pannelloVoce(),
    h('p', { class: 'nota' }, 'Voci più naturali (per esempio Luca o Federica) si scaricano gratis dalle impostazioni del Mac o dell\'iPhone, nella parte dedicata ai contenuti letti ad alta voce.'));
}
