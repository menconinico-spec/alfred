// Salvagente dell'avvio (script classico, parte prima dei moduli): se Alfred non parte, lo dice e offre una ricarica pulita.
// Raccoglie il primo errore e, se dopo 15 secondi c'è ancora «Avvio…», mostra il motivo e il pulsante «Ricarica da capo».
(function () {
  var primoErrore = null;
  function ricorda(testo) { if (!primoErrore && testo) primoErrore = String(testo).slice(0, 300); }
  window.addEventListener('error', function (e) {
    ricorda(e.message || (e.target && e.target.src ? 'File non caricato: ' + e.target.src : null));
  }, true);
  window.addEventListener('unhandledrejection', function (e) { ricorda(e.reason && (e.reason.message || e.reason)); });

  function ricaricaDaCapo() {
    var passi = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      passi.push(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (x) { return x.unregister(); })); }));
    }
    if (window.caches && caches.keys) {
      passi.push(caches.keys().then(function (n) { return Promise.all(n.map(function (x) { return caches.delete(x); })); }));
    }
    Promise.all(passi).catch(function () {}).then(function () {
      location.replace(location.pathname + '?aggiorna=' + Date.now() + location.hash);
    });
  }

  setTimeout(function () {
    var radice = document.getElementById('alfred');
    if (!radice || radice.textContent.indexOf('Avvio…') === -1) return;
    var box = radice.querySelector('.accesso') || radice;
    var p = document.createElement('p');
    p.className = 'errore-testo';
    p.textContent = 'Alfred non è partito.' + (primoErrore ? ' Motivo: ' + primoErrore : ' Nessun errore registrato: forse la rete è lenta.');
    var b = document.createElement('button');
    b.className = 'primario';
    b.textContent = 'Ricarica da capo';
    b.addEventListener('click', ricaricaDaCapo);
    box.appendChild(p);
    box.appendChild(b);
  }, 15000);
})();
