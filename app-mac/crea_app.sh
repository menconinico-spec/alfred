#!/bin/zsh
# Crea sulla scrivania «Alfred.app» (Alfred in una finestra propria di Chrome, con il saluto)
# e «Alfred Widget.app» (il widget della giornata, ridimensionabile).
# Uso: zsh app-mac/crea_app.sh [immagine quadrata .png per l'icona]
#
# Alfred.app è il programma app-mac/Alfred.swift (serve swiftc degli strumenti di sviluppo di Apple):
# a ogni apertura saluta con la voce registrata con ElevenLabs (o, se manca un file, con una voce italiana del Mac)
# mentre suonano 30 secondi di musica (bassa sotto la voce):
# la prima della giornata con il saluto della fascia, le altre con «Ben trovato Signore…»
# (buongiorno 6–14, buon pomeriggio 14–19 con il brano del mattino, buonasera 19–22 con il brano della sera, dalle 22 alle 6 nulla). Riceve la scelta di voce e tono
# dalla pagina con l'indirizzo alfred-mac://voce?id=<identificativo>&velocita=<v>&altezza=<a> (con &prova=1 li fa solo ascoltare).
# I brani NON sono in questo archivio pubblico: stanno nella cartella privata `../../accoglienza/` e vengono copiati nell'app.
set -e
QUI="${0:A:h}"
IMMAGINE="${1:-$QUI/../web/icone/alfred-logo-1024.png}"
MUSICA="$QUI/../../accoglienza"
INDIRIZZO="https://menconinico-spec.github.io/alfred/"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

icona() { # $1 = cartella Resources
  local TMP="$(mktemp -d)/Alfred.iconset"; mkdir -p "$TMP"
  for m in 16 32 128 256 512; do
    sips -z $m $m "$IMMAGINE" --out "$TMP/icon_${m}x${m}.png" >/dev/null
    local d=$((m * 2)); sips -z $d $d "$IMMAGINE" --out "$TMP/icon_${m}x${m}@2x.png" >/dev/null
  done
  iconutil -c icns "$TMP" -o "$1/Alfred.icns"
}

# ---------- Alfred.app ----------
# Prima si compila: se non riesce, l'app sulla scrivania resta com'era.
PROGRAMMA="$(mktemp -d)/Alfred"
swiftc -O -o "$PROGRAMMA" "$QUI/Alfred.swift"
APP="$HOME/Desktop/Alfred.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
R="$APP/Contents/Resources"
mv "$PROGRAMMA" "$APP/Contents/MacOS/Alfred"
if [[ -f "$MUSICA/4 - ACDC  Back In Black.mp3" ]]; then cp "$MUSICA/4 - ACDC  Back In Black.mp3" "$R/mattina.mp3"; else echo "Attenzione: manca il brano del mattino in $MUSICA"; fi
if [[ -f "$MUSICA/sera - Chopin Notturno op9 n2.mp3" ]]; then cp "$MUSICA/sera - Chopin Notturno op9 n2.mp3" "$R/sera.mp3"; else echo "Attenzione: manca il brano della sera in $MUSICA"; fi
# Voce registrata con ElevenLabs (frasi fisse): senza un file, per quella frase parla la voce del Mac.
for coppia in "Buongiorno.mp3:buongiorno.mp3" "Buon pomeriggio.mp3:buon-pomeriggio.mp3" "Buonasera.mp3:buonasera.mp3" "Ben trovato.mp3:ben-trovato.mp3"; do
  da="${coppia%%:*}"; a="${coppia##*:}"
  if [[ -f "$MUSICA/$da" ]]; then cp "$MUSICA/$da" "$R/$a"; else echo "Attenzione: manca la voce registrata «$da» in $MUSICA (si userà la voce del Mac)"; fi
done
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Alfred</string>
  <key>CFBundleDisplayName</key><string>Alfred</string>
  <key>CFBundleIdentifier</key><string>it.alfred.gestionale.avvio</string>
  <key>CFBundleExecutable</key><string>Alfred</string>
  <key>CFBundleIconFile</key><string>Alfred</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>3</string>
  <key>NSPrincipalClass</key><string>NSApplication</string>
  <key>LSUIElement</key><true/>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>Scelta della voce di Alfred</string>
    <key>CFBundleURLSchemes</key><array><string>alfred-mac</string></array>
  </dict></array>
</dict></plist>
PLIST
icona "$R"
codesign --force --sign - "$APP" >/dev/null 2>&1 || true
touch "$APP"
"$LSREGISTER" -f "$APP" >/dev/null 2>&1 || true
echo "Creata: $APP"

# ---------- Alfred Widget.app ----------
WID="$HOME/Desktop/Alfred Widget.app"
rm -rf "$WID"
mkdir -p "$WID/Contents/MacOS" "$WID/Contents/Resources"
cat > "$WID/Contents/MacOS/AlfredWidget" <<AVVIO
#!/bin/zsh
# Apre il widget di Alfred in una finestra propria di Chrome (stesso profilo, quindi stesso accesso).
# Misura e posizione le ricorda il widget stesso.
exec open -na "Google Chrome" --args --app="${INDIRIZZO}widget.html"
AVVIO
chmod +x "$WID/Contents/MacOS/AlfredWidget"
cat > "$WID/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Alfred Widget</string>
  <key>CFBundleDisplayName</key><string>Alfred Widget</string>
  <key>CFBundleIdentifier</key><string>it.alfred.gestionale.widget</string>
  <key>CFBundleExecutable</key><string>AlfredWidget</string>
  <key>CFBundleIconFile</key><string>Alfred</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>2</string>
  <key>LSUIElement</key><true/>
</dict></plist>
PLIST
icona "$WID/Contents/Resources"
touch "$WID"
echo "Creata: $WID"
