// Animazioni piene o ridotte. Scelta dell'utilizzatore in «Configura Alfred», ricordata sul dispositivo
// (localStorage «alfred-animazioni»). Predefinito: piene, anche se il sistema ha «Riduci movimento» attivo
// (decisione dell'utilizzatore del 7 dicembre 2026: vuole il cervello animato).
// Con «ridotte» la pagina ha la classe `movimento-ridotto` e il cervello gira piano, senza scariche.

const CHIAVE = 'alfred-animazioni';

export const animazioniRidotte = () => localStorage.getItem(CHIAVE) === 'ridotte';
/** Vero se il sistema chiede di ridurre il movimento (solo per avvisare: la scelta di Alfred resta quella salvata). */
export const sistemaRidotto = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function applicaAnimazioni() {
  document.documentElement.classList.toggle('movimento-ridotto', animazioniRidotte());
}

export function scegliAnimazioni(valore) {
  localStorage.setItem(CHIAVE, valore === 'ridotte' ? 'ridotte' : 'piene');
  applicaAnimazioni();
}

applicaAnimazioni();
