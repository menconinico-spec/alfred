# Manutenzione di Alfred

Aggiornato: 8 dicembre 2026.

## Da cosa dipende

| Cosa | Uso | Costo |
|---|---|---|
| Supabase, piano gratuito | Archivio, accesso, funzione riservata | 0 € |
| GitHub Pages | Pubblicazione della pagina | 0 € |
| Google Calendar API | Orari occupati e blocchi | 0 € |
| Libreria Supabase 2.119.0 | Copiata in `web/lib/`, non si aggiorna da sola | 0 € |
| Google Apps Script | Avviso di pausa (script nell'account dell'utilizzatore) | 0 € |
| puppeteer-core | Solo per le prove, sul Mac | 0 € |

Nessun piano a pagamento attivo. Nessuna carta di pagamento inserita.

## Limiti del piano gratuito da tenere d'occhio

- Supabase mette in pausa un progetto dopo 7 giorni senza attività. Un progetto in pausa si riattiva dal pannello Supabase.
- **Avviso di pausa, attivo dal 12 novembre 2026.** A ogni apertura riuscita (al massimo ogni sei ore per dispositivo) la pagina chiede alla funzione riservata di mandare un segnale a uno script nell'account Google dell'utilizzatore («Alfred avviso pausa», su script.google.com). Ogni mattina alle 8 lo script controlla: se l'ultimo segnale ha cinque giorni o più, manda una sola email all'utilizzatore con oggetto «ATTENZIONE: promemoria scadenza». Il codice dello script è in `avviso/avviso_pausa.gs`. Provato: il segnale arriva e l'ora registrata si aggiorna; l'email di prova è stata eseguita dall'utilizzatore. Non provato: l'email vera al quinto giorno.
- Il piano gratuito consente due progetti attivi: sono occupati entrambi (Contatick e alfred).
- Nessuna copia automatica dei dati: vale solo l'esportazione manuale.

## Come si allinea con Google

- All'apertura della pagina, al ritorno sulla pagina dopo più di cinque minuti, e con «Aggiorna da Google».
- Pagina del calendario aperta e in primo piano: gli eventi di tutti i calendari si rileggono ogni due minuti circa, i blocchi di Alfred ogni sei minuti circa. Non è «in tempo reale»: una modifica fatta in Google compare entro un paio di minuti.
- A pagina chiusa non succede nulla: uno spostamento fatto in Google si vede alla prossima apertura.
- Ultimo allineamento riuscito e ultimo errore sono in alto in ogni pagina e in «Dati e collegamenti».

## Problemi noti e limiti

