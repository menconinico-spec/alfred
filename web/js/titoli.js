// Regole dei titoli e dei livelli delle abitudini (passo 3a). Funzioni pure: non leggono l'orologio.
//
// Ogni abitudine ha le volte richieste nella sua durata (dal giorno di inizio, `durata_giorni` giorni).
// Il titolo sale di un gradino ogni 1/n delle volte richieste (n = titoli della scala: 10 per le aree, 12 la generale):
// al 100% entro la scadenza si arriva al titolo massimo. Le spunte in più non contano (nei giorni non previsti,
// oltre le volte della settimana, dopo la scadenza). Un titolo raggiunto non si perde: lo ricorda l'archivio.

import { aggiungiGiorni, lunediDi } from './fuso.js';
import { perGiorno, prevista, fatta } from './abitudini.js';
import { DURATA_PREDEFINITA } from './schede.js';

export const SCALE = {
  Corpo: ['Recluta', 'Soldato', 'Caporale', 'Sergente', 'Maresciallo', 'Tenente', 'Capitano', 'Maggiore', 'Colonnello', 'Generale'],
  Mente: ['Uditore', 'Discepolo', 'Praticante', 'Prokopton', 'Filosofo', 'Custode della virtù', 'Maestro', 'Guida', 'Saggio', 'Sophos'],
  Spirito: ['Cercatore', 'Pellegrino', 'Novizio', 'Discepolo', 'Monaco', 'Contemplativo', 'Maestro', 'Guru', 'Mistico', 'Illuminato'],
  Business: ['Stagista', 'Junior Analyst', 'Specialista', 'Team Leader', 'Project Manager', 'Operations Manager', 'Amministratore delegato', 'Vice Presidente', 'Presidente', 'Chairman'],
  Produttività: ['Apprendista del workflow', 'Domatore di scadenze', 'Architetto del calendario', 'Ottimizzatore di routine', 'Guardiano del focus',
    'Ingegnere dei sistemi', 'Stratega delle priorità', 'Signore del deep work', 'Maestro dell\'automazione', 'Maestro assoluto del flow'],
};
export const GENERALE = ['Inetto', 'Novizio', 'Apprendista', 'Iniziato', 'Esperto', 'Avanzato', 'Campione', 'Eroe', 'Semidio', 'Leggenda', 'Dio', 'Padre degli Dei'];
/** Produttività come area: pomodori da 30 minuti di concentrazione (somma), non percentuale. */
export const SOGLIE_POMODORI = [10, 25, 50, 100, 200, 400, 700, 1000, 1500, 2500];
export const MINUTI_POMODORO = 30;

/** Scala dei titoli per un tema: quella dell'area, altrimenti la generale (temi scritti a mano o nessun tema). */
export const scalaDi = (tema) => SCALE[tema] || GENERALE;

/** Ultimo giorno dell'obiettivo dell'abitudine (compreso). */
export const scadenzaDi = (ab) => aggiungiGiorni(ab.inizio, (ab.durata_giorni ?? DURATA_PREDEFINITA) - 1);

/**
 * Volte richieste e volte fatte che contano, nella durata dell'abitudine.
 * Giorni precisi: una volta per giorno previsto. Volte a settimana: per ogni settimana (da lunedì) al massimo le volte
 * stabilite e al massimo i giorni di quella settimana che cadono nella durata.
 */
export function conteggio(ab, registrazioni) {
  const mappa = perGiorno(registrazioni, ab.id);
  const fine = scadenzaDi(ab);
  let richieste = 0, fatte = 0;
  if (ab.frequenza === 'volte_settimana') {
    for (let lun = lunediDi(ab.inizio); lun <= fine; lun = aggiungiGiorni(lun, 7)) {
      let giorni = 0, fatteSett = 0;
      for (let i = 0; i < 7; i++) {
        const g = aggiungiGiorni(lun, i);
        if (g < ab.inizio || g > fine) continue;
        giorni++;
        if (fatta(ab, mappa.get(g))) fatteSett++;
      }
      const tetto = Math.min(ab.volte_settimana || 1, giorni);
      richieste += tetto;
      fatte += Math.min(fatteSett, tetto);
    }
  } else {
    for (let g = ab.inizio; g <= fine; g = aggiungiGiorni(g, 1)) {
      if (!prevista(ab, g)) continue;
      richieste++;
      if (fatta(ab, mappa.get(g))) fatte++;
    }
  }
  return { richieste, fatte };
}

