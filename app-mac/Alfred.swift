// Alfred.app: apre Alfred in una finestra propria di Chrome e, alla prima apertura della giornata,
// saluta con una voce italiana del Mac mentre parte la musica (30 secondi): finché Alfred parla la musica resta bassa,
// poi sale al volume pieno (la voce del Mac è già al massimo: per sentirla si abbassa la musica).
// Fasce (ora di Roma): 6–12 e 12–19 brano del mattino, 19–22 brano della sera, dalle 22 alle 6 nulla.
// Le frasi sono le stesse di web/js/riepilogo.js: se si cambiano, cambiarle in entrambi.
//
// Scelta della voce: l'app passa alla pagina l'elenco delle sue voci italiane (?voci=[[identificativo, nome], …]&voce=…);
// la pagina apre alfred-mac://voce?id=<identificativo> e l'app salva la scelta (solo voci italiane installate) e la fa sentire;
// con &prova=1 la fa solo ascoltare, senza salvarla.
//
// Prove: ALFRED_PROVA=1 dice cosa farebbe e non fa nulla; ALFRED_MUTO=1 parla e suona a volume zero;
// ALFRED_CARTELLA=<cartella> usa un'altra cartella per i segni; ALFRED_DURATA=<secondi> accorcia la musica;
// ALFRED_NON_APRIRE=1 non apre Chrome. Nell'indirizzo della voce, &muto=1 la fa sentire a volume zero.
import AppKit
import AVFoundation

let INDIRIZZO = "https://menconinico-spec.github.io/alfred/"
let ambiente = ProcessInfo.processInfo.environment
let PROVA = ambiente["ALFRED_PROVA"] == "1"
let MUTO = ambiente["ALFRED_MUTO"] == "1"
let DURATA = Double(ambiente["ALFRED_DURATA"] ?? "") ?? 30
let CARTELLA = URL(fileURLWithPath: ambiente["ALFRED_CARTELLA"] ?? (NSHomeDirectory() + "/Library/Application Support/Alfred"))
let FILE_GIORNO = CARTELLA.appendingPathComponent("ultima-accoglienza")
let FILE_VOCE = CARTELLA.appendingPathComponent("voce")
let MUSICA_SOTTO_LA_VOCE: Float = 0.3   // circa 10 decibel sotto: la voce resta chiara sopra
let MUSICA_PIENA: Float = 1

func leggi(_ u: URL) -> String? {
  (try? String(contentsOf: u, encoding: .utf8))?.trimmingCharacters(in: .whitespacesAndNewlines)
}
func scrivi(_ testo: String, _ u: URL) {
  try? FileManager.default.createDirectory(at: CARTELLA, withIntermediateDirectories: true)
  try? testo.write(to: u, atomically: true, encoding: .utf8)
}

/** Giorno (AAAA-MM-GG) e ora nel fuso di Roma. */
func adessoRoma() -> (giorno: String, ora: Int) {
  var cal = Calendar(identifier: .gregorian)
  cal.timeZone = TimeZone(identifier: "Europe/Rome")!
  let c = cal.dateComponents([.year, .month, .day, .hour], from: Date())
  return (String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!), c.hour!)
}

func fascia(_ ora: Int) -> (frase: String?, brano: String?) {
  switch ora {
  case 6..<12: return ("Buongiorno Signore, oggi sarà una grande giornata! Come posso esserti utile?", "mattina.mp3")
  case 12..<19: return ("Buon pomeriggio Signore, oggi sarà una grande giornata! Come posso esserti utile?", "mattina.mp3")
  case 19..<22: return ("Buonasera Signore, rendiamo questa serata produttiva.", "sera.mp3")
  default: return (nil, nil)
  }
}

let italiane = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("it") }

/** Nome da mostrare. Le voci Siri si chiamano «Voce 1», «Voce 2»…: si usa il nome della persona preso dall'identificativo. */
func etichetta(_ v: AVSpeechSynthesisVoice) -> String {
  guard v.identifier.contains("siri") || v.name.hasPrefix("Voce") else { return v.name }
  let parti = v.identifier.split(whereSeparator: { ".-_".contains($0) })
  if let p = parti.first(where: { $0.first?.isUppercase == true && $0.count > 2 }) { return "\(p) (Siri)" }
  return v.name
}

