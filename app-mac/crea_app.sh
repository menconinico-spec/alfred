#!/bin/zsh
# Crea sulla scrivania «Alfred.app» (Alfred in una finestra propria di Chrome, con l'accoglienza)
# e «Alfred Widget.app» (il widget della giornata, ridimensionabile).
# Uso: zsh app-mac/crea_app.sh [immagine quadrata .png per l'icona]
#
# Accoglienza: alla prima apertura della giornata Alfred.app saluta con la voce del Mac e suona 30 secondi di musica:
# dalle 6 alle 19 il brano «Rocky», dalle 19 alle 22 musica classica, dopo le 22 nulla.
# I brani NON sono in questo archivio pubblico: stanno nella cartella privata `../../accoglienza/` e vengono copiati nell'app.
set -e
QUI="${0:A:h}"
IMMAGINE="${1:-$QUI/../web/icone/alfred-logo-1024.png}"
MUSICA="$QUI/../../accoglienza"
INDIRIZZO="https://menconinico-spec.github.io/alfred/"
VOCE="${ALFRED_VOCE:-Reed}"

icona() { # $1 = cartella Resources
  local TMP="$(mktemp -d)/Alfred.iconset"; mkdir -p "$TMP"
  for m in 16 32 128 256 512; do
    sips -z $m $m "$IMMAGINE" --out "$TMP/icon_${m}x${m}.png" >/dev/null
    local d=$((m * 2)); sips -z $d $d "$IMMAGINE" --out "$TMP/icon_${m}x${m}@2x.png" >/dev/null
  done
  iconutil -c icns "$TMP" -o "$1/Alfred.icns"
}

scheda() { # $1 = nome visibile, $2 = eseguibile, $3 = identificativo
  cat <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>$1</string>
  <key>CFBundleDisplayName</key><string>$1</string>
  <key>CFBundleIdentifier</key><string>$3</string>
  <key>CFBundleExecutable</key><string>$2</string>
  <key>CFBundleIconFile</key><string>Alfred</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>2</string>
  <key>LSUIElement</key><true/>
</dict></plist>
PLIST
}

# ---------- Alfred.app ----------
APP="$HOME/Desktop/Alfred.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
R="$APP/Contents/Resources"
swiftc -O -o "$R/suona" "$QUI/suona.swift" 2>/dev/null
if [[ -f "$MUSICA/3 - Rocky II.mp3" ]]; then cp "$MUSICA/3 - Rocky II.mp3" "$R/mattina.mp3"; else echo "Attenzione: manca il brano del mattino in $MUSICA"; fi
if [[ -f "$MUSICA/sera - Chopin Notturno op9 n2.mp3" ]]; then cp "$MUSICA/sera - Chopin Notturno op9 n2.mp3" "$R/sera.mp3"; else echo "Attenzione: manca il brano della sera in $MUSICA"; fi

cat > "$APP/Contents/MacOS/Alfred" <<AVVIO
#!/bin/zsh
# Apre Alfred nel profilo abituale di Chrome (dove l'accesso è già fatto), senza barra degli indirizzi.
# Alla prima apertura della giornata: saluto a voce e 30 secondi di musica, suonati dal Mac.
# Con ALFRED_PROVA=1 dice solo cosa farebbe, senza suonare né aprire nulla e senza segnare la giornata.
R="\${0:A:h}/../Resources"
STATO="\$HOME/Library/Application Support/Alfred"
mkdir -p "\$STATO"
OGGI=\$(TZ=Europe/Rome date +%F)
ORA=\$((10#\$(TZ=Europe/Rome date +%H)))
PARAMETRI="?app=mac"
if [[ "\$(cat "\$STATO/ultima-accoglienza" 2>/dev/null)" != "\$OGGI" ]]; then
  PARAMETRI="?app=mac&accoglienza=1"
  FRASE=""; BRANO=""
  if (( ORA >= 6 && ORA < 12 )); then FRASE="Buongiorno Signore, oggi sarà una grande giornata! Come posso esserti utile?"; BRANO="mattina.mp3"
  elif (( ORA >= 12 && ORA < 19 )); then FRASE="Buon pomeriggio Signore, oggi sarà una grande giornata! Come posso esserti utile?"; BRANO="mattina.mp3"
  elif (( ORA >= 19 && ORA < 22 )); then FRASE="Buonasera Signore, rendiamo questa serata produttiva."; BRANO="sera.mp3"
  fi
  if [[ -n "\$ALFRED_PROVA" ]]; then print -r -- "PROVA ora=\$ORA brano=\$BRANO frase=\$FRASE indirizzo=$INDIRIZZO\$PARAMETRI"; exit 0; fi
  print -r -- "\$OGGI" > "\$STATO/ultima-accoglienza"
  if [[ -n "\$BRANO" && -f "\$R/\$BRANO" ]]; then nohup "\$R/suona" "\$R/\$BRANO" 30 6 >/dev/null 2>&1 &!; fi
  if [[ -n "\$FRASE" ]]; then nohup say -v "$VOCE" "\$FRASE" >/dev/null 2>&1 &!; fi
elif [[ -n "\$ALFRED_PROVA" ]]; then print -r -- "PROVA accoglienza già fatta oggi, indirizzo=$INDIRIZZO\$PARAMETRI"; exit 0
fi
exec open -na "Google Chrome" --args --app="$INDIRIZZO\$PARAMETRI"
AVVIO
chmod +x "$APP/Contents/MacOS/Alfred"
scheda "Alfred" "Alfred" "it.alfred.gestionale.avvio" > "$APP/Contents/Info.plist"
icona "$R"
touch "$APP"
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
scheda "Alfred Widget" "AlfredWidget" "it.alfred.gestionale.widget" > "$WID/Contents/Info.plist"
icona "$WID/Contents/Resources"
touch "$WID"
echo "Creata: $WID"
