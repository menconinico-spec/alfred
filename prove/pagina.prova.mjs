// Prove della pagina che non richiedono Google: prove 1, 5, 6, 7, 9, 10, 11 dell'incarico.
// Avvio: (dalla cartella Alfred) npm run pagina   poi, in un'altra finestra:   node prove/pagina.prova.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import {
  sessioneDiProva, eliminaUtenteDiProva, archivioCome, apriBrowser, apriPagina, clicca, pausa, testo, foto,
  esito, tutteRiuscite, MAC, IPHONE, RISULTATI, URL_SB, segreti, funzioneFinta, archivioDiServizio,
} from './attrezzi.mjs';
import { giornoRoma, istanteDi, aggiungiGiorni } from '../web/js/fuso.js';
import { COLORI } from '../web/js/stato.js';
import { fasciaAccoglienza } from '../web/js/riepilogo.js';
import { partiRoma } from '../web/js/fuso.js';

const browser = await apriBrowser();
let sessione;
let a19chiamate = [];
try {
  // ---------- 10a: accesso obbligatorio ----------
  {
    const { pagina } = await apriPagina(browser);
    const t = await testo(pagina, 'body');
    const r = await fetch(`${URL_SB}/rest/v1/attivita?select=id`, { headers: { apikey: segreti.SUPABASE_CHIAVE_PUBBLICA } });
    await foto(pagina, '10-accesso-obbligatorio');
    esito('10a', 'Senza accesso si vede solo la schermata di ingresso e l\'archivio rifiuta la lettura',
      t.includes('Accedi con Google') && !t.includes('Age+') && r.status === 401,
      `pagina: «${t.replace(/\s+/g, ' ').trim().slice(0, 70)}»; archivio senza accesso: risposta ${r.status}`);
    await pagina.close();
  }

  sessione = await sessioneDiProva();
  const db = archivioCome(sessione);

  // ---------- 1: creare, modificare, collegare, ritrovare dopo il riavvio ----------
  let { pagina, errori } = await apriPagina(browser, { sessione });
  await pagina.waitForSelector('.bacheca').catch(async (e) => { console.log('DIAGNOSI avvio:', (await testo(pagina, 'body')).slice(0, 400).replace(/\n/g, ' / ')); throw e; });
  await clicca(pagina, 'button', '+ Aggiungi scheda');
  await pagina.type('.bacheca .nuova-voce input', 'Lancio webinar (prova)');
  await pagina.keyboard.press('Enter');
  await pagina.waitForFunction(() => document.body.innerText.includes('Lancio webinar (prova)') && document.querySelectorAll('.scheda-base:not(.fissa) .sotto-riga').length === 3);
  await foto(pagina, '01a-progetto-mac');
  await clicca(pagina, '.scheda-base:not(.fissa) .scheda-corpo', 'Apri');
  await pagina.waitForSelector('.colonne');
  await clicca(pagina, '.colonna:first-child button', '+ Aggiungi attività');
  await pagina.type('.colonna:first-child .nuova-voce input', 'Scrivere la scaletta (prova)');
  await pagina.keyboard.press('Enter');
  await pagina.waitForSelector('.cartellino');
  await clicca(pagina, '.cartellino', 'Scrivere la scaletta');
  await pagina.waitForSelector('dialog[open] form');
  // modifica: titolo, durata prevista, importanza e urgenza distinte
  await pagina.$eval('dialog[open] input[type=text]', (e) => { e.value = 'Scrivere la scaletta del webinar (prova)'; });
  await pagina.$eval('dialog[open] input[type=number]', (e) => { e.value = '90'; });
  const scelte = await pagina.$$('dialog[open] .griglia-campi select');
  await scelte[1].select('si'); // importante
  await scelte[2].select('no'); // urgente
  await foto(pagina, '01b-scheda-attivita-mac');
  await clicca(pagina, 'button', 'Salva', 'dialog[open]');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'));
  await foto(pagina, '01c-scheda-aperta-mac');
  // riavvio: pagina chiusa e riaperta da zero, lettura diretta dall'archivio
  await pagina.close();
  ({ pagina, errori } = await apriPagina(browser, { sessione, percorso: '#/attivita' }));
  await pagina.waitForSelector('.elenco .cartellino');
  const dopoRiavvio = await testo(pagina);
  const righe = await db('attivita?select=titolo,durata_prevista_min,importante,urgente,stato,sottoschede(titolo,schede(titolo,progetti(nome)))');
  const a0 = righe[0];
  esito('1', 'Attività creata, modificata, collegata a una scheda di Age+ e ritrovata dopo il riavvio',
    dopoRiavvio.includes('Scrivere la scaletta del webinar (prova)') && a0.durata_prevista_min === 90 && a0.importante === true && a0.urgente === false
      && a0.sottoschede.schede.progetti.nome === 'Age+' && a0.sottoschede.schede.titolo === 'Lancio webinar (prova)',
    `archivio: «${a0.titolo}», ${a0.durata_prevista_min} min, importante=${a0.importante}, urgente=${a0.urgente}, in ${a0.sottoschede.schede.progetti.nome} › ${a0.sottoschede.schede.titolo} › ${a0.sottoschede.titolo}; visibile nella pagina riaperta`);

  // nuova attività = subito in «Da pianificare»
  await pagina.goto(pagina.url().replace(/#.*/, '#/matrice'));
  await pagina.waitForSelector('.matrice');
  const matrice0 = await pagina.$eval('.da-pianificare', (e) => e.innerText);
  const inQuadrante = await pagina.$eval('.q2', (e) => e.innerText);
  await foto(pagina, '01d-matrice-mac');
  esito('1b', 'L\'attività entra da sola in «Da pianificare» e nel riquadro giusto della matrice',
    matrice0.includes('Scrivere la scaletta del webinar') && inQuadrante.includes('Scrivere la scaletta del webinar'),
    `«Da pianificare»: ${matrice0.split('\n')[0]}; riquadro «Importante, non urgente» contiene l'attività`);

  // ---------- 5: a fine blocco l'attività resta aperta; durata proposta correggibile ----------
  // Il blocco viene inserito direttamente nell'archivio come se fosse stato scritto e fosse terminato
  // (la scrittura vera su Google è provata a parte, con l'account di Nico).
  const att = (await db('attivita?select=id'))[0];
  const ieri = Date.now() - 26 * 3600000;
  const [b1] = await db('blocchi', 'POST', { attivita_id: att.id, inizio: new Date(ieri).toISOString(), fine: new Date(ieri + 3600000).toISOString(), stato: 'in_calendario', google_evento_id: 'finto1' });
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('.fascia.conferma');
  const statoPrima = (await db(`attivita?id=eq.${att.id}&select=stato`))[0].stato;
  const tempoPrima = await db('registrazioni_tempo?select=id');
  await clicca(pagina, '.fascia.conferma button', 'Scrivere la scaletta');
  await pagina.waitForSelector('dialog[open] input[type=number]');
  const proposta = await pagina.$eval('dialog[open] input[type=number]', (e) => e.value);
  await foto(pagina, '05-fine-blocco-mac');
  await pagina.$eval('dialog[open] input[type=number]', (e) => { e.value = '45'; });
  await clicca(pagina, 'button', 'Conferma il tempo', 'dialog[open]');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'));
  const reg = await db('registrazioni_tempo?select=minuti,blocco_id');
  const statoDopo = (await db(`attivita?id=eq.${att.id}&select=stato,completata_il`))[0];
  esito('5', 'A blocco terminato l\'attività resta aperta finché non si conferma; la durata proposta si corregge',
    statoPrima === 'da_fare' && tempoPrima.length === 0 && proposta === '60' && reg.length === 1 && reg[0].minuti === 45
      && statoDopo.stato === 'in_corso' && statoDopo.completata_il === null,
    `prima della conferma: stato «${statoPrima}», ${tempoPrima.length} tempi registrati; proposta ${proposta} min corretta a 45; dopo: registrati ${reg[0]?.minuti} min, stato «${statoDopo.stato}», non completata`);

  // ---------- 6: attività saltata → «Da pianificare», nulla cancellato ----------
  const [b2] = await db('blocchi', 'POST', { attivita_id: att.id, inizio: new Date(ieri + 7200000).toISOString(), fine: new Date(ieri + 9000000).toISOString(), stato: 'in_calendario', google_evento_id: 'finto2' });
  await pagina.reload({ waitUntil: 'networkidle0' });
  await clicca(pagina, '.fascia.conferma button', 'Scrivere la scaletta');
  await clicca(pagina, 'button', 'Segna come saltato', 'dialog[open]');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'));
  const blocchiDopo = await db('blocchi?select=id,stato&order=inizio');
  const attDopo = await db('attivita?select=id,stato');
  const lista = await pagina.$eval('.da-pianificare', (e) => e.innerText);
  esito('6', 'Un\'attività saltata entra in «Da pianificare» senza cancellare nulla',
    lista.includes('Scrivere la scaletta del webinar') && blocchiDopo.length === 2 && blocchiDopo[1].stato === 'saltato'
      && blocchiDopo[0].stato === 'svolto' && attDopo.length === 1 && (await db('registrazioni_tempo?select=id')).length === 1,
    `blocchi nell'archivio: ${blocchiDopo.map((b) => b.stato).join(', ')}; attività ancora presente (stato «${attDopo[0].stato}»); tempo registrato intatto; visibile in «${lista.split('\n')[0]}»`);

  // ---------- 7: tempo previsto ed effettivo distinti, mai inventati ----------
  await clicca(pagina, '.laterale-barra a', 'Gestione del tempo');
  await pagina.waitForSelector('.tempo-progetto');
  // seconda attività senza durata e senza registrazioni: non deve comparire nessun numero inventato
  const sotto = (await db('sottoschede?select=id,titolo,schede!inner(fissa)&schede.fissa=eq.false&order=posizione'))[0];
  await db('attivita', 'POST', { sottoscheda_id: sotto.id, titolo: 'Preparare le diapositive (prova)' });
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('.tempo-progetto');
  const cifre = await pagina.$$eval('.cifra', (els) => els.map((e) => e.innerText.replace(/\n/g, ' ')));
  await foto(pagina, '07-tempo-mac');
  esito('7', 'Tempo previsto ed effettivo distinti; il blocco saltato non genera tempo; dove manca il dato è scritto che manca',
    cifre[0].includes('1 h 30 min') && cifre[0].includes('1 attività senza durata') && cifre[1].includes('1 h') && cifre[2].includes('45 min'),
    cifre.join(' | '));

  // ---------- 9: errori di rete visibili; ultimo aggiornamento riuscito visibile ----------
  await pagina.goto(pagina.url().replace(/#.*/, '#/attivita'));
  await pagina.waitForSelector('.elenco .cartellino');
  const ultimo = await pagina.$eval('.ultimo', (e) => e.innerText);
  await pagina.setOfflineMode(true);
  await clicca(pagina, '.cartellino', 'Preparare le diapositive');
  await pagina.$eval('dialog[open] input[type=text]', (e) => { e.value = 'Titolo scritto senza rete (prova)'; });
  await clicca(pagina, 'button', 'Salva', 'dialog[open]');
  await new Promise((r) => setTimeout(r, 1500));
  const fascia = await pagina.$eval('.fascia.errore', (e) => e.innerText).catch(() => '');
  const ancoraAperta = !!(await pagina.$('dialog[open]'));
  await pagina.evaluate(() => document.querySelector('dialog[open]')?.close());
  await foto(pagina, '09-errore-di-rete-mac');
  await pagina.setOfflineMode(false);
  const nonSalvato = (await db('attivita?select=titolo')).every((r) => !r.titolo.includes('senza rete'));
  // Tornata la rete la pagina si riallinea anche da sola: «Riprova» va premuto solo se l'avviso c'è ancora.
  await clicca(pagina, '.fascia.errore button', 'Riprova').catch(() => {});
  await pagina.waitForFunction(() => !document.querySelector('.fascia.errore'), { timeout: 10000 });
  esito('9', 'Errore di rete visibile, modifica non data per salvata, ultimo aggiornamento riuscito visibile',
    /Archivio: ultimo aggiornamento riuscito oggi alle \d\d:\d\d/.test(ultimo) && /rete/i.test(fascia) && ancoraAperta && nonSalvato,
    `in pagina: «${ultimo.split('\n')[0]}»; senza rete compare: «${fascia.split('\n')[0].slice(0, 90)}»; la finestra resta aperta e l'archivio non contiene la modifica; con «Riprova» l'avviso sparisce`);

  // ---------- 11: esportazione leggibile e ripristino ----------
  const copia = await pagina.evaluate(async () => (await import('./js/archivio.js')).esporta());
  const fileCopia = join(RISULTATI, '11-copia-di-prova.json');
  writeFileSync(fileCopia, JSON.stringify(copia, null, 2));
  const conteggi = Object.fromEntries(Object.entries(copia.tabelle).map(([k, v]) => [k, v.length]));
  // danno simulato: si elimina la scheda di prova (con attività, blocchi e tempi a cascata) e si cambia un titolo
  const scheda = (await db('schede?fissa=eq.false&select=id'))[0];
  await db(`schede?id=eq.${scheda.id}`, 'DELETE');
  const dopoDanno = { attivita: (await db('attivita?select=id')).length, blocchi: (await db('blocchi?select=id')).length, tempi: (await db('registrazioni_tempo?select=id')).length };
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.goto(pagina.url().replace(/#.*/, '#/dati'));
  await pagina.waitForSelector('input[type=file]');
  await (await pagina.$('input[type=file]')).uploadFile(fileCopia);
  await pagina.waitForSelector('dialog[open] table');
  const anteprima = await pagina.$eval('dialog[open] table', (e) => e.innerText.replace(/\t/g, ' ').replace(/\n/g, ' | '));
  await foto(pagina, '11-anteprima-ripristino-mac');
  await clicca(pagina, 'button', 'Ripristina', 'dialog[open]');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 });
  const dopo = { attivita: await db('attivita?select=titolo,durata_prevista_min&order=creato_il'), blocchi: (await db('blocchi?select=id')).length, tempi: await db('registrazioni_tempo?select=minuti') };
  esito('11', 'Esportazione in formato leggibile e ripristino provato dopo una cancellazione',
    dopoDanno.attivita === 0 && dopo.attivita.length === conteggi.attivita && dopo.blocchi === conteggi.blocchi && dopo.tempi[0]?.minuti === 45
      && dopo.attivita[0].durata_prevista_min === 90 && copia.tabelle.google_credenziali === undefined,
    `copia (testo JSON) con ${JSON.stringify(conteggi)}; dopo la cancellazione: ${JSON.stringify(dopoDanno)}; anteprima: ${anteprima.slice(0, 160)}…; dopo il ripristino: ${dopo.attivita.length} attività, ${dopo.blocchi} blocchi, tempo ${dopo.tempi[0]?.minuti} min`);

  // ---------- 12: pagina del progetto modificabile ----------
  await pagina.goto(pagina.url().replace(/#.*/, '#/progetto'));
  await pagina.waitForSelector('.bacheca');
  await clicca(pagina, '.bacheca button', '+ Aggiungi nota');
  await pagina.type('.bacheca .nuova-voce input', 'Appunti liberi (prova)');
  await pagina.keyboard.press('Enter'); await pausa(pagina, 400);
  // Trascina l'angolo della nota: da 3 a 6 colonne e a 300 punti di altezza
  const misura = () => pagina.evaluate(() => {
    const b = [...document.querySelectorAll('.bacheca .blocco')].find((x) => x.textContent.includes('Appunti liberi (prova)'));
    const r = b.getBoundingClientRect();
    return { x: r.left, y: r.top, l: r.width, a: r.height, tela: b.parentElement.clientWidth };
  });
  const m0 = await misura();
  await pagina.mouse.move(m0.x + m0.l - 6, m0.y + m0.a - 6);
  await pagina.mouse.down();
  await pagina.mouse.move(m0.x + m0.tela / 2 - 10, m0.y + 300, { steps: 8 });
  await pagina.mouse.up(); await pausa(pagina, 500);
  const salvata = (await db('schede?titolo=eq.Appunti%20liberi%20(prova)&select=tipo,larghezza,altezza'))[0];
  await pagina.reload({ waitUntil: 'networkidle0' }); await pagina.waitForSelector('.bacheca');
  const m1 = await misura();
  // Riquadro fisso (Mission) ridimensionato: la misura va nel progetto
  const mis = await pagina.evaluate(() => { const r = document.querySelector('.direzione .blocco').getBoundingClientRect(); return { x: r.left, y: r.top, l: r.width, a: r.height }; });
  await pagina.mouse.move(mis.x + mis.l - 6, mis.y + mis.a - 6);
  await pagina.mouse.down();
  await pagina.mouse.move(mis.x + mis.l / 2, mis.y + 200, { steps: 6 });
  await pagina.mouse.up(); await pausa(pagina, 500);
  const disp = (await db('progetti?nome=eq.Age%2B&select=disposizione'))[0].disposizione;
  await foto(pagina, '12-pagina-modificata');
  // Nuovo progetto dalla barra laterale
  await clicca(pagina, '.laterale-barra button', '+ Nuovo progetto');
  await pagina.type('dialog[open] input[type=text]', 'Progetto di prova');
  await clicca(pagina, 'dialog[open] button', 'Crea il progetto');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 }); await pausa(pagina, 400);
  const progetti = await db('progetti?select=nome,colore_google,schede(titolo,fissa,sottoschede(titolo))&order=posizione');
  const nuovoP = progetti.find((x) => x.nome === 'Progetto di prova');
  const tel12 = await apriPagina(browser, { sessione, schermo: IPHONE });
  await tel12.pagina.waitForSelector('.bacheca');
  const telSborda = await tel12.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await tel12.contesto.close();
  esito('12', 'Pagina del progetto modificabile: blocchi ridimensionabili, note libere, nuovi progetti',
    salvata?.tipo === 'nota' && salvata.larghezza === 6 && salvata.altezza === 300 && Math.abs(m1.a - 300) < 3 && m1.l > m0.l * 1.8
      && disp.mission?.larghezza === 3 && disp.mission?.altezza === 200
      && nuovoP && nuovoP.schede.length === 1 && nuovoP.schede[0].fissa && nuovoP.schede[0].sottoschede.length === 3 && nuovoP.colore_google !== 2 && !telSborda,
    `nota creata e trascinata: nell'archivio larghezza ${salvata?.larghezza}/12, altezza ${salvata?.altezza}; dopo il riavvio è larga ${Math.round(m1.l)} punti (prima ${Math.round(m0.l)}) e alta ${Math.round(m1.a)}; ` +
    `riquadro Mission: ${JSON.stringify(disp.mission)}; nuovo progetto «${nuovoP?.nome}» con scheda fissa e ${nuovoP?.schede[0]?.sottoschede.length} schede interne, colore diverso da Age+; su iPhone la pagina non esce dallo schermo: ${!telSborda}`);

  // ---------- 13: abitudini ----------
  await pagina.goto(pagina.url().replace(/#.*/, '#/abitudini')); await pausa(pagina, 300);
  await clicca(pagina, 'button', '+ Nuova abitudine');
  await pagina.type('dialog[open] input[type=text]', 'Lettura (prova)');
  await clicca(pagina, 'dialog[open] button', 'Crea l\'abitudine');
  await pagina.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 }); await pausa(pagina, 300);
  const abId = (await db('abitudini?select=id'))[0].id;
  // Come se fosse iniziata tre giorni fa, con ieri e l'altro ieri già fatti
  const g = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  await db(`abitudini?id=eq.${abId}`, 'PATCH', { inizio: g(-3) });
  await db('abitudini_registrazioni', 'POST', [{ abitudine_id: abId, giorno: g(-2), valore: 1 }, { abitudine_id: abId, giorno: g(-1), valore: 1 }]);
  await pagina.reload({ waitUntil: 'networkidle0' }); await pausa(pagina, 300);
  const primaSpunta = await testo(pagina, 'main');
  const registrazioniPrima = (await db(`abitudini_registrazioni?giorno=eq.${g(0)}&select=id`)).length;
  await pagina.click('.abitudine .spunta'); await pausa(pagina, 400);
  const dopoSpunta = await testo(pagina, 'main');
  const registrazioniDopo = await db(`abitudini_registrazioni?giorno=eq.${g(0)}&select=valore`);
  await foto(pagina, '13-abitudini');
  await clicca(pagina, '.abitudine-nome', 'Lettura (prova)');
  const schedaAb = await testo(pagina, 'dialog[open]');
  await foto(pagina, '13-abitudine-scheda');
  await pagina.click('dialog[open] .finestra-testa button'); await pausa(pagina, 200);
  await pagina.click('.abitudine .spunta'); await pausa(pagina, 400);
  const dopoTolta = (await db(`abitudini_registrazioni?giorno=eq.${g(0)}&select=id`)).length;
  const tel13 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini' });
  await pausa(tel13.pagina, 300);
  const tel13Sborda = await tel13.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await foto(tel13.pagina, '13-abitudini-iphone');
  await tel13.contesto.close();
  esito('13', 'Abitudini: creazione, spunta del giorno, serie, calendario del mese; nessun dato inventato',
    /0 su 1 fatte/.test(primaSpunta) && /serie di 2 giorni/.test(primaSpunta) && registrazioniPrima === 0
      && /1 su 1 fatte/.test(dopoSpunta) && /serie di 3 giorni/.test(dopoSpunta) && registrazioniDopo.length === 1
      && /Serie attuale\s*3 giorni/.test(schedaAb) && /Totale volte\s*3/.test(schedaAb) && dopoTolta === 0 && !tel13Sborda,
    `prima della spunta: «${primaSpunta.match(/Oggi: [^.]*\./)?.[0]}», ${primaSpunta.match(/serie di \d+ giorni/)?.[0]}, registrazioni di oggi nell'archivio: ${registrazioniPrima}; ` +
    `dopo: «${dopoSpunta.match(/Oggi: [^.]*\./)?.[0]}», ${dopoSpunta.match(/serie di \d+ giorni/)?.[0]}, registrazioni: ${registrazioniDopo.length}; ` +
    `scheda: ${schedaAb.match(/Serie attuale\s*\d+ giorni/)?.[0].replace(/\s+/g, ' ')}, ${schedaAb.match(/Totale volte\s*\d+/)?.[0].replace(/\s+/g, ' ')}; tolta la spunta, le registrazioni di oggi tornano ${dopoTolta} (nessuno zero scritto); su iPhone non esce dallo schermo: ${!tel13Sborda}`);

  // ---------- 14: finanze ----------
  // Un foglio finto viene letto dal programma e copiato nell'archivio dell'utente di prova.
  const cartellaFogli = join(RISULTATI, 'fogli');
  mkdirSync(cartellaFogli, { recursive: true });
  const radiceAlfred = join(RISULTATI, '..', '..');
  const leggi = () => execFileSync('python3', [join(radiceAlfred, 'finanze', 'leggi_fogli.py'), '--cartella', cartellaFogli,
    '--esito', join(cartellaFogli, 'esito.json'), '--invia', '--utente-prova'], { encoding: 'utf8' });
  execFileSync('python3', [join(radiceAlfred, 'prove', 'foglio_finto.py'), cartellaFogli, '2026']);
  leggi();
  await db('fin_obiettivi', 'POST', { nome: 'Entrate Alfa (prova)', tipo: 'entrate_mensili', importo: 1500, gestioni: ['Alfa (prova)'], entro: '2027-12-31' });
  const vai = async (p, percorso) => { await p.goto(p.url().replace(/#.*/, '') + percorso); await p.reload({ waitUntil: 'networkidle0' }); await pausa(p, 300); };
  await vai(pagina, '#/finanze');
  const panoramica = (await testo(pagina, 'main')).replace(/\s+/g, ' ');
  await foto(pagina, '14-finanze-panoramica');
  const aggiungi = async (percorso, pulsante, campi) => {
    await vai(pagina, percorso);
    await clicca(pagina, 'button', pulsante);
    await pagina.waitForSelector('dialog[open] form');
    for (const [nome, valore] of Object.entries(campi)) await pagina.type(`dialog[open] input[name=${nome}]`, valore);
    await clicca(pagina, 'button', 'Aggiungi', 'dialog[open]');
    await pagina.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 }); await pausa(pagina, 300);
    return (await testo(pagina, 'main')).replace(/\s+/g, ' ');
  };
  const paginaDebiti = await aggiungi('#/finanze/debiti', '+ Debito', { nome: 'Finanziamento finto (prova)', rata: '210,10' });
  await foto(pagina, '14-finanze-debiti');
  const paginaRicorrenti = await aggiungi('#/finanze/ricorrenti', '+ Ricorrente', { nome: 'Telefono finto (prova)', importo: '9,90' });
  const paginaConti = await aggiungi('#/finanze/conti', '+ Conto', { nome: 'Conto finto (prova)' });
  const debitoArchivio = (await db('fin_debiti?select=residuo,rata,tasso'))[0];
  const contoArchivio = (await db('fin_conti?select=saldo'))[0];
  await vai(pagina, '#/finanze/percorso');
  await pagina.select('.tappa select', 'fatta'); await pausa(pagina, 400);
  const paginaPercorso = (await testo(pagina, 'main')).replace(/\s+/g, ' ');
  await foto(pagina, '14-finanze-percorso');
  const tappeArchivio = (await db('fin_impostazioni?select=tappe'))[0]?.tappe;
  leggi(); // seconda lettura degli stessi fogli: non deve creare doppioni
  const righeDopo = (await db('fin_movimenti?select=id')).length;
  const lettureDopo = (await db('fin_letture?select=righe,avvisi&order=letto_il.desc'));
  await vai(pagina, '#/finanze');
  const panoramicaDopo = (await testo(pagina, 'main')).replace(/\s+/g, ' ');
  const tel14 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/finanze' });
  await pausa(tel14.pagina, 300);
  const sborda14 = [await tel14.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)];
  await foto(tel14.pagina, '14-finanze-iphone');
  await tel14.pagina.goto(tel14.pagina.url().replace(/#.*/, '#/finanze/percorso')); await pausa(tel14.pagina, 300);
  sborda14.push(await tel14.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1));
  await tel14.contesto.close();
  const cerca = (t, re) => t.match(re)?.[0] ?? 'NON TROVATO';
  esito('14', 'Finanze: fogli letti senza doppioni, effettivo distinto dal previsto, dati mancanti lasciati vuoti, conti, ricorrenti, debiti, percorso',
    /Entrate effettive 1\.350,75 €/.test(panoramica) && /Uscite effettive 40,00 €/.test(panoramica) && /entrate 500,00 €, uscite 15,00 €/.test(panoramica)
      && /Febbraio 450,45 € 0,00 € 450,45 € \+50%/.test(panoramica) && /Previsti con data passata \(2\)/.test(panoramica)
      && /ultimi 3 mesi conclusi: 450,25 € \(30%\)/.test(panoramica) && /4 avvisi/.test(panoramica) && /Aprile nessuna riga/.test(panoramica)
      && /residuo non indicato/.test(paginaDebiti) && /Residuo totale non indicato/.test(paginaDebiti) && /Rate al mese 210,10 €/.test(paginaDebiti)
      && debitoArchivio.residuo === null && debitoArchivio.tasso === null && Number(debitoArchivio.rata) === 210.1
      && /Uscite ricorrenti: 9,90 € al mese/.test(paginaRicorrenti) && /saldo non indicato/.test(paginaConti) && contoArchivio.saldo === null
      && /1 su 6 fatte/.test(paginaPercorso) && tappeArchivio?.controllo === 'fatta'
      && righeDopo === 7 && lettureDopo.length === 2 && /Totale 220,00 €/.test(panoramicaDopo) && /Entrate effettive 1\.350,75 €/.test(panoramicaDopo)
      && !sborda14.some(Boolean),
    `panoramica: «${cerca(panoramica, /Entrate effettive [\d.,]+ €/)}», «${cerca(panoramica, /Uscite effettive [\d.,]+ €/)}», previsto a parte «${cerca(panoramica, /entrate [\d.,]+ €, uscite [\d.,]+ €/)}», «${cerca(panoramica, /Febbraio [^A-Z]*%/)}», «${cerca(panoramica, /Previsti con data passata \(\d+\)/)}», obiettivo «${cerca(panoramica, /ultimi 3 mesi conclusi: [\d.,]+ € \(\d+%\)/)}», ${cerca(panoramica, /\d+ avvisi/)}, «${cerca(panoramica, /Aprile nessuna riga/)}»; ` +
    `debito creato con la sola rata: pagina «${cerca(paginaDebiti, /Residuo totale [^R]*/).trim()}», archivio residuo=${debitoArchivio.residuo} tasso=${debitoArchivio.tasso} rata=${debitoArchivio.rata}; ricorrenti «${cerca(paginaRicorrenti, /Uscite ricorrenti: [\d.,]+ € al mese/)}»; conto «saldo non indicato»: ${/saldo non indicato/.test(paginaConti)}, archivio saldo=${contoArchivio.saldo}; ` +
    `percorso «${cerca(paginaPercorso, /\d su 6 fatte/)}», archivio tappe=${JSON.stringify(tappeArchivio)}; dopo la seconda lettura: ${righeDopo} movimenti (attesi 7), ${lettureDopo.length} letture, impegni fissi «${cerca(panoramicaDopo, /Totale [\d.,]+ €/)}»; su iPhone esce dallo schermo: ${sborda14.some(Boolean)}`);

  // ---------- 15: calendario completo con una funzione «calendario» finta (nessun contatto con Google) ----------
  {
    const oggi = giornoRoma(new Date());
    const alle = (ore) => istanteDi(oggi, ore).toISOString();
    await archivioDiServizio('sincronizzazione', 'POST', { proprietario: sessione.user.id, calendario_id: 'finto', calendario_nome: 'Alfred prova', ultimo_riuscito: new Date().toISOString() });
    const att = (await db('attivita?titolo=like.Scrivere*&select=id'))[0];
    await db('blocchi', 'POST', { attivita_id: att.id, inizio: alle('22:00'), fine: alle('22:45'), stato: 'in_calendario', google_evento_id: 'finto15' });
    const ageplus = (await db('progetti?nome=eq.Age%2B&select=id,colore_google'))[0];
    const calendari = [
      { cal: 'c0', nome: 'Personale (prova)', colore: '#9fc6e7', principale: true, non_letto: false },
      { cal: 'c1', nome: 'Lavoro (prova)', colore: '#f691b2', principale: false, non_letto: false },
    ];
    const eventiFinti = [
      { id: '0-a', cal: 'c0', titolo: 'Riunione (prova)', luogo: 'Perugia', link: 'https://calendar.google.com/', colore: null, inizio: alle('10:00'), fine: alle('11:00'), giornata: false },
      { id: '1-b', cal: 'c1', titolo: 'Chiamata sovrapposta (prova)', luogo: null, link: null, colore: 11, inizio: alle('10:30'), fine: alle('11:30'), giornata: false },
      { id: '0-c', cal: 'c0', titolo: 'Compleanno (prova)', luogo: null, link: null, colore: null, inizio: oggi, fine: aggiungiGiorni(oggi, 1), giornata: true },
    ];
    let permesso = true;
    const risposte = {
      eventi: () => (permesso ? { calendari, eventi: eventiFinti } : { errore: 'permesso nuovo richiesto', codice: 'google_permesso_eventi', _stato: 409 }),
      occupato: { occupati: [{ inizio: alle('10:00'), fine: alle('11:30') }], calendari_letti: 2, calendari_non_letti: 0 },
      sincronizza: { modifiche: [], eventi_letti: 0, eventi_non_di_alfred: 0 },
      segnale: { attivo: false },
      ricolora_progetto: { ricolorati: 0 },
    };
    const c15 = await apriPagina(browser, { sessione, percorso: '#/calendario', prima: (p) => funzioneFinta(p, risposte) });
    const p15 = c15.pagina;
    await p15.evaluate(() => localStorage.removeItem('alfred-vista-calendario'));
    await p15.waitForFunction(() => document.body.innerText.includes('Riunione (prova)'), { timeout: 20000 });
    await pausa(p15, 300);
    await foto(p15, '15-calendario-settimana-mac');
    const settimana = await p15.evaluate(() => {
      const ev = (t) => [...document.querySelectorAll('.evento')].find((e) => e.textContent.includes(t));
      const r = (t) => ev(t)?.getBoundingClientRect();
      return {
        riunione: !!ev('Riunione (prova)'), sovrapposta: !!ev('Chiamata sovrapposta'),
        affiancate: r('Riunione (prova)') && r('Chiamata sovrapposta') && Math.abs(r('Riunione (prova)').left - r('Chiamata sovrapposta').left) > 10,
        coloreSovrapposta: getComputedStyle(ev('Chiamata sovrapposta')).getPropertyValue('--colore').trim(),
        giornata: !!document.querySelector('.fascia-giornata')?.innerText.includes('Compleanno (prova)'),
        bloccoAlfred: ev('Scrivere la scaletta')?.classList.contains('alfred'),
        coloreBlocco: getComputedStyle(ev('Scrivere la scaletta')).getPropertyValue('--colore').trim(),
        legenda: document.querySelector('.legenda-calendari')?.innerText.replace(/\s+/g, ' '),
      };
    });
    // Dettaglio di un evento di Google
    await clicca(p15, '.evento.google', 'Riunione (prova)');
    const dettaglio = await testo(p15, 'dialog[open]');
    const link = await p15.$eval('dialog[open] a', (a) => a.href).catch(() => null);
    await p15.keyboard.press('Escape'); await pausa(p15, 200);
    // Calendario nascosto dalla legenda
    await clicca(p15, '.voce-legenda', 'Lavoro (prova)'); await pausa(p15, 200);
    const nascosta = await p15.evaluate(() => ![...document.querySelectorAll('.evento')].some((e) => e.textContent.includes('Chiamata sovrapposta')));
    await clicca(p15, '.voce-legenda', 'Lavoro (prova)'); await pausa(p15, 200);
    // Mese e giorno
    await clicca(p15, '.scelta-vista button', 'Mese');
    await p15.waitForSelector('.mese'); await pausa(p15, 300);
    await foto(p15, '15-calendario-mese-mac');
    const mese = await testo(p15, '.mese');
    await clicca(p15, '.scelta-vista button', 'Giorno');
    await p15.waitForSelector('.settimana.un-giorno'); await pausa(p15, 300);
    await foto(p15, '15-calendario-giorno-mac');
    const giorno = await testo(p15, '.settimana');
    // Permesso non ancora concesso: si torna agli orari occupati e si spiega come ricollegare
    permesso = false;
    await p15.evaluate(() => localStorage.setItem('alfred-vista-calendario', 'settimana'));
    await p15.reload({ waitUntil: 'networkidle0' });
    await p15.waitForFunction(() => document.body.innerText.includes('permesso nuovo'), { timeout: 20000 }); await pausa(p15, 300);
    await foto(p15, '15-calendario-senza-permesso');
    const senzaPermesso = await p15.evaluate(() => ({
      ricollega: [...document.querySelectorAll('main button')].some((b) => b.textContent.includes('Ricollega Google')),
      occupati: document.querySelectorAll('.evento.occupato').length,
      titoli: document.body.innerText.includes('Riunione (prova)'),
      fasciaRossa: !!document.querySelector('.fascia.errore'),
    }));
    permesso = true;
    // Colore del progetto: un clic sul pallino apre la tavolozza, un clic su un colore lo cambia
    await p15.goto(p15.url().replace(/#.*/, `#/progetto/${ageplus.id}`)); await p15.waitForSelector('.bacheca');
    const tendina = await p15.evaluate(() => !!document.querySelector('.testata select'));
    await p15.click('h1 .pallino-scelta'); await pausa(p15, 150);
    const tavolozzaAperta = await p15.evaluate(() => getComputedStyle(document.querySelector('h1 .tavolozza')).display !== 'none' && document.querySelectorAll('h1 .campione').length);
    await foto(p15, '15-tavolozza-colori');
    await p15.click('h1 .campione[title="Pomodoro"]'); await pausa(p15, 500);
    const coloreDopo = (await db(`progetti?id=eq.${ageplus.id}&select=colore_google`))[0].colore_google;
    const tavolozzaChiusa = await p15.evaluate(() => getComputedStyle(document.querySelector('h1 .tavolozza')).display === 'none');
    await c15.contesto.close();
    // iPhone: giorno e mese non escono dallo schermo
    const t15 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/calendario', prima: (p) => funzioneFinta(p, risposte) });
    await t15.pagina.evaluate(() => localStorage.removeItem('alfred-vista-calendario'));
    await t15.pagina.waitForFunction(() => document.body.innerText.includes('Riunione (prova)'), { timeout: 20000 }); await pausa(t15.pagina, 300);
    await foto(t15.pagina, '15-calendario-giorno-iphone');
    const sbordaT = [await t15.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)];
    await clicca(t15.pagina, '.scelta-vista button', 'Mese'); await pausa(t15.pagina, 300);
    await foto(t15.pagina, '15-calendario-mese-iphone');
    sbordaT.push(await t15.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1));
    await clicca(t15.pagina, '.scelta-vista button', 'Settimana'); await pausa(t15.pagina, 300);
    sbordaT.push(await t15.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1));
    const errori15 = [...c15.errori, ...t15.errori];
    await t15.contesto.close();
    errori.push(...errori15);
    esito('15', 'Calendario completo: eventi di tutti i calendari con titoli, blocchi nel colore del progetto, viste giorno/settimana/mese, colore dal pallino',
      settimana.riunione && settimana.sovrapposta && settimana.affiancate && settimana.coloreSovrapposta === COLORI[11][1] && settimana.giornata
        && settimana.bloccoAlfred && settimana.coloreBlocco === COLORI[ageplus.colore_google][1]
        && /Perugia/.test(dettaglio) && /Personale \(prova\)/.test(dettaglio) && link === 'https://calendar.google.com/' && nascosta
        && /Riunione \(prova\)/.test(mese) && /Compleanno \(prova\)/.test(mese) && /Riunione \(prova\)/.test(giorno) && /Scrivere la scaletta/.test(giorno)
        && senzaPermesso.ricollega && senzaPermesso.occupati > 0 && !senzaPermesso.titoli && !senzaPermesso.fasciaRossa
        && !tendina && tavolozzaAperta === 11 && coloreDopo === 11 && tavolozzaChiusa && !sbordaT.some(Boolean),
      `settimana: eventi con titolo ${settimana.riunione && settimana.sovrapposta}, sovrapposti affiancati ${settimana.affiancate}, colore dell'evento ${settimana.coloreSovrapposta} (atteso ${COLORI[11][1]}), giornata intera in alto ${settimana.giornata}, blocco di Alfred nel colore del progetto ${settimana.coloreBlocco} (atteso ${COLORI[ageplus.colore_google][1]}); legenda «${settimana.legenda}»; ` +
      `dettaglio con luogo, calendario e collegamento: ${/Perugia/.test(dettaglio) && !!link}; calendario nascosto dalla legenda: ${nascosta}; mese e giorno mostrano gli impegni: ${/Riunione/.test(mese) && /Riunione/.test(giorno)}; ` +
      `senza il permesso nuovo: pulsante «Ricollega Google» ${senzaPermesso.ricollega}, ${senzaPermesso.occupati} riquadri occupati, titoli nascosti ${!senzaPermesso.titoli}, nessuna fascia rossa ${!senzaPermesso.fasciaRossa}; ` +
      `tendina dei colori assente ${!tendina}, tavolozza con ${tavolozzaAperta} colori, colore salvato ${coloreDopo} (Pomodoro = 11), tavolozza richiusa ${tavolozzaChiusa}; iPhone giorno/mese/settimana dentro lo schermo: ${!sbordaT.some(Boolean)}`);
  }

  // ---------- 16: schermata principale e widget (dati fittizi, funzione «calendario» finta) ----------
  {
    const oggi = giornoRoma(new Date());
    const alle = (ore) => istanteDi(oggi, ore).toISOString();
    const risposte = {
      eventi: { calendari: [{ cal: 'c0', nome: 'Personale (prova)', colore: '#9fc6e7', principale: true, non_letto: false }],
        eventi: [{ id: '0-a', cal: 'c0', titolo: 'Riunione (prova)', luogo: null, link: null, colore: null, inizio: alle('10:00'), fine: alle('11:00'), giornata: false }] },
      sincronizza: { modifiche: [], eventi_letti: 0, eventi_non_di_alfred: 0 }, segnale: { attivo: false },
      occupato: { occupati: [], calendari_letti: 1, calendari_non_letti: 0 },
    };
    const f = fasciaAccoglienza(partiRoma(new Date()).ora);
    // Il cervello è disegnato davvero: punti accesi sulla tela attorno al centro del pulsante.
    const pixelAccesi = (p) => p.evaluate(() => {
      const tela = document.querySelector('.pr-tela'), n = document.querySelector('.pr-nucleo').getBoundingClientRect();
      const k = tela.width / tela.getBoundingClientRect().width, lato = Math.round(n.width * 0.6 * k);
      const x = Math.round((n.left + n.width * 0.2) * k), y = Math.round((n.top + n.height * 0.2) * k);
      const d = tela.getContext('2d').getImageData(x, y, lato, lato).data;
      let accesi = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 60) accesi++;
      return accesi;
    });
    // Apertura senza una pagina nell'indirizzo (come dall'icona o da Alfred.app)
    const a16 = await apriPagina(browser, { sessione, conPrincipale: true, prima: (p) => funzioneFinta(p, risposte) });
    const p16 = a16.pagina;
    await p16.waitForFunction(() => document.querySelector('.principale .pr-cartella') && document.querySelector('.principale').innerText.includes('Riunione (prova)'), { timeout: 20000 });
    await pausa(p16, 400); await new Promise((r) => setTimeout(r, 2200));
    await foto(p16, '16-principale-mac');
    const sch = await p16.evaluate(() => ({
      saluto: document.querySelector('.pr-testa h1').innerText,
      sinistra: document.querySelector('.pr-sinistra').innerText,
      anelli: document.querySelectorAll('.pr-anelli .anello').length,
      ascolta: !!document.querySelector('.pr-ascolta'),
      cartelle: [...document.querySelectorAll('.pr-cartella')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
      progetti: [...document.querySelectorAll('.laterale-barra .gruppo a[href^="#/progetto/"]')].map((a) => a.innerText.trim()),
      inclinata: getComputedStyle(document.querySelector('.pr-cartella')).transform !== 'none',
    }));
    const accesi = await pixelAccesi(p16);
    // Puntatore sopra il cervello: si accende (eccitazione verso 1), poi torna calmo quando il puntatore esce.
    const centro = await p16.evaluate(() => { const r = document.querySelector('.pr-nucleo').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p16.mouse.move(centro[0], centro[1]); await new Promise((r) => setTimeout(r, 1200));
    const eccitaSopra = await p16.evaluate(() => Number(document.querySelector('.pr-tela').dataset.eccita || 0));
    await foto(p16, '16-principale-cervello-acceso');
    await p16.mouse.move(5, 5); await new Promise((r) => setTimeout(r, 1500));
    const eccitaFuori = await p16.evaluate(() => Number(document.querySelector('.pr-tela').dataset.eccita || 0));
    // Clic su una cartella → quel progetto
    const nomeCartella = await p16.evaluate(() => document.querySelector('.pr-cartella .pr-cartella-nome').innerText.trim());
    await p16.evaluate(() => document.querySelector('.pr-cartella').click());
    await p16.waitForFunction(() => !document.querySelector('.principale'), { timeout: 5000 });
    await pausa(p16, 300);
    const dopoCartella = await p16.evaluate(() => ({ hash: location.hash, attivo: document.querySelector('.laterale-barra a.attiva')?.innerText.trim(), bacheca: !!document.querySelector('.bacheca') }));
    // Riaperta dal marchio «Alfred», poi clic sul cervello → la gestione, sulla stessa pagina
    await clicca(p16, 'button.marchio', 'Alfred');
    await p16.waitForSelector('.principale .pr-cartella', { timeout: 5000 });
    const riaperta = true;
    await p16.evaluate(() => document.querySelector('.pr-nucleo').click());
    await p16.waitForFunction(() => !document.querySelector('.principale'), { timeout: 5000 });
    const dopoCervello = await p16.evaluate(() => ({ hash: location.hash, bacheca: !!document.querySelector('.bacheca') }));
    // Esc chiude; un'attività della giornata apre la sua finestra
    await clicca(p16, 'button.marchio', 'Alfred'); await p16.waitForSelector('.principale');
    await p16.keyboard.press('Escape');
    await p16.waitForFunction(() => !document.querySelector('.principale'), { timeout: 5000 });
    await clicca(p16, 'button.marchio', 'Alfred'); await p16.waitForSelector('.principale .voce-oggi');
    await clicca(p16, '.principale .voce-oggi', 'Scrivere la scaletta'); await pausa(p16, 500);
    const finestraAttivita = await p16.evaluate(() => !document.querySelector('.principale') && [...(document.querySelector('dialog[open]')?.querySelectorAll('input') || [])].some((i) => i.value.includes('Scrivere la scaletta')));
    await p16.keyboard.press('Escape'); await pausa(p16, 300);
    // «Configura Alfred» in basso a sinistra: apre la finestra; Esc chiude la finestra ma non la schermata;
    // «Apri Dati e collegamenti» porta alla pagina e chiude la schermata.
    await clicca(p16, 'button.marchio', 'Alfred'); await p16.waitForSelector('.principale .pr-configura');
    const posConfigura = await p16.evaluate(() => { const r = document.querySelector('.pr-configura').getBoundingClientRect(); return { sinistra: r.left < innerWidth * 0.3, basso: r.bottom > innerHeight * 0.8 }; });
    await clicca(p16, '.pr-configura', 'Configura Alfred'); await pausa(p16, 400);
    const finestraConf = await p16.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.innerText : ''; });
    await foto(p16, '16-configura');
    await p16.keyboard.press('Escape'); await pausa(p16, 400);
    const restaSchermata = await p16.evaluate(() => !document.querySelector('dialog[open]') && !!document.querySelector('.principale'));
    await clicca(p16, '.pr-configura', 'Configura Alfred'); await pausa(p16, 300);
    await clicca(p16, 'dialog[open] button.primario', 'Dati e collegamenti');
    await p16.waitForFunction(() => !document.querySelector('.principale'), { timeout: 5000 });
    const versoDati = await p16.evaluate(() => location.hash === '#/dati' && document.body.innerText.includes('Voce di Alfred'));
    await foto(p16, '16-dati-nuovo-aspetto');
    const okConfigura = posConfigura.sinistra && posConfigura.basso && /Configura Alfred/.test(finestraConf) && /Voce e tono/i.test(finestraConf)
      && /Ben trovato Signore/.test(finestraConf) && restaSchermata && versoDati;
    await p16.evaluate((h) => { location.hash = h; }, dopoCartella.hash); await p16.waitForSelector('.bacheca'); await pausa(p16, 300);
    await foto(p16, '16-progetto-nuovo-aspetto');
    // Ricaricata con una pagina nell'indirizzo: niente schermata principale
    await p16.reload({ waitUntil: 'networkidle0' }); await p16.waitForSelector('.bacheca'); await pausa(p16, 400);
    const conPagina = await p16.evaluate(() => !document.querySelector('.principale'));
    // Aperta da Alfred.app: schermata principale, nessuna voce dalla pagina (la fa il Mac)
    await p16.goto(p16.url().replace(/[?#].*/, '') + '?app=mac', { waitUntil: 'networkidle0' });
    await p16.waitForSelector('.principale .pr-cartella', { timeout: 20000 }); await pausa(p16, 300);
    const daApp = await p16.evaluate(() => ({ ascolta: !!document.querySelector('.pr-ascolta'), pulito: !location.search }));
    await a16.contesto.close();
    // iPhone
    const t16 = await apriPagina(browser, { sessione, schermo: IPHONE, conPrincipale: true, prima: (p) => funzioneFinta(p, risposte) });
    await t16.pagina.waitForSelector('.principale .pr-cartella', { timeout: 20000 });
    await pausa(t16.pagina, 400); await new Promise((r) => setTimeout(r, 2200));
    await foto(t16.pagina, '16-principale-iphone');
    const tel = await t16.pagina.evaluate(() => {
      const g = document.querySelector('.pr-griglia'), larga = window.innerWidth;
      return { sborda: g.scrollWidth > g.clientWidth + 1 || [...document.querySelectorAll('.pr-pannello, .pr-cartella')].some((e) => e.getBoundingClientRect().right > larga + 1),
        nucleo: Math.round(document.querySelector('.pr-nucleo').getBoundingClientRect().width) };
    });
    const accesiTel = await pixelAccesi(t16.pagina);
    await t16.pagina.evaluate(() => { const s = document.querySelector('.principale'); s.scrollTop = s.scrollHeight; });
    await pausa(t16.pagina, 300); await foto(t16.pagina, '16-principale-iphone-sotto');
    await t16.contesto.close();
    // Widget nelle tre misure
    const misure = {};
    for (const [nome, l, a] of [['media', 420, 720], ['grande', 900, 800], ['piccola', 340, 470]]) {
      const w = await apriPagina(browser, { sessione, schermo: { width: l, height: a, deviceScaleFactor: 1 }, percorso: 'widget.html', prima: (p) => funzioneFinta(p, risposte) });
      await w.pagina.waitForFunction(() => document.body.innerText.includes('Riunione (prova)') || document.querySelector('.w-griglia:not(.grande) .w-sezione'), { timeout: 20000 });
      await pausa(w.pagina, 500);
      await foto(w.pagina, `16-widget-${nome}`);
      misure[nome] = await w.pagina.evaluate(() => {
        const vis = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none'; };
        return { grande: !!document.querySelector('.w-griglia.grande'), dafare: vis('.w-dafare'), abitudini: vis('.w-abitudini'), giornata: vis('.w-giornata'), ore: vis('.w-ore'),
          scaletta: document.body.innerText.includes('Scrivere la scaletta'), sborda: document.documentElement.scrollWidth > window.innerWidth + 1 };
      });
      errori.push(...w.errori);
      await w.contesto.close();
    }
    errori.push(...a16.errori, ...t16.errori);
    const okSchermata = sch.saluto === f.saluto && /Da fare oggi/i.test(sch.sinistra) && /Scrivere la scaletta/.test(sch.sinistra) && /Rimaste indietro/i.test(sch.sinistra)
      && /Riunione \(prova\)/.test(sch.sinistra) && /Abitudini di oggi/i.test(sch.sinistra) && sch.anelli === 3 && sch.ascolta === !!f.frase
      && sch.cartelle.length === sch.progetti.length && sch.progetti.length > 0 && sch.cartelle.every((c, i) => c.startsWith(sch.progetti[i]) && /attività apert/.test(c) && /Prossima:/.test(c))
      && sch.inclinata && accesi > 200 && eccitaSopra > 0.8 && eccitaFuori < 0.3;
    const okClic = dopoCartella.hash.startsWith('#/progetto/') && dopoCartella.attivo === nomeCartella && dopoCartella.bacheca
      && riaperta && dopoCervello.hash === dopoCartella.hash && dopoCervello.bacheca && finestraAttivita && conPagina && !daApp.ascolta && daApp.pulito;
    esito('16', 'Schermata principale (cervello, giornata a sinistra, cartelle dei progetti a destra) e widget nelle tre misure',
      okSchermata && okClic && okConfigura && !tel.sborda && accesiTel > 200
        && misure.media.dafare && misure.media.abitudini && misure.media.giornata && misure.media.scaletta && !misure.media.grande
        && misure.grande.grande && misure.grande.ore && misure.grande.giornata
        && misure.piccola.dafare && !misure.piccola.giornata && !misure.piccola.ore
        && !Object.values(misure).some((m) => m.sborda),
      `schermata: saluto «${sch.saluto}» (atteso «${f.saluto}»), giornata con attività, impegni di Google, rimaste indietro e abitudini ${/Scrivere la scaletta/.test(sch.sinistra) && /Riunione/.test(sch.sinistra)}, ${sch.anelli} indicatori, pulsante della voce ${sch.ascolta} (atteso ${!!f.frase} a quest'ora); ` +
      `cervello disegnato: ${accesi} punti accesi (Mac), ${accesiTel} (iPhone), acceso col puntatore sopra ${eccitaSopra} e calmo fuori ${eccitaFuori}; ` +
      `Configura Alfred in basso a sinistra ${JSON.stringify(posConfigura)}, finestra con voce, tono e saluto ${/Voce e tono/i.test(finestraConf) && /Ben trovato/.test(finestraConf)}, Esc lascia la schermata ${restaSchermata}, porta a Dati e collegamenti ${versoDati}; ` +
      `cartelle ${JSON.stringify(sch.cartelle)} per i progetti ${JSON.stringify(sch.progetti)}, girate in 3D ${sch.inclinata}; ` +
      `cartella «${nomeCartella}» → ${dopoCartella.hash} con «${dopoCartella.attivo}» attivo; cervello → gestione sulla stessa pagina ${dopoCervello.hash === dopoCartella.hash && dopoCervello.bacheca}; Esc chiude; attività cliccata → sua finestra ${finestraAttivita}; ` +
      `con una pagina nell'indirizzo non compare ${conPagina}; da Alfred.app senza voce della pagina ${!daApp.ascolta}; iPhone dentro lo schermo ${!tel.sborda} (cervello largo ${tel.nucleo}); ` +
      `widget: media ${JSON.stringify(misure.media)}, grande ${JSON.stringify(misure.grande)}, piccola ${JSON.stringify(misure.piccola)}`);
  }

  // ---------- 17: scelta della voce (voci finte: nessun suono, nessuna app aperta davvero) ----------
  {
    const vociFinte = (p) => p.evaluateOnNewDocument(() => {
      const voci = [
        { name: 'Alice', lang: 'it-IT', localService: true, voiceURI: 'Alice', default: false },
        { name: 'Reed (italiano (Italia))', lang: 'it-IT', localService: true, voiceURI: 'Reed (italiano (Italia))', default: false },
        { name: 'Samantha', lang: 'en-US', localService: true, voiceURI: 'Samantha', default: true },
      ];
      window.__detti = []; window.__aperti = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true,
        value: { getVoices: () => voci, speak: (u) => window.__detti.push({ testo: u.text, voce: u.voice?.name, velocita: u.rate, altezza: u.pitch }), cancel() {}, onvoiceschanged: null } });
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      // Gli indirizzi alfred-mac:// si registrano invece di aprire Alfred.app.
      const clic = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.href.startsWith('alfred-mac:')) { window.__aperti.push(this.href); return undefined; } return clic.call(this); };
    });
    const f17 = fasciaAccoglienza(partiRoma(new Date()).ora);
    const v17 = await apriPagina(browser, { sessione, percorso: '#/dati', prima: vociFinte });
    const p17 = v17.pagina;
    await p17.waitForFunction(() => document.querySelectorAll('.lista-voci li').length, { timeout: 20000 });
    const righe = () => p17.evaluate(() => [...document.querySelectorAll('.lista-voci li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()));
    // Sul dispositivo: solo voci italiane, prova d'ascolto, scelta ricordata
    const prima17 = await righe();
    await clicca(p17, 'button[aria-label="Ascolta la voce Reed"]', 'Ascolta');
    await clicca(p17, 'button[aria-label="Scegli la voce Reed"]', 'Scegli');
    const dopo17 = await righe();
    const detti17 = await p17.evaluate(() => window.__detti);
    const salvata = await p17.evaluate(() => localStorage.getItem('alfred-voce'));
    // Tono: Maggiordomo in uso all'inizio; si ascolta e si sceglie «Solenne»; poi un tono su misura
    const righeToni = () => p17.evaluate(() => [...document.querySelectorAll('.lista-toni li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()));
    const toni1 = await righeToni();
    await clicca(p17, 'button[aria-label="Ascolta il tono Solenne"]', 'Ascolta');
    await clicca(p17, 'button[aria-label="Scegli il tono Solenne"]', 'Scegli');
    const toni2 = await righeToni();
    const tonoSalvato = await p17.evaluate(() => localStorage.getItem('alfred-tono'));
    const dettiTono = await p17.evaluate(() => window.__detti.slice(-2));
    await p17.evaluate(() => { const c = document.querySelector('.su-misura input[aria-label="Velocità"]'); c.value = '1.3'; c.dispatchEvent(new Event('input', { bubbles: true })); });
    await clicca(p17, 'button[aria-label="Scegli il tono su misura"]', 'Scegli');
    const suMisura = await p17.evaluate(() => ({ salvato: localStorage.getItem('alfred-tono'), inUso: document.querySelector('.su-misura')?.classList.contains('in-uso'), detto: window.__detti.at(-1) }));
    await p17.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Scegli il tono Solenne')?.click());
    await pausa(p17, 200);
    await foto(p17, '17-voce-dispositivo');
    // Il saluto della schermata principale usa la voce scelta
    await clicca(p17, 'button.marchio', 'Alfred'); await pausa(p17, 400);
    let saluto17 = null;
    if (f17.frase) {
      await p17.evaluate(() => document.querySelector('.pr-ascolta').click());
      saluto17 = await p17.evaluate(() => window.__detti.at(-1));
    }
    await p17.keyboard.press('Escape'); await pausa(p17, 400);
    // Aperta da Alfred.app: le voci sono quelle dell'app e la scelta va all'app
    const vociApp = JSON.stringify([['com.apple.eloquence.it-IT.Reed', 'Reed'], ['com.apple.voice.compact.it-IT.Alice', 'Alice']]);
    await p17.goto(p17.url().replace(/[?#].*/, '') + `?app=mac&voci=${encodeURIComponent(vociApp)}&voce=com.apple.eloquence.it-IT.Reed&tono=1,1#/dati`, { waitUntil: 'networkidle0' });
    await p17.waitForFunction(() => document.querySelectorAll('.lista-voci li').length === 2 && document.body.innerText.includes('Alfred.app ti saluta'), { timeout: 20000 });
    const app1 = await righe();
    await clicca(p17, 'button[aria-label="Ascolta la voce Alice"]', 'Ascolta');
    await clicca(p17, 'button[aria-label="Scegli la voce Alice"]', 'Scegli');
    const app2 = await righe();
    const toniApp = await righeToni();
    await clicca(p17, 'button[aria-label="Scegli il tono Energico"]', 'Scegli');
    const app17 = await p17.evaluate(() => ({ aperti: window.__aperti, detti: window.__detti.length, pulito: !location.search }));
    await foto(p17, '17-voce-app');
    // Alfred.app con la voce registrata (ElevenLabs): niente scelta di voci e toni del Mac
    await p17.goto(p17.url().replace(/[?#].*/, '') + `?app=mac&voci=${encodeURIComponent(vociApp)}&registrata=1#/dati`, { waitUntil: 'networkidle0' });
    await p17.waitForFunction(() => document.body.innerText.includes('voce registrata'), { timeout: 20000 }).catch(() => {});
    const registrata17 = await p17.evaluate(() => ({ voci: document.querySelectorAll('.lista-voci li').length, toni: document.querySelectorAll('.lista-toni li').length,
      testo: /buongiorno dalle 6 alle 14, buon pomeriggio dalle 14 alle 19/.test(document.querySelector('.pannello-voce')?.innerText || '') }));
    await foto(p17, '17-voce-registrata');
    errori.push(...v17.errori);
    await v17.contesto.close();
    const reed = 'Reed (italiano (Italia))';
    const okDispositivo = prima17.length === 2 && /^Alice in uso/.test(prima17[0]) && /^Reed .*Scegli/.test(prima17[1])
      && detti17.length === 2 && detti17.every((d) => d.voce === reed) && salvata === reed && /^Reed in uso/.test(dopo17[1]);
    const okSaluto = f17.frase ? saluto17?.voce === reed && saluto17?.testo === f17.frase && saluto17?.velocita === 0.82 && saluto17?.altezza === 0.78 : true;
    const okTono = toni1.length === 7 && /^Maggiordomo .*in uso/.test(toni1[0]) && /^Solenne .*in uso/.test(toni2[1]) && tonoSalvato === '0.82,0.78'
      && dettiTono.every((d) => d.velocita === 0.82 && d.altezza === 0.78 && d.voce === reed)
      && suMisura.salvato === '1.3,0.78' && suMisura.inUso && suMisura.detto?.velocita === 1.3
      && /^Naturale .*in uso/.test(toniApp[4]);
    const okApp = /^Reed in uso/.test(app1[0]) && /^Alice .*Scegli/.test(app1[1]) && /^Alice in uso/.test(app2[1]) && app17.detti === 0 && app17.pulito
      && JSON.stringify(app17.aperti) === JSON.stringify(['alfred-mac://voce?id=com.apple.voice.compact.it-IT.Alice&velocita=1&altezza=1&prova=1',
        'alfred-mac://voce?id=com.apple.voice.compact.it-IT.Alice&velocita=1&altezza=1', 'alfred-mac://voce?id=com.apple.voice.compact.it-IT.Alice&velocita=1.14&altezza=1.08']);
    const okRegistrata = registrata17.voci === 0 && registrata17.toni === 0 && registrata17.testo;
    esito('17', 'Scelta della voce e del tono: sul dispositivo e, se aperta da Alfred.app, per l\'app (con la voce registrata niente scelta)',
      okDispositivo && okSaluto && okApp && okTono && okRegistrata,
      `dispositivo: righe ${JSON.stringify(prima17)} → ${JSON.stringify(dopo17)}, voce salvata «${salvata}», frasi dette ${JSON.stringify(detti17)}; ` +
      `toni ${JSON.stringify(toni1.map((t) => t.split(' ')[0]))}, scelto Solenne → salvato «${tonoSalvato}», detto con ${JSON.stringify(dettiTono.map((d) => [d.velocita, d.altezza]))}; su misura ${JSON.stringify(suMisura)}; con l'app in uso ${JSON.stringify(toniApp[4])}; ` +
      `saluto della schermata principale ${f17.frase ? JSON.stringify(saluto17) : 'non previsto a quest\'ora'}; ` +
      `da Alfred.app: righe ${JSON.stringify(app1)} → ${JSON.stringify(app2)}, indirizzi per l'app ${JSON.stringify(app17.aperti)}, frasi dette dalla pagina ${app17.detti}; con la voce registrata ${JSON.stringify(registrata17)}`);
  }

  // ---------- 18: macro obiettivi (pagina Abitudini e schermata principale) ----------
  {
    const [corsa] = await db('abitudini', 'POST', { nome: 'Corsa (prova)', inizio: g(-5) });
    await db('abitudini_registrazioni', 'POST', [-5, -4, -3, -2, -1].map((n) => ({ abitudine_id: corsa.id, giorno: g(n), valore: 1 })));
    await pagina.goto(pagina.url().replace(/#.*/, '#/abitudini')); await pagina.reload({ waitUntil: 'networkidle0' }); await pausa(pagina, 300);
    const vuoto = await testo(pagina, '.macro-riquadro');
    // Creazione dal modulo: un numero da raggiungere, con scadenza rapida a 90 giorni
    await clicca(pagina, 'button', '+ Nuovo macro obiettivo');
    await pagina.type('dialog[open] input[name=titolo]', 'Corsa 200 km (prova)');
    await pagina.type('dialog[open] textarea[name=descrizione]', 'Descrizione di prova');
    await pagina.type('dialog[open] input[name=premio]', 'Premio di prova');
    await pagina.type('dialog[open] input[name=traguardo]', '200');
    await pagina.type('dialog[open] input[name=unita]', 'km');
    await pagina.type('dialog[open] input[name=valore]', '64');
    await clicca(pagina, 'dialog[open] button', '90 giorni');
    const scadenza = await pagina.$eval('dialog[open] input[name=scadenza]', (e) => e.value);
    await clicca(pagina, 'dialog[open] button', 'Crea il macro obiettivo');
    await pagina.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 }); await pausa(pagina, 300);
    const salvato = (await db('macro_obiettivi?select=titolo,misura,traguardo,valore,unita,scadenza,premio'))[0];
    // Gli altri modi di misura, inseriti direttamente
    const nuovo = (campi) => ({ inizio: g(-5), abitudini: [corsa.id], traguardo: null, scadenza: null, ...campi });
    await db('macro_obiettivi', 'POST', [
      nuovo({ titolo: 'Serie (prova)', misura: 'serie', traguardo: 10, posizione: 1 }),
      nuovo({ titolo: 'Percentuale (prova)', misura: 'percentuale', traguardo: 80, scadenza: g(84), posizione: 2 }),
      nuovo({ titolo: 'A mano (prova)', misura: 'manuale', posizione: 3 }),
      nuovo({ titolo: 'Serie corta (prova)', misura: 'serie', traguardo: 3, posizione: 4 }),
    ]);
    await pagina.reload({ waitUntil: 'networkidle0' }); await pausa(pagina, 800);
    const carte = await pagina.$$eval('.macro-riquadro .macro-carta', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    const corta = (await db('macro_obiettivi?titolo=eq.Serie%20corta%20(prova)&select=raggiunto_il'))[0];
    const allertaCon5 = await pagina.$('.macro-riquadro .nota.allerta');
    // Avviso, non blocco: altri due attivi portano a 6
    await db('macro_obiettivi', 'POST', [nuovo({ titolo: 'Quinto (prova)', posizione: 5 }), nuovo({ titolo: 'Sesto (prova)', posizione: 6 })]);
    await pagina.reload({ waitUntil: 'networkidle0' }); await pausa(pagina, 500);
    const allerta = await pagina.$eval('.macro-riquadro .nota.allerta', (e) => e.innerText).catch(() => null);
    // Lo segno a mano
    await clicca(pagina, '.macro-riquadro .macro-carta', 'A mano (prova)');
    await clicca(pagina, 'dialog[open] button', 'Segna come raggiunto'); await pausa(pagina, 500);
    const aMano = (await db('macro_obiettivi?titolo=eq.A%20mano%20(prova)&select=raggiunto_il'))[0];
    const schedaMano = await testo(pagina, 'dialog[open]');
    await pagina.click('dialog[open] .finestra-testa button'); await pausa(pagina, 200);
    await foto(pagina, '18-macro-abitudini-mac');
    // Schermata principale: fascia in alto, al massimo 5 carte, clic = pagina Abitudini
    const risposte = {
      eventi: { calendari: [], eventi: [] }, sincronizza: { modifiche: [], eventi_letti: 0, eventi_non_di_alfred: 0 },
      segnale: { attivo: false }, occupato: { occupati: [], calendari_letti: 0, calendari_non_letti: 0 },
    };
    const a18 = await apriPagina(browser, { sessione, conPrincipale: true, prima: (p) => funzioneFinta(p, risposte) });
    await a18.pagina.waitForSelector('.principale .pr-macro .macro-carta', { timeout: 20000 }); await pausa(a18.pagina, 400);
    await new Promise((r) => setTimeout(r, 2000));
    await foto(a18.pagina, '18-macro-principale-mac');
    const fascia = await a18.pagina.evaluate(() => {
      const f = document.querySelector('.pr-macro'), t = document.querySelector('.pr-testa').getBoundingClientRect(), n = document.querySelector('.pr-nucleo').getBoundingClientRect();
      const r = f.getBoundingClientRect();
      return { carte: f.querySelectorAll('.macro-carta').length, altri: f.querySelector('.macro-altri')?.innerText || null,
        sottoSaluto: r.top >= t.bottom - 1 && r.bottom <= n.top + 1, dentro: r.bottom <= window.innerHeight };
    });
    await a18.pagina.click('.pr-macro .macro-carta'); await pausa(a18.pagina, 700);
    const dopoClic = await a18.pagina.evaluate(() => ({ hash: location.hash, aperta: !!document.querySelector('.principale') }));
    await a18.contesto.close();
    const t18 = await apriPagina(browser, { sessione, schermo: IPHONE, conPrincipale: true, prima: (p) => funzioneFinta(p, risposte) });
    await t18.pagina.waitForSelector('.principale .pr-macro .macro-carta', { timeout: 20000 }); await pausa(t18.pagina, 400);
    const sbordaPrincipale = await t18.pagina.evaluate(() => document.querySelector('.principale').scrollWidth > window.innerWidth + 1);
    await foto(t18.pagina, '18-macro-principale-iphone');
    await t18.contesto.close();
    const u18 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini' });
    await u18.pagina.waitForSelector('.macro-riquadro .macro-carta', { timeout: 20000 }); await pausa(u18.pagina, 400);
    const sbordaPagina = await u18.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(u18.pagina, '18-macro-abitudini-iphone');
    await u18.contesto.close();
    const carta = (titolo) => carte.find((c) => c.startsWith(titolo)) || '';
    esito('18', 'Macro obiettivi: creazione, quattro modi di misura, traguardi registrati, avviso oltre 5, fascia nella schermata principale',
      /Nessun macro obiettivo/.test(vuoto) && salvato?.misura === 'numero' && Number(salvato.traguardo) === 200 && Number(salvato.valore) === 64 && salvato.scadenza === g(89)
        && /32%/.test(carta('Corsa 200 km')) && /64 di 200 km/.test(carta('Corsa 200 km')) && /mancano 89 giorni/.test(carta('Corsa 200 km'))
        && /50%/.test(carta('Serie (prova)')) && /5 di 10 giorni di fila/.test(carta('Serie (prova)'))
        && /100%/.test(carta('Percentuale')) && /5 su 5/.test(carta('Percentuale')) && /Giorno 6 di 90/.test(carta('Percentuale'))
        && /—/.test(carta('A mano')) && corta?.raggiunto_il === g(0) && /Raggiunto/.test(carta('Serie corta'))
        && !allertaCon5 && /6 macro obiettivi attivi/.test(allerta || '') && aMano?.raggiunto_il === g(0) && /Riapri/.test(schedaMano)
        && fascia.carte === 5 && fascia.altri === '+2 altri' && fascia.sottoSaluto && fascia.dentro
        && dopoClic.hash === '#/abitudini' && !dopoClic.aperta && !sbordaPrincipale && !sbordaPagina,
      `scadenza rapida 90 giorni: ${scadenza} (attesa ${g(89)}); salvato ${JSON.stringify(salvato)}; carte: ${JSON.stringify(carte)}; ` +
      `serie corta registrata come raggiunta il ${corta?.raggiunto_il}; avviso con 5 attivi: ${!!allertaCon5}, con 6: «${allerta}»; a mano raggiunto il ${aMano?.raggiunto_il}; ` +
      `schermata principale ${JSON.stringify(fascia)}, clic → ${JSON.stringify(dopoClic)}; iPhone dentro lo schermo: principale ${!sbordaPrincipale}, pagina ${!sbordaPagina}`);
  }

  // ---------- 19: schede delle abitudini (routine), sequenza, tema, durata e routine nel calendario ----------
  {
    let conflitto = false;
    const risposte = {
      eventi: { calendari: [], eventi: [] }, sincronizza: { modifiche: [], eventi_letti: 0, eventi_non_di_alfred: 0 },
      segnale: { attivo: false }, occupato: { occupati: [], calendari_letti: 0, calendari_non_letti: 0 },
      // La funzione finta fa quello che fa la vera sull'archivio: segna l'evento sulla scheda e la restituisce.
      scrivi_scheda: async (p) => {
        if (conflitto && !p.forza) return { conflitto: true };
        const [scheda] = await db(`abitudini_schede?id=eq.${p.scheda_id}`, 'PATCH', { google_evento_id: p.scheda_id.replaceAll('-', ''), google_etag: '"finto"', in_calendario_dal: g(0), allineato_il: new Date().toISOString() });
        return { scheda, evento: { id: p.scheda_id.replaceAll('-', '') } };
      },
      togli_scheda: { ok: true },
    };
    const a19 = await apriPagina(browser, { sessione, percorso: '#/abitudini', prima: (p) => funzioneFinta(p, risposte).then((c) => { a19chiamate = c; }) });
    const p19 = a19.pagina;
    await p19.waitForSelector('.pagina.abitudini', { timeout: 20000 }); await pausa(p19, 300);
    // Nuova scheda dal modulo
    await clicca(p19, 'button', '+ Nuova scheda');
    await p19.type('dialog[open] input[name=titolo]', 'Routine del mattino (prova)');
    await p19.select('dialog[open] select[name=tema]', 'Spirito'); await pausa(p19, 150);
    await p19.type('dialog[open] input[name=trigger]', 'Appena suona la sveglia');
    const orario = (nome, v) => p19.$eval(`dialog[open] input[name=${nome}]`, (e, x) => { e.value = x; }, v);
    await orario('trigger_ora', '06:30'); await orario('ora_inizio', '06:30'); await orario('ora_fine', '07:15');
    await foto(p19, '19-modulo-scheda-mac');
    await clicca(p19, 'dialog[open] button', 'Crea la scheda');
    await p19.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 });
    await p19.waitForFunction(() => document.querySelector('.scheda-routine')?.innerText.includes('In Google Calendar'), { timeout: 20000 }).catch(() => {});
    const scheda = (await db('abitudini_schede?select=id,titolo,tema,trigger_testo,trigger_ora,ora_inizio,ora_fine,giorni,google_evento_id'))[0];
    const statoDopoCreazione = await testo(p19, '.scheda-routine');
    // Prima abitudine dalla scheda: trigger proposto = trigger della scheda, durata su misura (45 giorni)
    const aggiungi = async (nome, durata) => {
      await clicca(p19, '.scheda-routine button', '+ Aggiungi abitudine');
      await p19.waitForSelector('dialog[open] input[name=nome]');
      const proposta = await p19.$eval('dialog[open] input[name=trigger]', (e) => e.placeholder);
      const schedaScelta = await p19.$eval('dialog[open] select[name=scheda]', (e) => e.selectedOptions[0].textContent);
      const temaProposto = await p19.$eval('dialog[open] select[name=tema]', (e) => e.selectedOptions[0].textContent);
      await p19.type('dialog[open] input[name=nome]', nome);
      if (durata) { await p19.$eval('dialog[open] input[name=durata]', (e) => { e.value = ''; }); await p19.type('dialog[open] input[name=durata]', String(durata)); }
      await clicca(p19, 'dialog[open] button', 'Crea l\'abitudine');
      await p19.waitForFunction(() => !document.querySelector('dialog[open]'), { timeout: 20000 }); await pausa(p19, 400);
      return { proposta, schedaScelta, temaProposto };
    };
    const primo = await aggiungi('Meditazione (prova)', 45);
    const secondo = await aggiungi('Diario (prova)');
    const abitudini = await db(`abitudini?scheda_id=eq.${scheda?.id}&select=nome,tema,trigger_testo,durata_giorni,ordine_scheda&order=ordine_scheda`);
    const passiPrima = await p19.$$eval('.scheda-routine .passo', (els) => els.map((e) => e.querySelector('.abitudine-nome > span, .nota')?.textContent.trim()));
    const sciolteConScheda = await p19.evaluate(() => [...document.querySelectorAll('.abitudine')].filter((e) => !e.closest('.scheda-routine') && /Meditazione \(prova\)|Diario \(prova\)/.test(e.innerText)).length);
    await foto(p19, '19-scheda-abitudini-mac');
    // Si sposta su la seconda: la sequenza cambia e la routine in Google viene riscritta
    const chiamatePrima = a19chiamate.filter((c) => c.azione === 'scrivi_scheda').length;
    await p19.click('.scheda-routine .passo:nth-child(2) button[aria-label^="Sposta su"]'); await pausa(p19, 900);
    const dopoSpostamento = await db(`abitudini?scheda_id=eq.${scheda?.id}&select=nome,trigger_testo&order=ordine_scheda`);
    const ordineDopo = dopoSpostamento.map((x) => x.nome);
    const passiDopo = await p19.$$eval('.scheda-routine .passo', (els) => els.map((e) => e.querySelector('.abitudine-nome > span, .nota')?.textContent.trim()));
    const chiamateDopo = a19chiamate.filter((c) => c.azione === 'scrivi_scheda').length;
    // Dettagli di un'abitudine: scheda, tema, trigger, durata
    await clicca(p19, '.scheda-routine .abitudine-nome', 'Meditazione (prova)');
    const dettagliTesto = await p19.$eval('dialog[open] .dettagli-abitudine', (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
    await p19.click('dialog[open] .finestra-testa button'); await pausa(p19, 200);
    // Cambiata in Google: Alfred chiede, poi riscrive forzando
    conflitto = true;
    await clicca(p19, '.scheda-routine button', 'Modifica');
    await p19.$eval('dialog[open] input[name=titolo]', (e) => { e.value = 'Routine del mattino presto (prova)'; });
    await clicca(p19, 'dialog[open] button', 'Salva');
    await p19.waitForFunction(() => document.querySelector('dialog[open]')?.innerText.includes('cambiata in Google Calendar'), { timeout: 20000 });
    const domanda = await testo(p19, 'dialog[open]');
    await clicca(p19, 'dialog[open] button', 'Riscrivi da Alfred'); await pausa(p19, 800);
    conflitto = false;
    const scritture = a19chiamate.filter((c) => c.azione === 'scrivi_scheda');
    const forzata = scritture.at(-1);
    // Calendario di Alfred: la routine compare ogni giorno all'orario della scheda
    await p19.goto(p19.url().replace(/#.*/, '#/calendario')); await pausa(p19, 300);
    await p19.evaluate(() => localStorage.setItem('alfred-vista-calendario', 'settimana'));
    await p19.reload({ waitUntil: 'networkidle0' });
    await p19.waitForSelector('.evento.routine', { timeout: 20000 }).catch(() => {}); await pausa(p19, 300);
    await foto(p19, '19-routine-calendario-mac');
    const cal = await p19.evaluate(() => ({
      routine: document.querySelectorAll('.evento.routine').length,
      testo: document.querySelector('.evento.routine')?.innerText.replace(/\s+/g, ' '),
      legenda: document.querySelector('.legenda-calendari')?.innerText.replace(/\s+/g, ' '),
    }));
    let finestraRoutine = '';
    if (cal.routine) { await p19.click('.evento.routine'); await pausa(p19, 300); finestraRoutine = await testo(p19, 'dialog[open]'); await p19.keyboard.press('Escape'); await pausa(p19, 200); }
    await clicca(p19, '.voce-legenda', 'Routine delle abitudini'); await pausa(p19, 200);
    const nascoste = await p19.evaluate(() => document.querySelectorAll('.evento.routine').length);
    await clicca(p19, '.voce-legenda', 'Routine delle abitudini');
    await p19.evaluate(() => localStorage.removeItem('alfred-vista-calendario'));
    const errori19 = [...a19.errori];
    await a19.contesto.close();
    // iPhone: la scheda resta dentro lo schermo
    const t19 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini', prima: (p) => funzioneFinta(p, risposte) });
    await t19.pagina.waitForSelector('.scheda-routine .passo', { timeout: 20000 });
    await t19.pagina.$eval('.scheda-routine', (e) => e.scrollIntoView()); await pausa(t19.pagina, 400);
    const sborda19 = await t19.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(t19.pagina, '19-scheda-abitudini-iphone');
    errori19.push(...t19.errori);
    await t19.contesto.close();
    const [m, d] = abitudini;
    esito('19', 'Schede delle abitudini: creazione, sequenza con trigger proposto, tema della scheda, durata su misura, ordine, conflitto con Google, routine nel calendario',
      scheda?.tema === 'Spirito' && scheda?.ora_inizio === '06:30:00' && scheda?.ora_fine === '07:15:00' && scheda?.giorni?.length === 7 && !!scheda?.google_evento_id
        && /In Google Calendar/.test(statoDopoCreazione)
        && primo.proposta === 'Appena suona la sveglia' && /Routine del mattino/.test(primo.schedaScelta) && /Come la scheda \(Spirito\)/.test(primo.temaProposto)
        && secondo.proposta === 'Dopo: Meditazione (prova)'
        && m?.nome === 'Meditazione (prova)' && m.tema === 'Spirito' && m.trigger_testo === 'Appena suona la sveglia' && m.durata_giorni === 45
        && d?.nome === 'Diario (prova)' && d.trigger_testo === 'Dopo: Meditazione (prova)' && d.durata_giorni === 90
        && JSON.stringify(passiPrima) === JSON.stringify(['Meditazione (prova)', 'Diario (prova)']) && sciolteConScheda === 0
        && JSON.stringify(ordineDopo) === JSON.stringify(['Diario (prova)', 'Meditazione (prova)']) && JSON.stringify(passiDopo) === JSON.stringify(ordineDopo) && chiamateDopo > chiamatePrima
        && dopoSpostamento[0]?.trigger_testo === 'Appena suona la sveglia' && dopoSpostamento[1]?.trigger_testo === 'Dopo: Diario (prova)'
        && /Scheda Routine del mattino/.test(dettagliTesto) && /45 giorni/.test(dettagliTesto)
        && /cambiata in Google Calendar/.test(domanda) && forzata?.forza === true && forzata?.scheda_id === scheda?.id
        && cal.routine >= 1 && /Routine delle abitudini/.test(cal.legenda || '') && /Diario \(prova\)/.test(finestraRoutine) && nascoste === 0
        && !sborda19 && errori19.length === 0,
      `scheda ${JSON.stringify(scheda)}; stato dopo la creazione «${statoDopoCreazione.replace(/\s+/g, ' ').slice(0, 160)}»; ` +
      `prima abitudine ${JSON.stringify(primo)}, seconda ${JSON.stringify(secondo)}; salvate ${JSON.stringify(abitudini)}; sequenza ${JSON.stringify(passiPrima)} → ${JSON.stringify(passiDopo)} (archivio ${JSON.stringify(dopoSpostamento)}); ` +
      `ripetute fra le sciolte: ${sciolteConScheda}; scritture in Google ${chiamatePrima} → ${chiamateDopo}, ultima ${JSON.stringify(forzata)}; dettagli «${dettagliTesto}»; ` +
      `calendario ${JSON.stringify(cal)}, finestra «${finestraRoutine.replace(/\s+/g, ' ').slice(0, 160)}», nascoste dalla legenda → ${nascoste}; iPhone dentro lo schermo: ${!sborda19}` +
      (errori19.length ? `; ERRORI: ${errori19.slice(0, 3).join(' ‖ ')}` : ''));
  }

  // ---------- 20: titoli e livelli delle abitudini ----------
  {
    const [sil] = await db('abitudini', 'POST', { nome: 'Silenzio (prova)', tema: 'Spirito', inizio: g(-9), durata_giorni: 10 });
    await db('abitudini_registrazioni', 'POST', [-9, -8].map((n) => ({ abitudine_id: sil.id, giorno: g(n), valore: 1 })));
    const a20 = await apriPagina(browser, { sessione, percorso: '#/abitudini', feste: true });
    const p20 = a20.pagina;
    await p20.waitForSelector('.festa-titolo', { timeout: 20000 }).catch(() => {});
    await pausa(p20, 400);
    await foto(p20, '20-festa-titolo-mac');
    const festa1 = await p20.$eval('.festa-titolo', (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
    await clicca(p20, '.festa-titolo button', 'Grazie Alfred').catch(() => {}); await new Promise((r) => setTimeout(r, 600));
    const salvati1 = await db(`titoli_raggiunti?chiave=eq.abitudine:${sil.id}&select=gradino,titolo,nome`);
    const riquadro = await testo(p20, '.titoli-riquadro').catch(() => '');
    const riga = await p20.evaluate(() => [...document.querySelectorAll('.abitudine')].find((e) => e.innerText.includes('Silenzio (prova)'))?.innerText.replace(/\s+/g, ' '));
    await foto(p20, '20-titoli-abitudini-mac');
    // Si toglie una spunta: il titolo raggiunto resta e non c'è una nuova festa
    await db(`abitudini_registrazioni?abitudine_id=eq.${sil.id}&giorno=eq.${g(-8)}`, 'DELETE');
    await p20.reload({ waitUntil: 'networkidle0' }); await pausa(p20, 1200);
    const dopoCalo = { festa: !!(await p20.$('.festa-titolo')),
      riga: await p20.evaluate(() => [...document.querySelectorAll('.abitudine')].find((e) => e.innerText.includes('Silenzio (prova)'))?.innerText.replace(/\s+/g, ' ')) };
    // Tutte le volte entro la scadenza: titolo massimo
    await db('abitudini_registrazioni', 'POST', [-8, -7, -6, -5, -4, -3, -2, -1, 0].map((n) => ({ abitudine_id: sil.id, giorno: g(n), valore: 1 })));
    await p20.reload({ waitUntil: 'networkidle0' });
    await p20.waitForSelector('.festa-titolo', { timeout: 20000 }).catch(() => {}); await pausa(p20, 300);
    const festa2 = await p20.$eval('.festa-titolo', (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
    const salvati2 = await db(`titoli_raggiunti?chiave=eq.abitudine:${sil.id}&select=gradino,titolo&order=gradino`);
    const errori20 = [...a20.errori];
    await a20.contesto.close();
    // iPhone: riquadro dei titoli e festa dentro lo schermo
    const t20 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini' });
    await t20.pagina.waitForSelector('.titoli-riquadro', { timeout: 20000 });
    await t20.pagina.$eval('.titoli-riquadro', (e) => e.scrollIntoView()); await pausa(t20.pagina, 300);
    const sbordaT = await t20.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(t20.pagina, '20-titoli-iphone');
    await t20.pagina.evaluate(() => import('./js/viste/titoli.js').then((m) => m.festa({ chiave: 'generale', titolo: 'Padre degli Dei', gradino: 12 }, 2)));
    await pausa(t20.pagina, 600);
    const festaT = await t20.pagina.evaluate(() => { const r = document.querySelector('.festa-corpo').getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; });
    await foto(t20.pagina, '20-festa-iphone');
    errori20.push(...t20.errori);
    await t20.contesto.close();
    esito('20', 'Titoli: gradino ogni 10% delle volte richieste, festa con complimento, titolo che non si perde, titolo massimo al 100%',
      /Nuovo titolo/i.test(festa1) && /Pellegrino|Novizio/.test(festa1) && /Signore/.test(festa1)
        && salvati1.length === 1 && salvati1[0].gradino === 2 && salvati1[0].titolo === 'Pellegrino'
        && /Titolo generale/.test(riquadro) && /Corpo/.test(riquadro) && /Business/.test(riquadro) && /pomodori da 30 minuti/.test(riquadro)
        && /Pellegrino/.test(riga || '') && !dopoCalo.festa && /Pellegrino/.test(dopoCalo.riga || '')
        && /Illuminato/.test(festa2) && salvati2.map((x) => x.gradino).join(',') === '2,10'
        && !sbordaT && festaT && errori20.length === 0,
      `prima festa «${festa1.slice(0, 160)}»; salvati ${JSON.stringify(salvati1)}; riquadro «${riquadro.replace(/\s+/g, ' ').slice(0, 220)}»; riga «${riga}»; ` +
      `dopo aver tolto una spunta: ${JSON.stringify(dopoCalo)}; al 100%: «${festa2.slice(0, 120)}», salvati ${JSON.stringify(salvati2)}; iPhone dentro lo schermo: riquadro ${!sbordaT}, festa ${festaT}` +
      (errori20.length ? `; ERRORI: ${errori20.slice(0, 3).join(' ‖ ')}` : ''));
  }

  // ---------- 21: pomodoro in Gestione del tempo ----------
  {
    const fa = (sec) => new Date(Date.now() - sec * 1000).toISOString();
    const seq = () => crypto.randomUUID();
    const a21 = await apriPagina(browser, { sessione, percorso: '#/tempo' });
    const p21 = a21.pagina;
    await p21.waitForSelector('.riquadro.pomodoro', { timeout: 20000 }); await pausa(p21, 300);
    const pronto = await testo(p21, '.riquadro.pomodoro');
    // Tempi su misura dal modulo
    await p21.click('.pomodoro-tempi summary');
    const metti = (nome, v) => p21.$eval(`.pomodoro-tempi input[name=${nome}]`, (e, x) => { e.value = x; }, v);
    await metti('minuti_lavoro', '25'); await metti('minuti_pausa', '7'); await metti('pomodori_sequenza', '3'); await metti('minuti_pausa_lunga', '20');
    await clicca(p21, '.pomodoro-tempi button', 'Salva i tempi'); await pausa(p21, 500);
    const tempi = (await db('pomodoro_impostazioni?select=minuti_lavoro,minuti_pausa,pomodori_sequenza,minuti_pausa_lunga'))[0];
    // Avvio: un pomodoro da 25 minuti, primo di 3
    await clicca(p21, '.riquadro.pomodoro button', 'Avvia'); await pausa(p21, 1500);
    const avviato = (await db('pomodori?select=numero,totale,minuti_lavoro,minuti_pausa,stato&order=inizio.desc&limit=1'))[0];
    const inCorso = await p21.evaluate(() => ({ testo: document.querySelector('.riquadro.pomodoro').innerText.replace(/\s+/g, ' '), titolo: document.title }));
    await foto(p21, '21-pomodoro-in-corso-mac');
    await clicca(p21, '.riquadro.pomodoro button', 'Interrompi'); await pausa(p21, 600);
    const interrotto = (await db('pomodori?select=stato&order=inizio.desc&limit=1'))[0];
    const pulisci = () => db('pomodori?id=not.is.null', 'DELETE'); // ogni scenario parte senza pomodori più recenti
    await pulisci();
    // Lavoro finito mentre la pagina era aperta: si segna completato e parte la pausa
    const s1 = seq();
    await db('pomodori', 'POST', { sequenza_id: s1, numero: 1, totale: 2, inizio: fa(61), minuti_lavoro: 1, minuti_pausa: 1, stato: 'in_corso' });
    await p21.reload({ waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 2500));
    const completato = (await db(`pomodori?sequenza_id=eq.${s1}&select=numero,stato`));
    const inPausa = await testo(p21, '.riquadro.pomodoro');
    await foto(p21, '21-pomodoro-pausa-mac');
    // Pausa appena finita: parte da solo il successivo; finita da molto: la sequenza aspetta un tocco
    await pulisci();
    const s2 = seq();
    await db('pomodori', 'POST', { sequenza_id: s2, numero: 1, totale: 2, inizio: fa(125), minuti_lavoro: 1, minuti_pausa: 1, stato: 'completato' });
    await p21.reload({ waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 2500));
    const ripartito = await db(`pomodori?sequenza_id=eq.${s2}&select=numero,stato&order=numero`);
    await db(`pomodori?sequenza_id=eq.${s2}&numero=eq.2`, 'DELETE');
    await db(`pomodori?sequenza_id=eq.${s2}`, 'PATCH', { inizio: fa(600) });
    await p21.reload({ waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 2000));
    const fermo = await testo(p21, '.riquadro.pomodoro');
    const fermoDb = (await db(`pomodori?sequenza_id=eq.${s2}&select=id`)).length;
    // Produttività: 10 pomodori da 30 minuti = primo titolo
    await db('pomodori', 'POST', Array.from({ length: 10 }, (_, k) => ({ sequenza_id: seq(), numero: 1, totale: 1, inizio: fa(86400 * 2 + k * 3600), minuti_lavoro: 30, minuti_pausa: 5, stato: 'completato' })));
    await p21.goto(p21.url().replace(/#.*/, '#/abitudini')); await p21.reload({ waitUntil: 'networkidle0' }); await pausa(p21, 600);
    const produttivita = await p21.evaluate(() => [...document.querySelectorAll('.titolo-voce')].find((e) => e.innerText.includes('Produttività'))?.innerText.replace(/\s+/g, ' '));
    const errori21 = [...a21.errori];
    await a21.contesto.close();
    const t21 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/tempo' });
    await t21.pagina.waitForSelector('.riquadro.pomodoro', { timeout: 20000 }); await pausa(t21.pagina, 300);
    const sborda21 = await t21.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(t21.pagina, '21-pomodoro-iphone');
    errori21.push(...t21.errori);
    await t21.contesto.close();
    esito('21', 'Pomodoro: tempi su misura, avvio, interruzione che non conta, fine del lavoro, sequenza che riparte o aspetta, titoli di Produttività',
      /Pronto/.test(pronto) && /30:00/.test(pronto)
        && tempi?.minuti_lavoro === 25 && tempi.minuti_pausa === 7 && tempi.pomodori_sequenza === 3 && tempi.minuti_pausa_lunga === 20
        && avviato?.numero === 1 && avviato.totale === 3 && avviato.minuti_lavoro === 25 && avviato.minuti_pausa === 7 && avviato.stato === 'in_corso'
        && /Concentrazione · 1 di 3/.test(inCorso.testo) && /2[45]:\d\d/.test(inCorso.testo) && /concentrazione/.test(inCorso.titolo) && /buon lavoro in focus/i.test(inCorso.testo)
        && interrotto?.stato === 'interrotto'
        && completato[0]?.stato === 'completato' && /Pausa lunga/.test(inPausa) === false && /Pausa · dopo il 1 di 2/.test(inPausa) && /Niente telefono/.test(inPausa)
        && ripartito.length === 2 && ripartito[1].numero === 2
        && /Sequenza in attesa/.test(fermo) && /Continua la sequenza \(2 di 2\)/.test(fermo) && fermoDb === 1
        && /Apprendista del workflow/.test(produttivita || '') && !sborda21 && errori21.length === 0,
      `pronto «${pronto.replace(/\s+/g, ' ').slice(0, 90)}»; tempi salvati ${JSON.stringify(tempi)}; avviato ${JSON.stringify(avviato)}; in corso «${inCorso.testo.slice(0, 140)}», scheda del browser «${inCorso.titolo}»; ` +
      `interrotto → ${interrotto?.stato}; lavoro finito → ${JSON.stringify(completato)}, «${inPausa.replace(/\s+/g, ' ').slice(0, 140)}»; pausa appena finita → ${JSON.stringify(ripartito)}; ` +
      `pausa finita da tempo → «${fermo.replace(/\s+/g, ' ').slice(0, 120)}» (righe ${fermoDb}); Produttività «${produttivita}»; iPhone dentro lo schermo: ${!sborda21}` +
      (errori21.length ? `; ERRORI: ${errori21.slice(0, 3).join(' ‖ ')}` : ''));
  }

  // ---------- 22: frasi del giorno, preferite, frasi proprie, rimproveri ----------
  {
    // Tutte le abitudini delle prove precedenti vanno in archivio: si parte senza nulla da misurare.
    await db('abitudini?archiviata=eq.false', 'PATCH', { archiviata: true });
    const oggi22 = g(0);
    const a22 = await apriPagina(browser, { sessione, percorso: '#/abitudini' });
    const p22 = a22.pagina;
    await p22.waitForFunction(() => document.querySelectorAll('.frase-carta blockquote').length === 5, { timeout: 20000 }).catch(() => {});
    await pausa(p22, 800);
    const carte = () => p22.$$eval('.frase-carta', (cc) => cc.map((c) => c.innerText.replace(/\s+/g, ' ')));
    const prima22 = await carte();
    const fissate = await db(`frasi_del_giorno?giorno=eq.${oggi22}&select=tema,frase_id&order=tema`);
    const senzaRimprovero = !(await p22.$('.frasi-riquadro .rimprovero'));
    await foto(p22, '22-frasi-mac');
    await p22.reload({ waitUntil: 'networkidle0' });
    await p22.waitForFunction(() => document.querySelectorAll('.frase-carta blockquote').length === 5, { timeout: 20000 }).catch(() => {});
    const dopoRicarica = await carte();
    // Preferita
    await p22.click('.frase-carta .stella[aria-label="Frase preferita: Corpo"]'); await pausa(p22, 600);
    const preferite22 = await db('frasi_preferite?select=frase_id');
    const stella = await p22.$eval('.frase-carta .stella[aria-pressed="true"]', (e) => e.textContent).catch(() => '');
    // Frase propria
    await clicca(p22, '.frasi-riquadro button', 'Aggiungi una tua frase');
    await p22.waitForSelector('dialog textarea[name=testo]');
    await p22.select('dialog select[name=tema]', 'Mente');
    await p22.type('dialog textarea[name=testo]', 'Frase finta scritta dalla prova.');
    await p22.type('dialog input[name=autore]', 'Autore finto');
    await clicca(p22, 'dialog button', 'Aggiungi'); await pausa(p22, 600);
    const mie22 = await db('frasi_mie?select=tema,testo,autore');
    const elencoMie = await testo(p22, '.frasi-riquadro details summary').catch(() => '');
    // Schermata principale: la frase del giorno sotto il saluto
    const pr22 = await apriPagina(browser, { sessione, conPrincipale: true });
    await pr22.pagina.waitForSelector('.pr-frase', { timeout: 20000 }).catch(() => {});
    const fraseMac = await pr22.pagina.$eval('.pr-frase', (e) => e.innerText).catch(() => '');
    const strabordaPr = await pr22.pagina.evaluate(() => { const g = document.querySelector('.pr-griglia').getBoundingClientRect(); return g.bottom > window.innerHeight + 1 || document.documentElement.scrollWidth > window.innerWidth + 1; });
    await foto(pr22.pagina, '22-frase-principale-mac');
    // Abitudine nuova senza spunte negli ultimi 7 giorni: 0% → rimprovero volgare
    await db('abitudini', 'POST', { nome: 'Corsa finta (prova)', tema: 'Corpo', inizio: g(-10), durata_giorni: 30 });
    await p22.reload({ waitUntil: 'networkidle0' });
    await p22.waitForSelector('.frasi-riquadro .rimprovero', { timeout: 15000 }).catch(() => {});
    const rimprovero22 = await p22.$eval('.frasi-riquadro .rimprovero', (e) => ({ classe: e.className, testo: e.innerText.replace(/\s+/g, ' ') })).catch(() => null);
    await p22.$eval('.frasi-riquadro', (e) => e.scrollIntoView()); await pausa(p22, 300);
    await foto(p22, '22-rimprovero-mac');
    await pr22.pagina.reload({ waitUntil: 'networkidle0' });
    await pr22.pagina.waitForSelector('.pr-frase.rimprovero', { timeout: 15000 }).catch(() => {});
    const rimproveroPr = await pr22.pagina.$eval('.pr-frase', (e) => e.className).catch(() => '');
    await foto(pr22.pagina, '22-rimprovero-principale-mac');
    const errori22 = [...a22.errori, ...pr22.errori];
    await a22.contesto.close(); await pr22.contesto.close();
    // iPhone
    const t22 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini' });
    await t22.pagina.waitForSelector('.frase-carta blockquote', { timeout: 20000 }).catch(() => {});
    await t22.pagina.$eval('.frasi-riquadro', (e) => e.scrollIntoView()); await pausa(t22.pagina, 400);
    const sborda22 = await t22.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(t22.pagina, '22-frasi-iphone');
    errori22.push(...t22.errori);
    await t22.contesto.close();
    const temi22 = ['Business', 'Corpo', 'Mente', 'Produttività', 'Spirito'];
    const corpo22 = fissate.find((f) => f.tema === 'Corpo')?.frase_id;
    esito('22', 'Frasi del giorno: una per tema, fissa per tutto il giorno, preferita, frase propria, frase nella schermata principale, rimprovero sotto il 30%',
      prima22.length === 5 && JSON.stringify(fissate.map((f) => f.tema)) === JSON.stringify(temi22) && fissate.every((f) => /^(co|me|sp|bu|pr)-\d+$/.test(f.frase_id))
        && JSON.stringify(prima22) === JSON.stringify(dopoRicarica) && senzaRimprovero
        && preferite22.length === 1 && preferite22[0].frase_id === corpo22 && stella === '★'
        && mie22.length === 1 && mie22[0].tema === 'Mente' && mie22[0].autore === 'Autore finto' && /Le mie frasi \(1\)/.test(elencoMie)
        && /«.+»/.test(fraseMac) && !strabordaPr
        && /volgare/.test(rimprovero22?.classe || '') && /0 su \d+ \(0%\)/.test(rimprovero22?.testo || '') && /rimprovero/.test(rimproveroPr)
        && !sborda22 && errori22.length === 0,
      `carte ${JSON.stringify(prima22.map((c) => c.slice(0, 70)))}; fissate ${JSON.stringify(fissate)}; uguali dopo ricarica: ${JSON.stringify(prima22) === JSON.stringify(dopoRicarica)}; ` +
      `preferite ${JSON.stringify(preferite22)} (stella «${stella}»); mie ${JSON.stringify(mie22)}, «${elencoMie}»; principale «${fraseMac.slice(0, 120)}» (esce dallo schermo: ${strabordaPr}); ` +
      `rimprovero ${JSON.stringify(rimprovero22)}; principale dopo → «${rimproveroPr}»; iPhone dentro lo schermo: ${!sborda22}` +
      (errori22.length ? `; ERRORI: ${errori22.slice(0, 3).join(' ‖ ')}` : ''));
  }

  // ---------- 23: storico dell'anno, macro obiettivi in una riga, barra laterale che si nasconde ----------
  {
    const [let23] = await db('abitudini', 'POST', { nome: 'Lettura storico (prova)', tema: 'Mente', inizio: g(-20), durata_giorni: 90 });
    await db('abitudini', 'POST', { nome: 'Palestra storico (prova)', tema: 'Corpo', inizio: g(-20), durata_giorni: 90, frequenza: 'volte_settimana', volte_settimana: 3 });
    const fatti23 = [-20, -19, -18, -17, -16, -15, -14, -10, -9, -8, -2, -1]; // serie migliore: 7 giorni
    await db('abitudini_registrazioni', 'POST', fatti23.map((n) => ({ abitudine_id: let23.id, giorno: g(n), valore: 1 })));
    // Sette macro obiettivi in tutto: devono stare su una sola riga
    const giaMacro = (await db('macro_obiettivi?archiviato=eq.false&select=id')).length;
    for (let k = giaMacro; k < 7; k++) await db('macro_obiettivi', 'POST', { titolo: `Riga ${k + 1} (prova)`, misura: 'manuale', inizio: g(0) });
    const a23 = await apriPagina(browser, { sessione, percorso: '#/abitudini' });
    const p23 = a23.pagina;
    await p23.waitForSelector('.titoli-aree .storico-casella', { timeout: 20000 });
    const riga23 = await p23.evaluate(() => {
      const carte = [...document.querySelectorAll('.macro-riquadro .macro-griglia > .macro-carta')];
      const gr = document.querySelector('.macro-griglia');
      return { carte: carte.length, cime: new Set(carte.map((c) => Math.round(c.getBoundingClientRect().top))).size, scorre: gr.scrollWidth > gr.clientWidth };
    });
    const aree23 = await p23.evaluate(() => {
      const figli = [...document.querySelector('.titoli-aree').children];
      const r = (e) => e.getBoundingClientRect();
      const prod = figli.find((e) => e.innerText.includes('Produttività'));
      const cas = document.querySelector('.storico-casella');
      return { n: figli.length, ultima: figli.at(-1) === cas, stessaRiga: Math.round(r(prod).top) === Math.round(r(cas).top), aDestra: r(cas).left > r(prod).right,
        finoAlBordo: Math.abs(r(cas).right - r(document.querySelector('.titoli-aree')).right) < 2, chiuso: !document.querySelector('.storico-pannello'),
        aperta: cas.getAttribute('aria-expanded') };
    });
    await p23.$eval('.titoli-riquadro', (e) => e.scrollIntoView()); await pausa(p23, 200);
    await foto(p23, '23-titoli-casella-mac');
    await p23.click('.storico-casella'); await pausa(p23, 400);
    await p23.waitForSelector('.storico-pannello', { timeout: 10000 });
    const pannello23 = await p23.evaluate(() => ({
      quadretti: document.querySelectorAll('.storico-griglia .storico-g:not(.fuori)').length,
      mesi: [...document.querySelectorAll('.storico-mese')].map((e) => e.innerText),
      aperta: document.querySelector('.storico-casella').getAttribute('aria-expanded'),
      testo: document.querySelector('.storico-pannello').innerText.replace(/\s+/g, ' '),
    }));
    await foto(p23, '23-storico-mac');
    // Una sola abitudine: giorni fatti pieni, mancati a zero, futuri vuoti
    await p23.select('.storico-filtro select', `abitudine:${let23.id}`); await pausa(p23, 300);
    const classe = (giorno) => p23.evaluate((gg) => [...document.querySelectorAll('.storico-griglia .storico-g')].find((e) => (e.getAttribute('title') || '').startsWith(gg))?.className || '', giorno);
    const { giornoTesto } = await import('../web/js/fuso.js');
    const quadri23 = { fatto: await classe(`${giornoTesto(g(-1))}:`), mancato: await classe(`${giornoTesto(g(-5))}:`), primaDellInizio: await classe(`${giornoTesto(g(-25))}:`) };
    const solaLettura = await p23.$$eval('.storico-colonne section:nth-child(2) li', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
    // Tocco su un giorno: il dettaglio
    await p23.evaluate((gg) => [...document.querySelectorAll('.storico-griglia button.storico-g')].find((e) => e.getAttribute('title').startsWith(gg)).click(), `${giornoTesto(g(-5))}:`);
    await pausa(p23, 300);
    const dettaglio23 = await testo(p23, '.storico-dettaglio').catch(() => '');
    await p23.$eval('.storico-pannello', (e) => e.scrollIntoView()); await pausa(p23, 200);
    await foto(p23, '23-storico-filtro-mac');
    // Si richiude
    await clicca(p23, '.storico-pannello button', 'Chiudi lo storico'); await pausa(p23, 300);
    const richiuso = !(await p23.$('.storico-pannello'));
    // Barra laterale: si nasconde, resta nascosta dopo aver ricaricato, si riapre
    const larghezzaMain = () => p23.$eval('main', (e) => Math.round(e.getBoundingClientRect().width));
    const prima23 = { main: await larghezzaMain(), barra: await p23.$eval('.laterale-barra', (e) => Math.round(e.getBoundingClientRect().width)) };
    await p23.click('.barra-interruttore'); await new Promise((r) => setTimeout(r, 400));
    const chiusa23 = { main: await larghezzaMain(), barra: await p23.$eval('.laterale-barra', (e) => Math.round(e.getBoundingClientRect().width)),
      vociVisibili: await p23.$$eval('.laterale-barra a', (els) => els.filter((e) => e.offsetParent).length), memoria: await p23.evaluate(() => localStorage.getItem('alfred-barra')) };
    await foto(p23, '23-barra-chiusa-mac');
    await p23.reload({ waitUntil: 'networkidle0' }); await p23.waitForSelector('.barra-interruttore'); await new Promise((r) => setTimeout(r, 300));
    const dopoRicarica23 = await p23.$eval('.laterale-barra', (e) => Math.round(e.getBoundingClientRect().width));
    await p23.click('.barra-interruttore'); await new Promise((r) => setTimeout(r, 400));
    const riaperta23 = { barra: await p23.$eval('.laterale-barra', (e) => Math.round(e.getBoundingClientRect().width)), voci: await p23.$$eval('.laterale-barra a', (els) => els.filter((e) => e.offsetParent).length) };
    const errori23 = [...a23.errori];
    await a23.contesto.close();
    // iPhone: storico aperto dentro lo schermo, la mappa scorre di lato partendo dai mesi recenti; macro obiettivi in una riga
    const t23 = await apriPagina(browser, { sessione, schermo: IPHONE, percorso: '#/abitudini' });
    await t23.pagina.waitForSelector('.storico-casella', { timeout: 20000 });
    await t23.pagina.click('.storico-casella'); await pausa(t23.pagina, 500);
    await t23.pagina.waitForSelector('.storico-mappa', { timeout: 10000 });
    await t23.pagina.$eval('.storico-pannello', (e) => e.scrollIntoView()); await new Promise((r) => setTimeout(r, 300));
    const tel23 = await t23.pagina.evaluate(() => {
      const m = document.querySelector('.storico-mappa');
      const carte = [...document.querySelectorAll('.macro-griglia > .macro-carta')];
      return { sborda: document.documentElement.scrollWidth > window.innerWidth + 1, scorre: m.scrollWidth > m.clientWidth,
        allaFine: m.scrollLeft + m.clientWidth >= m.scrollWidth - 2, interruttore: getComputedStyle(document.querySelector('.barra-interruttore')).display,
        macroRiga: new Set(carte.map((c) => Math.round(c.getBoundingClientRect().top))).size };
    });
    await foto(t23.pagina, '23-storico-iphone');
    await t23.pagina.$eval('.macro-riquadro', (e) => e.scrollIntoView()); await new Promise((r) => setTimeout(r, 200));
    await foto(t23.pagina, '23-macro-iphone');
    errori23.push(...t23.errori);
    await t23.contesto.close();
    esito('23', 'Storico dell\'anno nella casella nascosta dei Titoli, macro obiettivi in una riga, barra laterale che si nasconde',
      riga23.carte >= 7 && riga23.cime === 1 && riga23.scorre
        && aree23.n === 6 && aree23.ultima && aree23.stessaRiga && aree23.aDestra && aree23.finoAlBordo && aree23.chiuso && aree23.aperta === 'false'
        && pannello23.aperta === 'true' && [365, 366].includes(pannello23.quadretti) && pannello23.mesi.length === 12
        && /Mese per mese/i.test(pannello23.testo) && /Serie migliori/i.test(pannello23.testo) && /Traguardi dell'anno/i.test(pannello23.testo)
        && /\bl4\b/.test(quadri23.fatto) && /\bl0\b/.test(quadri23.mancato) && /vuoto/.test(quadri23.primaDellInizio)
        && solaLettura.length === 1 && /Lettura storico \(prova\) 7 giorni/.test(solaLettura[0])
        && /0 di 1/.test(dettaglio23) && /Lettura storico \(prova\)/.test(dettaglio23) && /mancata/.test(dettaglio23) && richiuso
        && chiusa23.barra < 70 && chiusa23.main > prima23.main + 150 && chiusa23.vociVisibili === 0 && chiusa23.memoria === 'chiusa'
        && dopoRicarica23 < 70 && riaperta23.barra === prima23.barra && riaperta23.voci > 3
        && !tel23.sborda && tel23.scorre && tel23.allaFine && tel23.interruttore === 'none' && tel23.macroRiga === 1
        && errori23.length === 0,
      `macro ${JSON.stringify(riga23)}; aree ${JSON.stringify(aree23)}; pannello: ${pannello23.quadretti} quadretti, mesi ${pannello23.mesi.join(' ')}, «${pannello23.testo.slice(0, 200)}»; ` +
      `quadretti ${JSON.stringify(quadri23)}; serie con il filtro ${JSON.stringify(solaLettura)}; dettaglio «${dettaglio23.replace(/\s+/g, ' ')}»; richiuso ${richiuso}; ` +
      `barra prima ${JSON.stringify(prima23)}, chiusa ${JSON.stringify(chiusa23)}, dopo ricarica ${dopoRicarica23}, riaperta ${JSON.stringify(riaperta23)}; iPhone ${JSON.stringify(tel23)}` +
      (errori23.length ? `; ERRORI: ${errori23.slice(0, 3).join(' ‖ ')}` : ''));
  }

  // ---------- 10b: disposizione Mac e iPhone ----------
  const larghezze = async (p) => p.evaluate(() => ({
    barra: getComputedStyle(document.querySelector('.laterale-barra')).position,
    barraTelefono: getComputedStyle(document.querySelector('.barra-telefono')).display,
    sborda: document.documentElement.scrollWidth > window.innerWidth + 1,
    colonneBacheca: getComputedStyle(document.querySelector('.bacheca') || document.body).gridTemplateColumns.split(' ').length,
  }));
  await pagina.goto(pagina.url().replace(/#.*/, '#/progetto'));
  await pagina.waitForSelector('.bacheca');
  const mac = await larghezze(pagina);
  await foto(pagina, '10-progetto-mac');
  await pagina.goto(pagina.url().replace(/#.*/, '#/calendario')); await pausa(pagina, 400); await foto(pagina, '10-calendario-mac');
  const tel = await apriPagina(browser, { sessione, schermo: IPHONE });
  await tel.pagina.waitForSelector('.bacheca');
  const iphone = await larghezze(tel.pagina);
  await foto(tel.pagina, '10-progetto-iphone');
  for (const [percorso, nome] of [['#/matrice', 'matrice'], ['#/calendario', 'calendario'], ['#/tempo', 'tempo'], ['#/dati', 'dati']]) {
    await tel.pagina.goto(tel.pagina.url().replace(/#.*/, '') + percorso); await pausa(tel.pagina, 400);
    iphone[`sborda_${nome}`] = await tel.pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await foto(tel.pagina, `10-${nome}-iphone`);
  }
  await clicca(tel.pagina, '.barra-telefono button', 'Menu'); await foto(tel.pagina, '10-menu-iphone');
  await tel.pagina.goto(tel.pagina.url().replace(/#.*/, '#/attivita')); await pausa(tel.pagina, 300);
  await clicca(tel.pagina, '.cartellino', 'Scrivere la scaletta'); await foto(tel.pagina, '10-attivita-iphone');
  const sbordaTel = Object.entries(iphone).filter(([k, v]) => k.startsWith('sborda') && v).map(([k]) => k);
  esito('10b', 'Disposizione distinta e usabile su Mac e su iPhone',
    mac.barra !== 'fixed' && mac.barraTelefono === 'none' && mac.colonneBacheca === 12 && !mac.sborda
      && iphone.barra === 'fixed' && iphone.barraTelefono !== 'none' && iphone.colonneBacheca === 1 && sbordaTel.length === 0,
    `Mac 1440×900: barra laterale fissa a sinistra, tela a ${mac.colonneBacheca} colonne; iPhone 393×852: barra in basso, menu a scomparsa, una colonna, nessuna pagina esce dallo schermo${sbordaTel.length ? ` TRANNE ${sbordaTel}` : ''}. Immagini in prove/risultati/`);

  const tutti = [...errori, ...tel.errori];
  esito('—', 'Nessun errore di programma durante le prove', tutti.length === 0, tutti.length ? tutti.slice(0, 5).join(' ‖ ') : 'nessun errore registrato dal browser');
} catch (e) {
  esito('!', 'Le prove si sono interrotte', false, e.stack.split('\n').slice(0, 4).join(' / '));
} finally {
  await browser.close();
  // L'utente di prova e tutti i suoi dati fittizi vengono eliminati.
  await eliminaUtenteDiProva().catch((e) => console.log('pulizia non riuscita:', e.message));
}
process.exit(tutteRiuscite() ? 0 : 1);
