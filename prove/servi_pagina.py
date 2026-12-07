# Serve la pagina in locale per le prove: http://127.0.0.1:8765/ (solo da questo computer).
# Come «python3 -m http.server», ma con una coda di connessioni più lunga: con la coda predefinita (5)
# Chrome, che chiede tutti i moduli insieme, a volte riceveva connessioni chiuse e la pagina restava su «Avvio…».
import functools
import http.server
from pathlib import Path

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128

cartella = Path(__file__).resolve().parent.parent / 'web'
gestore = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(cartella))
print('Pagina in locale su http://127.0.0.1:8765/', flush=True)
Server(('127.0.0.1', 8765), gestore).serve_forever()
