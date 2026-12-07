// Cervello digitale della schermata principale: rete di neuroni gialli che si accende a ondate,
// con tre anelli percorsi da elettroni, scariche che corrono da un neurone all'altro e piccoli fulmini.
// Con il puntatore sopra il cervello tutto accelera, il colore si schiarisce e le scariche si fanno fitte.
// Disegnato su una tela (canvas), senza librerie.
// Il centro e la misura seguono il pulsante «nucleo»: il disegno sta sempre dietro di lui.

import { animazioniRidotte } from '../movimento.js';

const ANELLI = [{ r: 1.0, tx: 0.45, tz: 0.25, v: 0.7 }, { r: 1.12, tx: -0.55, tz: 0.7, v: -0.45 }, { r: 1.24, tx: 1.25, tz: -0.35, v: 0.32 }];
const GIALLO = [255, 201, 40];
const ACCESO = [255, 232, 140]; // colore quando il puntatore è sopra il cervello
const PIGRECO2 = Math.PI * 2;

/** Punti a forma di cervello (due emisferi, cervelletto, tronco), in coordinate da -1 a 1. */
function forma(n) {
  const P = [], oro = Math.PI * (3 - Math.sqrt(5)), nc = Math.round(n * 0.83), nb = Math.round(n * 0.12);
  for (let i = 0; i < nc; i++) {
    const y = 1 - ((i + 0.5) / nc) * 2, r = Math.sqrt(1 - y * y), a = oro * i, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const th = Math.atan2(z, x), ph = Math.acos(y);
    const s = 1 + 0.06 * Math.sin(9 * th + 3 * Math.sin(5 * ph)) * Math.sin(7 * ph + 2 * Math.cos(4 * th));
    const px = (x >= 0 ? 1 : -1) * (0.05 + Math.abs(x) * 0.47) * s, pz = z * 0.85 * s;
    let py = y * 0.6 * s;
    if (py < -0.16) py = -0.16 + (py + 0.16) * 0.55;
    P.push([px, py + 0.1 - 0.05 * Math.max(0, pz), pz]);
  }
  for (let i = 0; i < nb; i++) {
    const y = 1 - ((i + 0.5) / nb) * 2, r = Math.sqrt(1 - y * y), a = oro * i;
    P.push([Math.cos(a) * r * 0.34, -0.28 + y * 0.15, -0.55 + Math.sin(a) * r * 0.2]);
  }
  for (let i = 0, nt = n - nc - nb; i < nt; i++) {
    const a = oro * i * 3, k = i / nt;
    P.push([Math.cos(a) * 0.075, -0.28 - k * 0.42, -0.28 + Math.sin(a) * 0.075 - k * 0.05]);
  }
  return P;
}

/** Neuroni, collegamenti (ognuno ai tre vicini più prossimi) e vicini di ciascuno. Calcolati una volta sola. */
let rete = null;
function preparaRete() {
  if (rete) return rete;
  const A = forma(460), n = A.length, L = [], visti = new Set(), V = A.map(() => []);
  for (let i = 0; i < n; i++) {
    const c = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dx = A[i][0] - A[j][0], dy = A[i][1] - A[j][1], dz = A[i][2] - A[j][2], d = dx * dx + dy * dy + dz * dz;
      if (d < 0.05) c.push([d, j]);
    }
    c.sort((x, y) => x[0] - y[0]);
    for (const [, j] of c.slice(0, 3)) {
      const k = i < j ? i * n + j : j * n + i;
      if (!visti.has(k)) { visti.add(k); L.push([i, j]); V[i].push(j); V[j].push(i); }
    }
  }
  rete = { N: A.map((p) => ({ p, d: Math.hypot(p[0], p[1] - 0.05, p[2]) })), L, V };
  return rete;
}

const caso = (a, b) => a + Math.random() * (b - a);

/**
 * Avvia l'animazione. Restituisce { entra, ferma }: `entra()` fa lo zoom dentro il cervello, `ferma()` la spegne.
 * Con «animazioni ridotte» (Configura Alfred) il cervello compare già formato e gira piano, senza ondate né scariche.
 */