/** Voci italiane da proporre: una per nome, la versione migliore (Siri, poi premium, migliorata, normale). */
let vociProposte: [AVSpeechSynthesisVoice] = {
  func rango(_ v: AVSpeechSynthesisVoice) -> Int {
    let i = v.identifier
    return i.contains("siri") ? 0 : i.contains("premium") ? 1 : i.contains("enhanced") ? 2 : i.contains("super-compact") ? 4 : 3
  }
  var viste = Set<String>()
  var scelte: [AVSpeechSynthesisVoice] = []
  for v in italiane.sorted(by: { rango($0) < rango($1) }) where viste.insert(etichetta(v)).inserted { scelte.append(v) }
  return scelte.sorted { etichetta($0) < etichetta($1) }
}()

/** Trova una voce dall'identificativo o dal nome (le scelte salvate prima del 7/12/2026 erano nomi). */
func voce(_ chiave: String) -> AVSpeechSynthesisVoice? {
  italiane.first(where: { $0.identifier == chiave }) ?? vociProposte.first(where: { $0.name == chiave || etichetta($0) == chiave })
}

/** Voce scelta dall'utilizzatore; altrimenti la migliore disponibile (Luca, la voce Siri, Federica, Alice, Reed…). */
func voceScelta() -> AVSpeechSynthesisVoice? {
  if let s = leggi(FILE_VOCE), let v = voce(s) { return v }
  for n in ["Luca", "Francesca (Siri)", "Federica", "Paola", "Alice", "Reed"] {
    if let v = vociProposte.first(where: { etichetta($0) == n }) { return v }
  }
  return vociProposte.first ?? AVSpeechSynthesisVoice(language: "it-IT")
}

final class Alfred: NSObject, NSApplicationDelegate, AVSpeechSynthesizerDelegate {
  var perIndirizzo = false
  let sintesi = AVSpeechSynthesizer()
  var lettore: AVAudioPlayer?
  var dopoLaVoce: (() -> Void)?
  var turno = 0
  var voceFinita = false
  var musicaFinita = false
  var inSfumatura = false

  func applicationWillFinishLaunching(_ n: Notification) {
    NSAppleEventManager.shared().setEventHandler(self, andSelector: #selector(indirizzo(_:risposta:)),
      forEventClass: AEEventClass(kInternetEventClass), andEventID: AEEventID(kAEGetURL))
  }

  func applicationDidFinishLaunching(_ n: Notification) {
    sintesi.delegate = self
    // Se l'app è stata aperta da un indirizzo alfred-mac://, l'evento arriva subito dopo l'avvio.
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { if !self.perIndirizzo { self.avvio() } }
  }

  @objc func indirizzo(_ evento: NSAppleEventDescriptor, risposta: NSAppleEventDescriptor) {
    perIndirizzo = true
    // Se stava suonando l'accoglienza, la musica si ferma: l'utilizzatore sta provando le voci.
    lettore?.stop()
    lettore = nil
    guard let testo = evento.paramDescriptor(forKeyword: keyDirectObject)?.stringValue,
          let c = URLComponents(string: testo), c.host == "voce" else { esci(); return }
    let q = { (n: String) in c.queryItems?.first(where: { $0.name == n })?.value }
    guard let chiave = q("id") ?? q("nome"), let v = voce(chiave) else { esci(); return }
    let prova = q("prova") == "1"
    if !prova { scrivi(v.identifier, FILE_VOCE) }
    let frase = prova ? "Buongiorno Signore, sono Alfred. Come posso esserti utile?" : "Perfetto Signore. Da ora in poi parlerò con questa voce."
    parla(frase, voce: v, muta: q("muto") == "1") { self.esci() }
  }

