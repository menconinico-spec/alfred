// Suona un brano per l'accoglienza di Alfred.app, dal Mac (nessun file va in rete).
// Uso: suona <file> [durata in secondi, 30] [secondi di voce, 0]
// Durante la voce la musica resta bassa, poi sale; negli ultimi 4 secondi sfuma.
// Con ALFRED_MUTO=1 suona a volume zero (serve solo alle prove).
import AVFoundation

let a = CommandLine.arguments
guard a.count >= 2, let lettore = try? AVAudioPlayer(contentsOf: URL(fileURLWithPath: a[1])) else { exit(2) }
let durata = a.count > 2 ? (Double(a[2]) ?? 30) : 30
let voce = a.count > 3 ? (Double(a[3]) ?? 0) : 0
let massimo: Float = ProcessInfo.processInfo.environment["ALFRED_MUTO"] == "1" ? 0 : 1
lettore.volume = voce > 0 ? massimo * 0.3 : massimo
lettore.prepareToPlay()
lettore.play()
if voce > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + voce) { lettore.setVolume(massimo, fadeDuration: 1.5) } }
DispatchQueue.main.asyncAfter(deadline: .now() + max(0, durata - 4)) { lettore.setVolume(0, fadeDuration: 4) }
DispatchQueue.main.asyncAfter(deadline: .now() + durata) { lettore.stop(); exit(0) }
RunLoop.main.run()
