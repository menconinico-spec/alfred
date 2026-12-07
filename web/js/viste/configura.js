// «Configura Alfred»: finestra delle impostazioni aperta dal pulsante in basso a sinistra della schermata principale.
// Per ora: voce e tono di Alfred, animazioni piene o ridotte, e come funziona il saluto all'apertura. Le altre impostazioni
// (Google Calendar, copia dei dati, cronologia) restano nella pagina «Dati e collegamenti».

import { h, apriFinestra } from '../ui.js';
import { pannelloVoce } from './voce.js';
import { animazioniRidotte, scegliAnimazioni, sistemaRidotto } from '../movimento.js';

/** Apre la finestra. `alleImpostazioni` (facoltativa) porta alla pagina «Dati e collegamenti». */
export function apriConfigura({ alleImpostazioni } = {}) {
  return apriFinestra({
    titolo: 'Configura Alfred',
    larga: true,
    corpo: (f) => h('div', { class: 'configura' },
      h('section', { class: 'riquadro' },
        h('h2', {}, 'Voce e tono'),
        pannelloVoce()),
      h('section', { class: 'riquadro' },
        h('h2', {}, 'Animazioni'),
        h('p', {}, 'Piene: il cervello corre, spara scariche e si accende quando ci passi sopra. Ridotte: gira piano, senza scariche né ingressi animati.'),
        h('div', { class: 'azioni sinistra' },
          ['piene', 'ridotte'].map((v) => {
            const scelta = animazioniRidotte() ? 'ridotte' : 'piene';
            return h('button', { class: `pastiglia ${scelta === v ? 'attiva' : ''}`, 'aria-pressed': String(scelta === v),
              onclick: () => { scegliAnimazioni(v); f.ridisegna(); } }, v === 'piene' ? 'Piene' : 'Ridotte');
          })),
        sistemaRidotto() ? h('p', { class: 'nota' }, 'Questo dispositivo ha «Riduci movimento» attivo nelle sue impostazioni: Alfred mostra comunque le animazioni piene, salvo che tu scelga «Ridotte» qui. La scelta vale al prossimo ingresso nella schermata principale.') : h('p', { class: 'nota' }, 'La scelta vale al prossimo ingresso nella schermata principale.')),
      h('section', { class: 'riquadro' },
        h('h2', {}, 'Saluto all\'apertura'),
        h('ul', { class: 'elenco-semplice' },
          h('li', {}, h('strong', {}, 'Prima apertura della giornata: '), 'buongiorno, buon pomeriggio o buonasera secondo l\'ora.'),
          h('li', {}, h('strong', {}, 'Aperture successive: '), '«Ben trovato Signore, a sua disposizione per raggiungere gli obiettivi».'),
          h('li', {}, h('strong', {}, 'Musica: '), 'Back in Black fino alle 19, poi musica classica fino alle 22. Dalle 22 alle 6 Alfred resta in silenzio.')),
        h('p', { class: 'nota' }, 'Voce e musica le fa Alfred.app sul Mac. Sul telefono la pagina parla solo quando tocchi «Ascolta Alfred» e non suona musica.')),
      h('section', { class: 'riquadro' },
        h('h2', {}, 'Altre impostazioni'),
        h('p', {}, 'Collegamento a Google Calendar, copia dei dati e cronologia delle modifiche.'),
        h('div', { class: 'azioni sinistra' },
          h('button', { class: 'primario', onclick: () => { f.chiudi(); if (alleImpostazioni) alleImpostazioni(); else location.hash = '#/dati'; } },
            'Apri «Dati e collegamenti»')))),
  });
}