/** Gradino raggiunto (0 = nessun titolo ancora, n = titolo massimo) con fatte su richieste e n titoli. */
export function gradino(fatte, richieste, n) {
  if (!richieste) return 0;
  return Math.min(n, Math.floor((fatte / richieste) * n + 1e-9));
}

/** Titolo di un gradino in una scala (null al gradino 0). */
export const titoloDi = (scala, g) => (g > 0 ? scala[g - 1] : null);

/** Quante volte mancano al prossimo gradino (null se è già al massimo). */
export function mancanoAlProssimo(fatte, richieste, n) {
  const g = gradino(fatte, richieste, n);
  if (g >= n || !richieste) return null;
  return Math.max(1, Math.ceil(((g + 1) / n) * richieste - 1e-9) - fatte);
}

/** Titolo di un'abitudine: scala del suo tema, gradino, prossimo titolo e quante volte mancano. */
export function titoloAbitudine(ab, registrazioni) {
  const { richieste, fatte } = conteggio(ab, registrazioni);
  const scala = scalaDi(ab.tema);
  const g = gradino(fatte, richieste, scala.length);
  return {
    chiave: `abitudine:${ab.id}`, scala, gradino: g, titolo: titoloDi(scala, g), prossimo: scala[g] ?? null,
    mancano: mancanoAlProssimo(fatte, richieste, scala.length), fatte, richieste,
    percentuale: richieste ? Math.round((fatte / richieste) * 100) : null,
  };
}

/** Titolo di un insieme di abitudini (un'area o tutte): somma delle fatte su somma delle richieste. */
export function titoloInsieme(chiave, scala, abitudini, registrazioni) {
  let richieste = 0, fatte = 0;
  for (const ab of abitudini) { const c = conteggio(ab, registrazioni); richieste += c.richieste; fatte += c.fatte; }
  const g = gradino(fatte, richieste, scala.length);
  return {
    chiave, scala, gradino: g, titolo: titoloDi(scala, g), prossimo: scala[g] ?? null,
    mancano: mancanoAlProssimo(fatte, richieste, scala.length), fatte, richieste,
    percentuale: richieste ? Math.round((fatte / richieste) * 100) : null,
  };
}

/** Produttività come area: pomodori da 30 minuti fatti in tutto, sulle soglie fisse. */
export function titoloPomodori(minutiConcentrazione) {
  const pomodori = Math.floor((minutiConcentrazione || 0) / MINUTI_POMODORO);
  const g = SOGLIE_POMODORI.filter((s) => pomodori >= s).length;
  const scala = SCALE.Produttività;
  return {
    chiave: 'area:Produttività', scala, gradino: g, titolo: titoloDi(scala, g), prossimo: scala[g] ?? null,
    mancano: g < SOGLIE_POMODORI.length ? SOGLIE_POMODORI[g] - pomodori : null, pomodori,
  };
}

/**
 * Tutti i titoli del momento: generale (tutte le abitudini attive), aree con le loro abitudini (Produttività dai pomodori)
 * e singole abitudini.
 */
export function titoli(abitudini, registrazioni, minutiConcentrazione = 0) {
  const attive = abitudini.filter((a) => !a.archiviata);
  const aree = Object.keys(SCALE).map((tema) => (tema === 'Produttività'
    ? { tema, ...titoloPomodori(minutiConcentrazione) }
    : { tema, ...titoloInsieme(`area:${tema}`, SCALE[tema], attive.filter((a) => a.tema === tema), registrazioni) }));
  return {
    generale: titoloInsieme('generale', GENERALE, attive, registrazioni),
    aree,
    abitudini: attive.map((a) => ({ abitudine: a, ...titoloAbitudine(a, registrazioni) })),
  };
}

/**
 * Titoli nuovi da registrare: confronta i gradini di adesso con i migliori già raggiunti (mappa chiave → gradino).
 * Restituisce solo quelli saliti, con il titolo più alto raggiunto. Un gradino sceso non toglie nulla.
 */
export function nuoviTraguardi(t, raggiunti) {
  const tutti = [t.generale, ...t.aree, ...t.abitudini];
  return tutti.filter((x) => x.gradino > (raggiunti.get(x.chiave) ?? 0));
}

/** Gradino da mostrare: il migliore fra quello di adesso e quello già raggiunto (un titolo non si perde). */
export const gradinoMostrato = (x, raggiunti) => Math.max(x.gradino, raggiunti.get(x.chiave) ?? 0);
