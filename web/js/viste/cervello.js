// Cervello digitale della schermata principale: rete di neuroni gialli che si accende a ondate,
// con tre anelli che gli girano intorno. Disegnato su una tela (canvas), senza librerie.
// Il centro e la misura seguono il pulsante «nucleo»: il disegno sta sempre dietro di lui.

const ANELLI = [{ r: 1.0, tx: 0.45, tz: 0.25, v: 0.7 }, { r: 1.12, tx: -0.55, tz: 0.7, v: -0.45 }, { r: 1.24, tx: 1.25, tz: -0.35, v: 0.32 }];
const GIALLO = [255, 201, 40];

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

/** Neuroni e collegamenti (ognuno ai tre vicini più prossimi). Calcolati una volta sola. */
let rete = null;
function preparaRete() {
  if (rete) return rete;
  const A = forma(460), n = A.length, L = [], visti = new Set();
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
      if (!visti.has(k)) { visti.add(k); L.push([i, j]); }
    }
  }
  rete = { N: A.map((p) => ({ p, d: Math.hypot(p[0], p[1] - 0.05, p[2]) })), L };
  return rete;
}

/**
 * Avvia l'animazione. Restituisce { entra, ferma }: `entra()` fa lo zoom dentro il cervello, `ferma()` la spegne.
 * Con «riduci movimento» attivo il cervello compare già formato e gira piano, senza ondate.
 */
export function avviaCervello(tela, nucleo) {
  const ctx = tela.getContext('2d');
  const { N, L } = preparaRete();
  const S = new Float32Array(N.length * 4), lum = new Float32Array(N.length);
  const calmo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const vel = calmo ? 0.15 : 1;
  const [R, G, B] = GIALLO, col = (a) => `rgba(${R},${G},${B},${a})`;
  let w = 0, h = 0, zoomDa = null, giro = 0;
  const t0 = performance.now() - (calmo ? 4000 : 0);

  const misura = () => {
    const r = tela.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    tela.width = Math.round(r.width * d); tela.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0); w = r.width; h = r.height;
  };
  const osserva = new ResizeObserver(misura);
  osserva.observe(tela); misura();

  function disegna(t) {
    if (!w) return;
    const b = nucleo.getBoundingClientRect(), c = tela.getBoundingClientRect();
    const cx = b.left - c.left + b.width / 2, cy = b.top - c.top + b.height / 2;
    let zoom = 1, luce = 1;
    if (zoomDa != null) { const k = Math.min(1, (t - zoomDa) / 0.7); zoom = 1 + k * k * 2.4; luce = 1 - k; }
    const sc = Math.min(b.width * 0.53, w * 0.33) * zoom;
    const ry = 0.5 + t * 0.22 * vel, rx = 0.2 + Math.sin(t * 0.33) * 0.06, c1 = Math.cos(ry), s1 = Math.sin(ry), c2 = Math.cos(rx), s2 = Math.sin(rx);
    const proietta = (x, y, z) => {
      const x2 = x * c1 + z * s1, z2 = -x * s1 + z * c1, y3 = y * c2 - z2 * s2, z3 = y * s2 + z2 * c2, k = 3 / (3 + z3);
      return [cx + x2 * sc * k, cy - y3 * sc * k, z3];
    };
    // Battito: ogni 2,6 secondi un'onda parte dal centro e accende i neuroni che attraversa.
    const periodo = 2.6, tw = !calmo && t > 1.6 ? (t - 1.6) % periodo : 99, raggio = tw * 0.95, coda = Math.max(0, 1 - tw / periodo);
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h);
    const alone = ctx.createRadialGradient(cx, cy, 0, cx, cy, sc * 1.3);
    alone.addColorStop(0, col((0.1 + 0.16 * Math.pow(coda, 6)) * luce)); alone.addColorStop(1, col(0));
    ctx.fillStyle = alone; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    // Anelli: metà dietro prima del cervello, metà davanti dopo.
    const anelli = ANELLI.map((a, i) => {
      const e = Math.min(1, Math.max(0, (t - 0.2 - i * 0.25) / 1.1)), cresci = 1 - Math.pow(1 - e, 3) * Math.cos(e * 4);
      const r = a.r * (e === 0 ? 0 : 0.2 + 0.8 * Math.min(1.08, cresci)), punti = [];
      const ctx_ = Math.cos(a.tx), stx = Math.sin(a.tx), ctz = Math.cos(a.tz), stz = Math.sin(a.tz);
      for (let m = 0; m <= 96; m++) {
        const g = (m / 96) * 6.2832 + t * a.v * vel, x = Math.cos(g) * r, z0 = Math.sin(g) * r;
        const y1 = -z0 * stx, z1 = z0 * ctx_, x2 = x * ctz - y1 * stz, y2 = x * stz + y1 * ctz;
        punti.push(proietta(x2, y2 + 0.05, z1));
      }
      return punti;
    });
    const traccia = (davanti) => {
      for (const p of anelli) {
        ctx.beginPath();
        for (let m = 1; m < p.length; m++) {
          if ((p[m][2] < 0) !== davanti) continue;
          ctx.moveTo(p[m - 1][0], p[m - 1][1]); ctx.lineTo(p[m][0], p[m][1]);
        }
        ctx.lineWidth = davanti ? 1.3 : 0.8; ctx.strokeStyle = col((davanti ? 0.55 : 0.18) * luce); ctx.stroke();
      }
    };
    traccia(false);
    for (let i = 0; i < N.length; i++) {
      const q = N[i], nasce = Math.min(1, Math.max(0, (t * 1.1 - 0.3 - q.d) / 0.25));
      const [x, y, z] = proietta(q.p[0], q.p[1], q.p[2]);
      S[i * 4] = x; S[i * 4 + 1] = y; S[i * 4 + 2] = z; S[i * 4 + 3] = nasce;
      lum[i] = Math.exp(-Math.pow((q.d - raggio) / 0.09, 2)) * coda;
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
      ctx.beginPath(); ctx.arc(S[i * 4], S[i * 4 + 1], r, 0, 6.2832); ctx.fill();
    }
    traccia(true);
    for (const p of anelli) {
      const s = p[0];
      ctx.fillStyle = `rgba(255,248,225,${(s[2] < 0 ? 1 : 0.4) * luce})`;
      ctx.beginPath(); ctx.arc(s[0], s[1], 3, 0, 6.2832); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  const passo = (ora) => { disegna((ora - t0) / 1000); giro = requestAnimationFrame(passo); };
  giro = requestAnimationFrame(passo);

  return {
    entra() { if (zoomDa == null) zoomDa = (performance.now() - t0) / 1000; },
    ferma() { cancelAnimationFrame(giro); osserva.disconnect(); },
  };
}