export function avviaCervello(tela, nucleo) {
  const ctx = tela.getContext('2d');
  const { N, L, V } = preparaRete();
  const S = new Float32Array(N.length * 4), lum = new Float32Array(N.length), lampo = new Float32Array(N.length);
  const calmo = animazioniRidotte();
  const vel = calmo ? 0.15 : 1;
  let w = 0, h = 0, zoomDa = null, giro = 0, ultimo = null;
  let sopra = false, eccita = 0, segnata = -1;
  let ry = 0.5, tempo = 0, fase = 0, prossimaScarica = 1.3, prossimoFulmine = 2;
  const scariche = [], fulmini = [];
  const t0 = performance.now() - (calmo ? 4000 : 0);

  const misura = () => {
    const r = tela.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    tela.width = Math.round(r.width * d); tela.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0); w = r.width; h = r.height;
  };
  const osserva = new ResizeObserver(misura);
  osserva.observe(tela); misura();

  // Puntatore (o tastiera) sopra il cervello: tutto accelera e si accende.
  const accendi = () => { sopra = true; }, spegni = () => { sopra = false; };
  nucleo.addEventListener('pointerenter', accendi); nucleo.addEventListener('pointerleave', spegni);
  nucleo.addEventListener('focus', accendi); nucleo.addEventListener('blur', spegni);

  /** Nuova scarica da un neurone già formato: corre lungo i collegamenti per qualche salto. */
  function scarica(t) {
    const da = Math.floor(Math.random() * N.length);
    if (!V[da].length || S[da * 4 + 3] < 1) return;
    const a = V[da][Math.floor(Math.random() * V[da].length)];
    const salti = Math.round(caso(3, 6) + eccita * 4);
    scariche.push({ da, a, nato: t, durata: 0.13 - eccita * 0.06, salti });
    lampo[da] = Math.max(lampo[da], 0.8);
  }

  /** Piccolo fulmine a zigzag fra due neuroni non vicini. */
  function fulmine(t) {
    for (let k = 0; k < 12; k++) {
      const i = Math.floor(Math.random() * N.length), j = Math.floor(Math.random() * N.length);
      const [a, b] = [N[i].p, N[j].p], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d < 0.3 || d > 0.75 || S[i * 4 + 3] < 1 || S[j * 4 + 3] < 1) continue;
      fulmini.push({ i, j, nato: t, durata: caso(0.16, 0.28), scarti: Array.from({ length: 7 }, () => caso(-1, 1)) });
      lampo[i] = 1; lampo[j] = 1;
      return;
    }
  }

  function disegna(t, dt) {
    if (!w) return;
    // «eccita» va da 0 a 1 in modo morbido quando il puntatore entra, e torna giù quando esce.
    if (!calmo) eccita += ((sopra ? 1 : 0) - eccita) * Math.min(1, dt * 5);
    if (Math.abs(eccita - segnata) > 0.05) { segnata = eccita; tela.dataset.eccita = eccita.toFixed(2); }
    const ritmo = vel * (1 + 1.8 * eccita);
    ry += dt * 0.42 * ritmo; tempo += dt * ritmo;
    const [R, G, B] = GIALLO.map((c, k) => Math.round(c + (ACCESO[k] - c) * eccita));
    const forza = 1 + 0.5 * eccita;
    const col = (a) => `rgba(${R},${G},${B},${Math.min(1, a * forza)})`;

    const b = nucleo.getBoundingClientRect(), c = tela.getBoundingClientRect();
    const cx = b.left - c.left + b.width / 2, cy = b.top - c.top + b.height / 2;
    let zoom = 1, luce = 1;
    if (zoomDa != null) { const k = Math.min(1, (t - zoomDa) / 0.7); zoom = 1 + k * k * 2.4; luce = 1 - k; }
    const sc = Math.min(b.width * 0.53, w * 0.33) * zoom * (1 + 0.03 * eccita);
    const rx = 0.2 + Math.sin(t * 0.5) * 0.06, c1 = Math.cos(ry), s1 = Math.sin(ry), c2 = Math.cos(rx), s2 = Math.sin(rx);
    const proietta = (x, y, z) => {
      const x2 = x * c1 + z * s1, z2 = -x * s1 + z * c1, y3 = y * c2 - z2 * s2, z3 = y * s2 + z2 * c2, k = 3 / (3 + z3);
      return [cx + x2 * sc * k, cy - y3 * sc * k, z3];
    };
    const punto = (i) => [S[i * 4], S[i * 4 + 1]];

    // Battito: un'onda parte dal centro e accende i neuroni che attraversa (più fitta con il puntatore sopra).
    const formato = t > 1.2;
    if (!calmo && formato) fase += dt / (1.7 - 0.7 * eccita);
    const p = fase % 1, raggio = !calmo && formato ? p * 1.5 : 99, coda = !calmo && formato ? 1 - p : 0;

    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h);
    const alone = ctx.createRadialGradient(cx, cy, 0, cx, cy, sc * 1.3);
    alone.addColorStop(0, col((0.1 + 0.16 * Math.pow(coda, 6) + 0.1 * eccita) * luce)); alone.addColorStop(1, col(0));
    ctx.fillStyle = alone; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    // Anelli: metà dietro prima del cervello, metà davanti dopo.
    const giri = ANELLI.map((a, i) => {
      const e = Math.min(1, Math.max(0, (t - 0.15 - i * 0.18) / 0.8)), cresci = 1 - Math.pow(1 - e, 3) * Math.cos(e * 4);
      const r = a.r * (e === 0 ? 0 : 0.2 + 0.8 * Math.min(1.08, cresci));
      const ctx_ = Math.cos(a.tx), stx = Math.sin(a.tx), ctz = Math.cos(a.tz), stz = Math.sin(a.tz);
      const sulGiro = (g) => {
        const x = Math.cos(g) * r, z0 = Math.sin(g) * r, y1 = -z0 * stx, z1 = z0 * ctx_;
        return proietta(x * ctz - y1 * stz, x * stz + y1 * ctz + 0.05, z1);
      };
      const punti = [];
      for (let m = 0; m <= 96; m++) punti.push(sulGiro((m / 96) * PIGRECO2 + tempo * a.v));
      return { punti, sulGiro, a, e };
    });
    const traccia = (davanti) => {
      for (const { punti: q } of giri) {
        ctx.beginPath();
        for (let m = 1; m < q.length; m++) {
          if ((q[m][2] < 0) !== davanti) continue;
          ctx.moveTo(q[m - 1][0], q[m - 1][1]); ctx.lineTo(q[m][0], q[m][1]);
        }
        ctx.lineWidth = davanti ? 1.3 : 0.8; ctx.strokeStyle = col((davanti ? 0.55 : 0.18) * luce); ctx.stroke();
      }
    };
    traccia(false);

    for (let i = 0; i < N.length; i++) {
      const q = N[i], nasce = Math.min(1, Math.max(0, (t * 1.6 - 0.25 - q.d) / 0.22));
      const [x, y, z] = proietta(q.p[0], q.p[1], q.p[2]);
      S[i * 4] = x; S[i * 4 + 1] = y; S[i * 4 + 2] = z; S[i * 4 + 3] = nasce;
      lampo[i] *= Math.exp(-dt * 5);
      lum[i] = Math.min(1.4, Math.exp(-Math.pow((q.d - raggio) / 0.09, 2)) * coda + lampo[i]);
    }
    for (let liv = 0; liv < 3; liv++) {
      ctx.beginPath();
      for (const [i, j] of L) {
        if (S[i * 4 + 3] < 1 || S[j * 4 + 3] < 1) continue;
        const acceso = (lum[i] + lum[j]) / 2 > 0.25, d = (S[i * 4 + 2] + S[j * 4 + 2]) / 2, l = acceso ? 2 : d < 0 ? 1 : 0;
        if (l !== liv) continue;
        ctx.moveTo(S[i * 4], S[i * 4 + 1]); ctx.lineTo(S[j * 4], S[j * 4 + 1]);
      }
      ctx.lineWidth = liv === 2 ? 1.4 : 0.8; ctx.strokeStyle = liv === 2 ? `rgba(255,240,200,${0.75 * luce})` : col((liv ? 0.28 : 0.1) * luce); ctx.stroke();
    }
    for (let i = 0; i < N.length; i++) {
      const a = S[i * 4 + 3];
      if (a <= 0) continue;
      const dietro = S[i * 4 + 2] > 0, r = (dietro ? 1.1 : 1.8) * (0.4 + 0.6 * a) + lum[i] * 3;
      ctx.fillStyle = lum[i] > 0.2 ? `rgba(255,246,220,${Math.min(1, 0.5 + lum[i]) * luce})` : col((dietro ? 0.3 : 0.75) * a * luce);
      ctx.beginPath(); ctx.arc(S[i * 4], S[i * 4 + 1], r, 0, PIGRECO2); ctx.fill();
    }

    if (!calmo && formato && zoomDa == null) {
      // Nuove scariche e nuovi fulmini: con il puntatore sopra molto più spesso.
      prossimaScarica -= dt; prossimoFulmine -= dt;
      while (prossimaScarica <= 0) { scarica(t); prossimaScarica += caso(0.08, 0.26) * (1 - 0.8 * eccita); }
      if (prossimoFulmine <= 0) { fulmine(t); prossimoFulmine = caso(0.7, 1.6) * (1 - 0.82 * eccita); }
    }
    // Scariche: un lampo bianco che corre lungo un collegamento e poi salta al neurone successivo.
    for (let k = scariche.length - 1; k >= 0; k--) {
      const s = scariche[k], f = (t - s.nato) / s.durata;
      if (f >= 1) {
        lampo[s.a] = Math.max(lampo[s.a], 0.9);
        const avanti = V[s.a].filter((j) => j !== s.da);
        if (s.salti > 0 && avanti.length) Object.assign(s, { da: s.a, a: avanti[Math.floor(Math.random() * avanti.length)], nato: t, salti: s.salti - 1 });
        else { scariche.splice(k, 1); continue; }
      }
      const g = Math.max(0, Math.min(1, (t - s.nato) / s.durata)), [x1, y1] = punto(s.da), [x2, y2] = punto(s.a);
      const xt = x1 + (x2 - x1) * g, yt = y1 + (y2 - y1) * g;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xt, yt);
      ctx.lineWidth = 5; ctx.strokeStyle = `rgba(${R},${G},${B},${0.18 * luce})`; ctx.stroke();
      ctx.lineWidth = 1.6; ctx.strokeStyle = `rgba(255,250,230,${0.95 * luce})`; ctx.stroke();
      ctx.fillStyle = `rgba(255,255,240,${luce})`; ctx.beginPath(); ctx.arc(xt, yt, 2.2, 0, PIGRECO2); ctx.fill();
    }
    // Fulmini: zigzag che sfarfalla e si spegne in pochi decimi di secondo.
    for (let k = fulmini.length - 1; k >= 0; k--) {
      const f = fulmini[k], e = (t - f.nato) / f.durata;
      if (e >= 1) { fulmini.splice(k, 1); continue; }
      const [x1, y1] = punto(f.i), [x2, y2] = punto(f.j), dx = x2 - x1, dy = y2 - y1, lun = Math.hypot(dx, dy) || 1;
      const nx = -dy / lun, ny = dx / lun, n = f.scarti.length + 1;
      ctx.beginPath(); ctx.moveTo(x1, y1);
      for (let m = 1; m < n; m++) {
        const s = f.scarti[m - 1] * lun * 0.12 * (1 + 0.6 * Math.sin(t * 60 + m));
        ctx.lineTo(x1 + dx * (m / n) + nx * s, y1 + dy * (m / n) + ny * s);
      }
      ctx.lineTo(x2, y2);
      const a = (1 - e) * (e < 0.15 || Math.sin(t * 90) > -0.3 ? 1 : 0.35) * luce;
      ctx.lineWidth = 6; ctx.strokeStyle = `rgba(${R},${G},${B},${0.16 * a})`; ctx.stroke();
      ctx.lineWidth = 1.3; ctx.strokeStyle = `rgba(255,252,235,${0.9 * a})`; ctx.stroke();
    }

    traccia(true);
    // Elettroni: due per anello, con una scia, più veloci degli anelli stessi.
    for (const { sulGiro, a, e } of giri) {
      if (e < 1) continue;
      for (let n = 0; n < 2; n++) {
        const g0 = n * Math.PI + tempo * a.v * 2.6, verso = Math.sign(a.v);
        for (let m = 9; m >= 0; m--) {
          const [x, y, z] = sulGiro(g0 - verso * m * 0.045), f = 1 - m / 10;
          ctx.fillStyle = m ? col(0.5 * f * (z < 0 ? 1 : 0.4) * luce) : `rgba(255,252,235,${(z < 0 ? 1 : 0.5) * luce})`;
          ctx.beginPath(); ctx.arc(x, y, m ? 1.6 * f + 0.4 : 3, 0, PIGRECO2); ctx.fill();
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  const passo = (ora) => {
    const t = (ora - t0) / 1000, dt = ultimo == null ? 0 : Math.min(0.05, Math.max(0, t - ultimo));
    ultimo = t;
    disegna(t, dt);
    giro = requestAnimationFrame(passo);
  };
  giro = requestAnimationFrame(passo);

  return {
    entra() { if (zoomDa == null) zoomDa = (performance.now() - t0) / 1000; },
    ferma() {
      cancelAnimationFrame(giro); osserva.disconnect();
      nucleo.removeEventListener('pointerenter', accendi); nucleo.removeEventListener('pointerleave', spegni);
      nucleo.removeEventListener('focus', accendi); nucleo.removeEventListener('blur', spegni);
    },
  };
}