- **L'autorizzazione di Google scade ogni 7 giorni.** L'app Google resta in stato «Test» per decisione dell'utilizzatore (22 novembre 2026, confermata il 29 novembre). Alla scadenza Alfred mostra che Google va ricollegato: «Dati e collegamenti» → «Ricollega Google» (non «Aggiorna da Google»).
- Calendario: per vedere i titoli degli eventi serve aver ricollegato Google dopo il 29 novembre 2026 (permesso di lettura degli eventi). Senza, la pagina mostra gli orari occupati in grigio e il pulsante «Ricollega Google».
- Calendario: cambiare il colore di un progetto ricolora in Google i suoi blocchi già scritti; gli eventi degli altri calendari hanno il colore del loro calendario in Google (o quello scelto per il singolo evento).
- Uno dei 9 calendari dell'account non restituisce gli orari occupati: è «Festività in Italia», un calendario di sola consultazione di Google (accertato l'11 novembre 2026 con l'azione `calendari_non_letti` della funzione). Non contiene impegni: nessun effetto sulle proposte, che però non evitano i giorni festivi.
- Proposta, scrittura, allineamento e spostamento sono provati con Google reale. Non provati con Google reale: blocco rimosso in Google, blocco trasformato in giornata intera, conferma di fine su un blocco davvero terminato (provata solo con un blocco inserito nell'archivio).
- La prova nel browser `pagina.prova.mjs` a volte si interrompe all'avvio per un'attesa scaduta (due volte su una decina di esecuzioni); rieseguita, riesce. Causa non accertata: la prova ora stampa cosa mostra la pagina quando succede.
- Le fasce orarie per le proposte sono scritte in `web/js/proposta.js`: per cambiarle va modificato quel file.
- Pagina del progetto: i blocchi si ridimensionano solo dal Mac; su iPhone stanno in colonna a misura automatica. I blocchi non si incastrano da soli: fra blocchi di altezza diversa possono restare spazi vuoti.
- Abitudini: non hanno promemoria né notifiche (arriveranno con Telegram). Le abitudini sciolte non compaiono nel calendario e si ordinano per momento della giornata; quelle dentro una scheda si ordinano con le frecce ↑↓ della scheda. Le quantità si scrivono con + e −, oppure toccando il numero.
- Macro obiettivi: il valore di un obiettivo «numero» (per esempio i km) si aggiorna a mano dalla sua scheda. Con «percentuale» la scadenza è obbligatoria: è il periodo su cui si conta; oggi e la settimana in corso non abbassano la percentuale finché non sono finiti; le spunte in più in una settimana non contano. Un traguardo raggiunto resta raggiunto anche se poi la serie si interrompe («Riapri» lo toglie). Oltre 5 macro obiettivi attivi Alfred avvisa ma non blocca. Nella schermata principale se ne vedono al massimo 5 (gli altri con «+N altri»). Animazione e complimenti a voce al raggiungimento arrivano con titoli e livelli (passo 3): per ora compare solo un avviso scritto con il premio.
- Schede delle abitudini (routine): un'abitudine sta in una sola scheda. Una scheda con inizio, fine e giorni diventa un evento che si ripete in «Alfred prova» (giallo) e compare anche nel calendario di Alfred. Le routine NON contano come orari occupati per le proposte dei blocchi. Una modifica fatta direttamente in Google all'evento della routine si scopre solo alla scrittura successiva da Alfred: allora Alfred chiede se riscriverla. Se l'evento viene cancellato in Google, alla rilettura la scheda resta senza evento (si riscrive con «Scrivi in Google Calendar»). Senza Google collegato la routine si vede solo nel calendario di Alfred. Durata dell'obiettivo: 90 giorni se non si cambia, qualsiasi numero da 1 a 3650.
- Titoli: si calcolano sulla durata di ogni abitudine (90 giorni se non cambiata), quindi all'inizio salgono piano. Un titolo raggiunto resta anche se poi si tolgono spunte. La festa a tutto schermo si chiude con un tocco o da sola dopo 12 secondi; se salgono più titoli insieme si festeggia il più importante e gli altri si leggono nella pagina Abitudini. Complimenti a voce solo se i file `Complimento 1.mp3` … `Complimento 10.mp3` sono in `accoglienza/` e caricati con `node voci/carica_voci.mjs`.
- Pomodoro: il conto si basa sull'ora di inizio salvata, quindi resta giusto anche chiudendo la pagina; ma voce e rintocco suonano solo con Alfred aperto (su iPhone con l'app in primo piano). Se la pausa finisce mentre Alfred è chiuso, la sequenza aspetta «Continua la sequenza». Un pomodoro interrotto non conta. Per i titoli di Produttività conta il tempo di concentrazione: ogni 30 minuti un pomodoro. Il pomodoro non è collegato a un'attività e non aggiunge tempo effettivo.
- Frasi del giorno: le frasi di base stanno nel codice (`web/frasi/*.json`, controllate da `npm run prove`); quelle scritte dall'utilizzatore solo nell'archivio. La frase di oggi per ogni tema è fissata in `frasi_del_giorno` alla prima apertura del giorno. Se un file di frasi non si carica (senza rete), escono solo le frasi proprie. I versetti sono traduzioni fedeli, non il testo di un'edizione precisa della Bibbia. Il rimprovero guarda gli ultimi 7 giorni (oggi escluso) di tutte le abitudini non archiviate: senza abitudini non compare.
- Storico dell'anno: si apre toccando la casella «Storico dell'anno» nel riquadro Titoli (a destra di Produttività); a ogni apertura della pagina riparte chiuso. Si calcola dai dati già salvati, senza tabelle nuove. Le abitudini archiviate non entrano (l'archivio non sa da quando lo sono). Le abitudini «a volte a settimana» colorano un giorno solo quando sono fatte e non lo abbassano mai; nel rispetto dei mesi contano come nei macro obiettivi (le spunte in più della settimana no; oggi e la settimana in corso non abbassano). Una settimana a cavallo di due mesi viene divisa in proporzione ai giorni. Gli anni si sfogliano dal primo inizio di un'abitudine all'anno in corso. Le ore di pomodoro compaiono solo con «Tutte le abitudini» o «Tema: Produttività». Sull'iPhone la mappa scorre di lato e parte dai mesi più recenti.
- Macro obiettivi nella pagina Abitudini: tutti su una riga; con tanti obiettivi la riga scorre di lato (sul Mac con il trackpad o la rotella tenendo premuto Maiuscole, sull'iPhone col dito).
- Barra laterale: il pulsante ««» in alto la nasconde, «»» la riapre; la scelta resta sul dispositivo anche chiudendo Alfred. Solo sul Mac.
- Automazione delle frasi (dall'8 dicembre 2026, 5 lotti): ogni giorno alle 10 `~/Library/Application Support/Alfred/frasi_quotidiane/avvia.sh` chiede a Claude fino a 100 frasi nuove per tema e le salva solo se le prove riescono. Il diario di ogni giorno è nella sua cartella `registro/`. Lavora su una sua copia del codice: questa cartella resta indietro, quindi prima di lavorarci `git pull`. Se il Mac è spento alle 10, parte alla riaccensione; se un giorno fallisce non conta e riprova il giorno dopo; dopo 5 lotti, o dopo il 20 dicembre, si spegne da sola. Usa l'abbonamento Claude dell'utilizzatore (nessuna spesa in più).
- Voce registrata (saluti, complimenti, pomodoro): per aggiungere o cambiare un file, metterlo in `accoglienza/` con il nome giusto e lanciare `node voci/carica_voci.mjs` (per i saluti di Alfred.app anche `zsh app-mac/crea_app.sh`).
- Se Alfred resta su «Avvio…»: dopo 15 secondi compare il motivo e il pulsante «Ricarica da capo». Se non basta, chiudere l'app dal selettore delle app dell'iPhone e riaprirla.
- Su iPhone le attività non si trascinano: si spostano dal campo «Posizione» dentro l'attività. Le schede si spostano con le frecce.
- Eliminare un'attività che ha blocchi in calendario lascia gli eventi in Google senza attività collegata: la pagina avvisa prima.
- Un blocco trasformato in Google in evento di giornata intera viene solo segnalato.
- Segnare un'attività come completata non toglie i suoi blocchi futuri dal calendario.
- Senza rete la pagina si apre ma non salva: non c'è una coda di modifiche da inviare dopo.
- Riepilogo del giorno: compare nella schermata principale e nel widget, non arriva come messaggio (Telegram non è costruito). Le percentuali contano i blocchi in calendario: un'attività senza blocco non entra nella percentuale; un blocco finito e non confermato conta nel totale ma non tra i fatti.
- Schermata principale: a ogni apertura senza una pagina nell'indirizzo (Alfred.app, icona del telefono, segnalibro); con un indirizzo che porta a una pagina (`#/calendario`…) si va diretti lì. Si riapre toccando «Alfred» nella barra laterale. Saluto a voce e musica: solo da Alfred.app, a ogni apertura (la prima della giornata con buongiorno/buon pomeriggio/buonasera, le altre con «Ben trovato Signore…»; segno della prima in `~/Library/Application Support/Alfred/ultima-accoglienza`: per risentire il buongiorno cancellarlo e riaprire Alfred.app). Dalle 22 alle 6 Alfred.app resta in silenzio. Se l'animazione pesa su un computer lento: «Configura Alfred» → Animazioni → «Ridotte»; il disegno sta tutto in `js/viste/cervello.js` (460 neuroni: si può abbassare il numero in `forma(460)`).
- Fuori da Alfred.app (iPhone, browser): voce del dispositivo solo toccando «▶ Ascolta Alfred», nessuna musica. Le frasi stanno in due posti: `js/riepilogo.js` e `app-mac/Alfred.swift` (se si cambiano, cambiarle in entrambi e ricreare l'app con `zsh app-mac/crea_app.sh`).
- Voce di Alfred.app: dall'8 dicembre 2026 sono i 4 file registrati con ElevenLabs nella cartella `accoglienza/` (Buongiorno 6–14, Buon pomeriggio 14–19, Buonasera 19–22, Ben trovato dalla seconda apertura). Per cambiare una frase: rigenerarla su ElevenLabs, salvarla in `accoglienza/` con lo stesso nome, ricreare l'app con `zsh app-mac/crea_app.sh`. La frase scritta nella pagina resta quella di `js/riepilogo.js` (le registrazioni hanno piccole rifiniture). Se un file manca, per quella frase parla la voce del Mac scelta qui sotto.
- Voce e tono (voce del Mac, ora solo di riserva in Alfred.app; sull'iPhone e nel browser resta la voce del dispositivo): si scelgono da «Configura Alfred» (pulsante in basso a sinistra della schermata principale) o da «Dati e collegamenti» → «Voce di Alfred». Il tono regola solo velocità e altezza della voce: le voci del Mac non hanno altre regolazioni (niente emozioni o accenti). Sul Mac, con la pagina aperta da Alfred.app, la scelta vale per il saluto dell'app; altrove vale solo per quel dispositivo. Ogni «Ascolta» o «Scegli» per l'app fa chiedere a Chrome il permesso di aprire Alfred.app. Le voci migliori (Luca, Federica) vanno scaricate dalle impostazioni del Mac o dell'iPhone; le voci Siri non sono disponibili per Alfred.app. Le voci di serie del Mac (Eddy, Reed, Rocko…) suonano un po' meccaniche.
- Musica: parte insieme alla voce, bassa finché Alfred parla (`MUSICA_SOTTO_LA_VOCE` in `app-mac/Alfred.swift`, ora 0,3), poi sale al volume pieno in un secondo e mezzo; dura 30 secondi in tutto. La voce del Mac è già al massimo: se non si sente, abbassare quel numero e ricreare l'app. Il brano del mattino è «Back in Black»: per cambiarlo, mettere il file nella cartella privata `accoglienza/`, correggere il nome in `app-mac/crea_app.sh` e ricreare l'app.
- Widget: si aggiorna da solo (eventi ogni 2 minuti, dati ogni 5); la spunta delle abitudini funziona anche da lì; per tutto il resto il pulsante ↗ apre Alfred. Su iPhone non c'è ancora un widget (previsto con l'app Scriptable).
- Finanze: i movimenti arrivano solo dai fogli Excel e solo quando si lancia `/finanze` in Claude Code sul Mac; dalla pagina e da iPhone si guardano ma non si aggiornano. Se la lettura si interrompe a metà, rilanciarla rimette tutto a posto.
- Finanze: un foglio salvato con Numbers (file `.numbers`) non viene letto: va esportato in Excel con lo stesso nome. Il programma lo segnala fra gli avvisi.
- Finanze: Alfred non è collegato alle banche. Saldi dei conti, residui e tassi dei debiti sono scritti a mano; dove mancano resta «non indicato». Non calcola imposte.
- Finanze: le ricorrenze sono solo mensili o annuali. Gli obiettivi sulle entrate usano la media degli ultimi tre mesi conclusi letti dai fogli.
- Finanze: l'apertura dei fogli con Microsoft Excel non è stata provata (sul Mac c'è solo Numbers).

## Controlli periodici

- Ogni settimana: esportare una copia dei dati.
- Dopo ogni modifica al codice: `npm run prove` e `node prove/pagina.prova.mjs`.
- Dopo modifiche alla funzione `calendario`: `node prove/google.prova.mjs fase1`, spostare a mano in Google Calendar il blocco di prova, poi `fase2` (toglie da sé i dati di prova); poi `node prove/routine.prova.mjs` (routine, ripulisce da sé).
- Una volta al mese: `/finanze` in Claude Code, dopo aver fatto compilare i fogli.
- Ogni tanto: aggiornare l'interfaccia Supabase (installata 2.122, disponibile 3.1).

## Registro delle manutenzioni

- 8 dicembre 2026 (notte, 3): storico dell'anno delle abitudini (casella nascosta nel riquadro Titoli, mappa a quadretti, filtro, mesi, serie migliori, traguardi); macro obiettivi su una sola riga; barra laterale che si nasconde. Nessuna tabella nuova.
- 8 dicembre 2026 (notte, 2): frasi del giorno (5 temi, 30 per tema all'inizio), preferite, frasi proprie, rimproveri; file «Ripartenza del tempo» dal secondo pomodoro della sequenza; automazione delle frasi per 5 giorni. Nuove tabelle `frasi_mie`, `frasi_preferite`, `frasi_del_giorno`.
- 8 dicembre 2026 (notte): titoli e livelli delle abitudini con festa e complimenti; pomodoro in Gestione del tempo; voce registrata nella pagina dallo spazio privato `voci`. Nuove tabelle `titoli_raggiunti`, `pomodori`, `pomodoro_impostazioni`.
- 8 dicembre 2026 (sera, 2): Alfred.app saluta con la voce registrata con ElevenLabs; fasce del saluto cambiate (buongiorno fino alle 14, buon pomeriggio 14–19), anche nella pagina.
- 8 dicembre 2026 (sera): schede delle abitudini (routine) con tema, trigger, orario, giorni e sequenza ordinabile; abitudini con tema, trigger, orari, durata dell'obiettivo (90 giorni se non cambiata) e premio; routine scritte come eventi che si ripetono in «Alfred prova» e mostrate nel calendario di Alfred. Nuova tabella `abitudini_schede`, nuove colonne in `abitudini`, azioni `scrivi_scheda` e `togli_scheda` della funzione.
- 8 dicembre 2026 (pomeriggio): l'utilizzatore segnala Alfred fermo su «Avvio…» sull'iPhone dopo l'aggiornamento. La pagina pubblicata, aperta come iPhone dal Mac con l'utente di prova, partiva senza errori; causa probabile: file vecchi e nuovi mescolati (GitHub Pages li fa conservare 10 minuti). Rimedi: `sw.js` chiede sempre se un file è cambiato; salvagente dell'avvio con il motivo e «Ricarica da capo»; i macro obiettivi non bloccano la schermata se un file è rimasto vecchio.
- 8 dicembre 2026: macro obiettivi delle abitudini (riquadro in cima alla pagina Abitudini, fascia sotto il saluto nella schermata principale, quattro modi di misura, scadenza, premio, avviso oltre 5); nuova tabella `macro_obiettivi`.
- 7 dicembre 2026 (notte): in «Gestione del tempo» il nome del progetto è staccato dal pallino colorato.
- 7 dicembre 2026 (sera): saluto con voce e musica a ogni apertura di Alfred.app («Ben trovato Signore…» dalla seconda); cervello più veloce con scariche, fulmini ed elettroni, che si accende col puntatore sopra; pulsante «Configura Alfred» con 7 toni di voce più uno su misura e animazioni piene/ridotte; aspetto nero e oro per tutta l'app e il widget. Animazioni piene anche con «Riduci movimento» del sistema (attivo sul Mac dell'utilizzatore: prima il cervello girava piano per questo).
- 7 dicembre 2026 (pomeriggio, 2): nuova schermata principale (proposta C, cervello a rete neurale con anelli, con le cartelle 3D della proposta A) al posto dell'accoglienza; compare a ogni apertura; carattere Rajdhani nella pagina.
- 7 dicembre 2026 (pomeriggio): su richiesta dell'utilizzatore «Back in Black» parte insieme alla voce, bassa finché Alfred parla, poi piena.
- 7 dicembre 2026: voce del saluto in italiano (prima Alfred.app usava per errore una voce inglese) e scelta della voce da «Dati e collegamenti»; la musica parte dopo la voce; brano del mattino «Back in Black» al posto di «Rocky II», che aveva una parte parlata; Alfred.app riscritta in un solo programma (`app-mac/Alfred.swift`); server locale delle prove con coda più lunga (fine delle interruzioni all'avvio delle prove).

- 29 novembre 2026 (sera): accoglienza stile Jarvis con riepilogo del giorno (attività di oggi per priorità, rimaste indietro, completamento del giorno e della settimana, impegni in calendario, abitudini); voce e musica suonate da Alfred.app dal Mac; widget della giornata con tre misure e `Alfred Widget.app`.

- 29 novembre 2026: calendario completo (viste giorno, settimana, mese; eventi di tutti i calendari con titolo, letti e mai salvati; legenda per nascondere i calendari; eventi sovrapposti affiancati; linea dell'ora attuale); colore del progetto scelto dal pallino, con ricolorazione dei blocchi già in Google; nuovo permesso Google di lettura degli eventi.

- 14 novembre 2026: strumento Finanze (panoramica dei fogli, conti, ricorrenti, debiti, obiettivi, percorso a tappe), programma di lettura dei fogli, comando `/finanze`; lettura dell'archivio a blocchi di mille righe.
- 11 novembre 2026: prima installazione (struttura dei dati, funzione riservata, pagina, pubblicazione).
- 12 novembre 2026: tracker delle abitudini (giorni precisi o volte a settimana, spunta o quantità, serie, calendario del mese); nuovo logo su pagina, iPhone e pulsante della scrivania.
- 12 novembre 2026: pagina del progetto modificabile (blocchi ridimensionabili, note libere), creazione ed eliminazione di progetti, nuove aree Itinerun, Vivi Biohacking e BNI, avviso di pausa attivato, pulsante «Alfred» sulla scrivania, pagina delle norme sulla privacy.
- 11 novembre 2026: credenziali Google caricate, accesso con Google attivato, creato il calendario «Alfred prova», prove con Google reale riuscite. Dati di prova tolti: il calendario è vuoto.
