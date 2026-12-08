# Alfred: istruzioni operative per Claude Code

Gestionale personale di un solo utilizzatore, non tecnico. Scrivi a lui in italiano semplice, guidandolo un passo per volta quando serve una sua azione. Nomi di file, funzioni e commenti nel codice sono in italiano.

## Cosa c'è

- `web/`: la pagina (HTML, CSS, JavaScript a moduli, nessuno strumento di costruzione). Pubblicata su GitHub Pages dal flusso `.github/workflows/pubblica.yml` a ogni invio che tocca `web/`.
  - `js/fuso.js`, `js/proposta.js`, `js/stato.js`: regole pure (fuso Europe/Rome, proposta di blocco, stati e tempo). Provate da `prove/regole.test.mjs`.
  - `js/abitudini.js`: regole pure delle abitudini (prevista, fatta, serie, andamento del mese). Provate da `prove/abitudini.test.mjs`. Pagina in `js/viste/abitudini.js`; tabelle `abitudini` e `abitudini_registrazioni` (nessuna riga = nessun dato, mai uno zero).
  - `js/macro_obiettivi.js`: regole pure dei macro obiettivi (`avanzamento`: percentuale `null` se manca il dato; quattro misure `numero`, `serie` = giorni di fila senza mancare le abitudini collegate, `percentuale` = abitudini collegate rispettate entro la scadenza con le spunte in più della settimana non contate, `manuale`; stato attivo/raggiunto/scaduto; `LIMITE_ATTIVI` = 5, oltre si avvisa e non si blocca). Provate da `prove/macro_obiettivi.test.mjs`. Vista in `js/viste/macro_obiettivi.js`: riquadro in cima alla pagina Abitudini, fascia sotto il saluto nella schermata principale (fino a 5 carte compatte, clic = pagina Abitudini), scheda e modulo (scadenze rapide 30/60/90/120/180/365 giorni, l'ultimo giorno compreso). Tabella `macro_obiettivi` (abitudini collegate nella colonna `abitudini`, elenco di identificativi). Un traguardo raggiunto si registra una volta in `raggiunto_il` (lo scrive la pagina) e non si perde più; «Riapri» lo toglie.
  - `js/finanze.js`: regole pure delle finanze (somme per mese e gestione, crescita, impegni fissi, obiettivi; effettivo e previsto mai sommati, dato mancante = `null`). Provate da `prove/finanze.test.mjs`. Pagina in `js/viste/finanze.js`; testi del percorso a tappe in `js/finanze_percorso.js` (solo metodi pubblicati, nessuna citazione). Tabelle `fin_*`.
  - `js/riepilogo.js`: regole pure del riepilogo del giorno (priorità dalla matrice, da fare oggi, rimaste indietro, completamento del giorno e della settimana = blocchi svolti sul totale programmato, `null` se nulla in programma; fasce dell'accoglienza). Provate da `prove/riepilogo.test.mjs`. Pezzi grafici comuni in `js/viste/oggi.js`.
  - `js/viste/principale.js`: schermata principale stile Jarvis (nero e giallo): cervello animato al centro (`js/viste/cervello.js`, disegno su tela: onde, scariche lungo i collegamenti, fulmini, elettroni sugli anelli; col puntatore sopra accelera, si schiarisce e spara più scariche), giornata a sinistra (indicatori, da fare oggi, rimaste indietro, in calendario, abitudini: pezzi di `oggi.js`), cartelle 3D dei progetti a destra. Compare a OGNI apertura senza una pagina nell'indirizzo (`principaleDovuta`: nessun `#/qualcosa`), subito, anche prima che arrivino i dati; si riapre dal marchio «Alfred». Clic sul cervello: la gestione (pagina sotto); clic su una cartella: `#/progetto/<id>`; clic su un'attività: la sua finestra; Esc chiude. Si aggiorna quando l'archivio cambia (`aggiornaPrincipale` in `disegna`). In basso a sinistra «Configura Alfred» (`js/viste/configura.js`: voce e tono, animazioni piene o ridotte, spiegazione del saluto, rimando a «Dati e collegamenti»). Voce della pagina solo dopo un tocco («▶ Ascolta Alfred») e mai se aperta da Alfred.app; la pagina non suona musica. Carattere Rajdhani in `web/caratteri/` (licenza OFL, nessuna richiesta a servizi esterni).
  - `js/movimento.js`: animazioni piene (predefinito, anche con «Riduci movimento» del sistema: decisione dell'utilizzatore, il suo Mac lo ha attivo) o ridotte (`localStorage` `alfred-animazioni`, classe `movimento-ridotto` sulla pagina).
  - Aspetto: un solo tema nero e oro per tutta l'app e il widget (variabili in cima a `stile.css`, ritocchi nella sezione «aspetto Jarvis per tutta l'app» in fondo). I titoli `h2` non sono in maiuscolo perché le prove leggono i testi così come si vedono.
  - `js/viste/voce.js`: voce della pagina, scelta della voce e del tono (`pannelloVoce`, in «Configura Alfred» e nel riquadro «Voce di Alfred» di «Dati e collegamenti»). Tono = velocità e altezza (le sole regolazioni delle voci del Mac e del browser): 7 toni pronti (`TONI`, primo «Maggiordomo» = predefinito) più «Su misura» con due cursori; sul dispositivo in `localStorage` `alfred-tono`. Sul dispositivo: voci italiane del browser, scelta in `localStorage` `alfred-voce`. Se la pagina è aperta da Alfred.app (`?app=mac&voci=[[identificativo, nome], …]&voce=…&tono=<velocità>,<altezza>`, ricordati in `sessionStorage`): elenco delle voci dell'app, «Ascolta» e «Scegli» aprono `alfred-mac://voce?id=…&velocita=…&altezza=…` (con `&prova=1` solo ascolto).
  - `widget.html`, `widget.css`, `js/widget.js`: widget della giornata (stesso accesso della pagina), una colonna fino a 700 punti, due oltre; misure piccola/media/grande con − e +; misura e posizione in `localStorage`.
  - `js/archivio.js`: unico accesso a Supabase, copia dei dati in memoria, esportazione e ripristino.
  - `js/google.js`: chiamate alla funzione riservata. La pagina non parla mai con Google.
  - `js/viste/`: una pagina per file (`progetto`, `attivita`, `matrice`, `calendario`, `altre`). Il calendario ha viste giorno, settimana e mese; gli eventi Google si rileggono ogni due minuti circa a pagina aperta; i calendari nascosti dalla legenda sono ricordati sul dispositivo. Il colore del progetto si sceglie dal pallino (`sceltaColore` in `ui.js`). La pagina del progetto è una tela a 12 colonne: ogni blocco ha larghezza e altezza salvate (`schede.larghezza/altezza`, `progetti.disposizione` per i riquadri fissi); le schede hanno `tipo` `scheda` o `nota`.
  - `lib/supabase.js`: libreria Supabase copiata in locale (versione 2.119.0).
- `finanze/leggi_fogli.py`: legge i fogli «Flusso di cassa <anno>.xlsx» (cartella passata come argomento), fa i conti e con `--invia` sostituisce i movimenti degli anni letti nell'archivio (chiave di servizio da `.env.segreti`; `--utente-prova` per le prove). Lo lancia il comando `/finanze` (in `~/.claude/skills/finanze/`, fuori da questo archivio), che poi scrive il rapporto. I movimenti nascono solo dai fogli: la pagina non li modifica.
- `supabase/migrations/`: struttura dei dati e regole di sicurezza sulle righe.
- `supabase/functions/calendario/`: unica funzione riservata; è il solo punto che contatta Google Calendar.
- `avviso/avviso_pausa.gs`: script dell'avviso di pausa, installato a mano dall'utilizzatore su script.google.com. Riceve il segnale dall'azione `segnale` della funzione riservata (indirizzo nel segreto `AVVISO_PAUSA_URL`).
- `app-mac/Alfred.swift` e `app-mac/crea_app.sh` (lanciare con `zsh`): creano sulla scrivania `Alfred.app` e `Alfred Widget.app`. Alfred.app apre la pagina in Chrome (che mostra la schermata principale) e a OGNI apertura saluta con una voce italiana del Mac (`AVSpeechSynthesizer`) e INSIEME suona 30 secondi di musica: alla prima della giornata (segno in `~/Library/Application Support/Alfred/ultima-accoglienza`, scritto solo quando saluta davvero) la frase della fascia, alle successive «Ben trovato Signore, a sua disposizione per raggiungere gli obiettivi.» (`FRASE_RITORNO`, anche in `js/riepilogo.js`); doppio clic mentre suona = si ricomincia; la musica è bassa (volume 0,3) finché la voce parla e poi piena (la voce è già al massimo: si abbassa la musica): 6–19 «Back in Black», 19–22 Chopin, dopo le 22 nulla. La voce scelta sta in `~/Library/Application Support/Alfred/voce` (identificativo), il tono in `…/Alfred/tono` («velocità,altezza», predefinito 0.94,0.95); senza scelta: Luca, Federica, Alice, Reed nell'ordine. Riceve la scelta dalla pagina con l'indirizzo `alfred-mac://voce?id=…`. Le voci Siri non sono usabili da un'app non firmata da Apple. Prove: `ALFRED_PROVA=1` (dice cosa farebbe), `ALFRED_MUTO=1`, `ALFRED_CARTELLA`, `ALFRED_DURATA`, `ALFRED_NON_APRIRE=1`; nell'indirizzo `&muto=1`. I brani stanno nella cartella privata `../accoglienza/` (fuori da questo archivio, mai su GitHub: uno è protetto da diritti) e vengono copiati nell'app. Le frasi del saluto sono anche in `js/riepilogo.js`: cambiarle in entrambi.
- `supabase/config.toml`: impostazioni di accesso (indirizzi ammessi, iscrizioni disattivate).
- `prove/`: prove automatiche. I risultati (immagini, copia di prova) vanno in `prove/risultati/`, escluso dal versionamento.
- `.env.segreti`: chiavi locali, escluso dal versionamento. Non stamparne mai il contenuto.

## Regole che non si toccano senza una decisione dell'utilizzatore

- Si scrive solo sul calendario creato dalla funzione (`Alfred prova`). L'identificativo del calendario non arriva mai dalla pagina.
- Degli altri calendari si leggono gli eventi (titolo, orari, luogo, collegamento; azione `eventi`) solo per mostrarli nel calendario: non si salvano nell'archivio e non si modificano. Per le proposte di blocco si usano gli orari occupati (`freeBusy`). Decisione dell'utilizzatore del 29 novembre 2026; prima si leggevano solo gli orari occupati.
- Orario e durata dei blocchi: fa fede Google. Aree, schede, attività, stato e tempo effettivo: fa fede l'archivio.
- La fine di un blocco non completa l'attività. Il tempo effettivo esiste solo se confermato a mano. Nessuno zero al posto di un dato mancante.
- Stato di esecuzione (`attivita.stato`) e pianificazione (ricavata dai blocchi in `stato.js`) restano separati. «Da pianificare» è una vista, non una cancellazione.
- Nessuna sovrascrittura silenziosa: uno spostamento da Alfred usa `If-Match`; in caso di conflitto si recepisce Google e si avvisa.
- Nessun segreto nel codice o nei messaggi. Nessun dato reale nelle prove: utente di prova separato, eliminato a fine prova.
- Finanze: nessun calcolo di imposte e nessuna aliquota ipotizzata (la percentuale di accantonamento la scrive l'utilizzatore); ricorrenze e righe «Previsto» sono previsioni, mai sommate all'effettivo; nessun pagamento o investimento automatico; i testi sugli autori riassumono metodi pubblicati, senza citazioni, e dichiarano le divergenze.
- Conti, nomi di banche, importi e gestioni dell'utilizzatore stanno solo nell'archivio e nella cartella superiore (`strumenti_finanze/`, `rapporti_finanze/`), mai in questo codice.
- Niente AI dentro la pagina, Telegram o agenti che girano da soli: sono evoluzioni future, da non costruire senza incarico. L'unico agente è il comando `/finanze`, che parte a richiesta in Claude Code.

## Comandi

```
npm run prove                      # regole di calcolo
npm run pagina                     # pagina in locale su http://127.0.0.1:8765/ (prove/servi_pagina.py: coda di connessioni lunga, prima la pagina a volte restava su «Avvio…»)
node prove/pagina.prova.mjs        # prove nel browser (serve la pagina in locale, oppure ALFRED_PAGINA=<indirizzo>); la prova 14 usa python3 con openpyxl; le prove 15 e 16 usano una funzione «calendario» finta (`funzioneFinta` in attrezzi.mjs); la prova 17 usa voci finte e registra gli indirizzi `alfred-mac://` invece di aprirli; `apriPagina` con una sessione e senza percorso apre `#/progetto` (niente schermata principale), salvo `conPrincipale: true`
node prove/google.prova.mjs fase1  # prove con Google reale; poi spostamento a mano in Google e `fase2` (che ripulisce)
supabase db push --linked          # applica nuove migrazioni
supabase functions deploy calendario --use-api   # pubblica la funzione (Docker non è installato)
supabase config push               # applica supabase/config.toml (prima esportare GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET da .env.segreti)
```

Limiti dell'ambiente: Docker e Deno non sono installati, quindi la funzione non si prova in locale. L'interfaccia Supabase è alla versione 2.122.

## Salvataggi

Salvataggi piccoli e descritti in italiano. Prima di ogni invio controllare che non entrino segreti o dati personali: l'archivio su GitHub è pubblico.

A fine incremento aggiornare `manutenzione_alfred.md`, `installazione_alfred.md`, `sicurezza_alfred.md` e, nella cartella superiore, `stato_progetto_alfred.md`, descrivendo solo ciò che esiste.