  func avvio() {
    let (giorno, ora) = adessoRoma()
    let primaDelGiorno = leggi(FILE_GIORNO) != giorno
    let f = fascia(ora)
    // La pagina riceve anche l'elenco delle voci dell'app, per la scelta in «Dati e collegamenti».
    var c = URLComponents(string: INDIRIZZO)!
    var q = [URLQueryItem(name: "app", value: "mac")]
    if primaDelGiorno { q.append(URLQueryItem(name: "accoglienza", value: "1")) }
    if let dati = try? JSONSerialization.data(withJSONObject: vociProposte.map { [$0.identifier, etichetta($0)] }),
       let elenco = String(data: dati, encoding: .utf8) { q.append(URLQueryItem(name: "voci", value: elenco)) }
    if let v = voceScelta() { q.append(URLQueryItem(name: "voce", value: v.identifier)) }
    c.queryItems = q
    let pagina = c.url!.absoluteString
    if PROVA {
      print("PROVA ora=\(ora) prima-del-giorno=\(primaDelGiorno) voce=\(voceScelta().map(etichetta) ?? "nessuna") brano=\(primaDelGiorno ? (f.brano ?? "nessuno") : "nessuno") frase=\(primaDelGiorno ? (f.frase ?? "nessuna") : "nessuna")")
      print("VOCI \(vociProposte.map(etichetta).joined(separator: ", "))")
      print("INDIRIZZO \(pagina)")
      exit(0)
    }
    if ambiente["ALFRED_NON_APRIRE"] != "1" {
      let p = Process()
      p.executableURL = URL(fileURLWithPath: "/usr/bin/open")
      p.arguments = ["-na", "Google Chrome", "--args", "--app=\(pagina)"]
      try? p.run()
    }
    guard primaDelGiorno else { esci(); return }
    scrivi(giorno, FILE_GIORNO)
    guard let frase = f.frase else { esci(); return }
    // Voce e musica partono insieme; l'app si chiude quando sono finite entrambe.
    musicaFinita = !(f.brano.map(suona) ?? false)
    parla(frase, voce: voceScelta(), muta: MUTO) {
      self.voceFinita = true
      if let l = self.lettore, !self.inSfumatura, !MUTO { l.setVolume(MUSICA_PIENA, fadeDuration: 1.5) }
      self.forseEsci()
    }
  }

  func parla(_ testo: String, voce: AVSpeechSynthesisVoice?, muta: Bool, poi: @escaping () -> Void) {
    turno += 1
    let questo = turno
    dopoLaVoce = nil
    if sintesi.isSpeaking { sintesi.stopSpeaking(at: .immediate) }
    dopoLaVoce = poi
    let u = AVSpeechUtterance(string: testo)
    u.voice = voce
    u.rate = 0.47
    u.pitchMultiplier = 0.95
    u.volume = muta ? 0 : 1
    sintesi.speak(u)
    // Rete di sicurezza: se la voce non segnala la fine, si prosegue comunque.
    DispatchQueue.main.asyncAfter(deadline: .now() + 25) { if self.turno == questo { self.fineVoce() } }
  }

  func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { fineVoce() }

  func fineVoce() {
    let f = dopoLaVoce
    dopoLaVoce = nil
    f?()
  }

  /** Fa partire il brano, basso finché Alfred parla. Falso se il brano manca. */
  func suona(_ nome: String) -> Bool {
    guard let u = Bundle.main.resourceURL?.appendingPathComponent(nome),
          let l = try? AVAudioPlayer(contentsOf: u) else { return false }
    lettore = l
    l.volume = MUTO ? 0 : MUSICA_SOTTO_LA_VOCE
    l.prepareToPlay()
    l.play()
    let sfumatura = min(4, DURATA / 3)
    DispatchQueue.main.asyncAfter(deadline: .now() + DURATA - sfumatura) {
      self.inSfumatura = true
      l.setVolume(0, fadeDuration: sfumatura)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + DURATA) {
      l.stop()
      self.musicaFinita = true
      self.forseEsci()
    }
    return true
  }

  func forseEsci() { if voceFinita && musicaFinita { esci() } }

  func esci() { NSApp.terminate(nil) }
}

let app = NSApplication.shared
let delegato = Alfred()
app.delegate = delegato
app.setActivationPolicy(.accessory)
app.run()
