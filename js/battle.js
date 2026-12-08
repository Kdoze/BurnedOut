// A batalha do sonho: por turnos, contra uma coisa sem nome. Não dá pra vencer.
// Ela é o que sobrou da multidão do corredor: um monte de gente fundida, que respira,
// ferve nas bordas e olha pra você por dentro de uma ferida cheia de olhos.
window.Battle = (function () {
  const C = window.CONFIG;
  const W = C.W, H = C.H;
  const B = C.BATTLE;

  let active = false;
  let st = null;

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function R(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- textos ----------------
  const SHORT_VOICES = C.INTRUSIVE.filter((v) => [...v].length <= 40);
  function fmt(s) {
    let out = s.replace(/\{X\}/g, () => pick(C.BATTLE_NAMES)).replace(/\{V\}/g, () => pick(SHORT_VOICES));
    out = out.replace(/\bde o que sobrou/g, 'do que sobrou');
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  // =====================================================================
  //  FUNDO (pré-desenhado): breu azulado com dithering
  // =====================================================================
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bg = document.createElement('canvas');
  bg.width = W;
  bg.height = H;
  (function buildBg() {
    const x = bg.getContext('2d');
    const img = x.createImageData(W, H);
    const d = img.data;
    const a = [2, 2, 6], b = [16, 22, 44];
    const r = rng(41);
    const blot = [];
    for (let i = 0; i < 14; i++) blot.push([r() * W, r() * H, 20 + r() * 50, r() * 0.25]);
    for (let y = 0; y < H; y++)
      for (let xx = 0; xx < W; xx++) {
        // um pouco mais claro atrás da coisa, para o contorno dela aparecer
        const gx = (xx - 196) / 150, gy = (y - 88) / 110;
        let k = Math.max(0, 1 - Math.sqrt(gx * gx + gy * gy)) * 0.75 + 0.06 * Math.sin(xx * 0.03 + y * 0.01);
        for (const [bx, by, br, bi] of blot) {
          const q = ((xx - bx) * (xx - bx) + (y - by) * (y - by)) / (br * br);
          if (q < 1) k += (1 - q) * bi;
        }
        k = clamp(k, 0, 1);
        const lv = k * 4;
        const base = Math.floor(lv), fr = lv - base;
        const lvl = Math.min(4, base + (fr * 16 > BAYER[(y & 3) * 4 + (xx & 3)] ? 1 : 0)) / 4;
        const i = (y * W + xx) * 4;
        d[i] = a[0] + (b[0] - a[0]) * lvl;
        d[i + 1] = a[1] + (b[1] - a[1]) * lvl;
        d[i + 2] = a[2] + (b[2] - a[2]) * lvl;
        d[i + 3] = 255;
      }
    x.putImageData(img, 0, 0);
  })();

  // =====================================================================
  //  "AQUILO": a massa de vultos
  // =====================================================================
  const MW = 270, MH = 180; // tamanho da massa (antes da escala)
  const AX = 194, AY = 178; // âncora na tela: centro da base
  const BOIL = 3; // quadros de "fervura" do contorno
  const FIG = [];
  (function genFigs() {
    const r = rng(77);
    const add = (x, y, sc, rot, sy) => {
      const f = { x, y, v: (r() * 6) | 0, fl: r() < 0.5 ? -1 : 1, rot, sc, sy: sy || 1, ph: r() * 10, sp: 0.3 + r() * 0.8, j: [] };
      for (let k = 0; k < BOIL; k++) {
        const q = rng(1000 + FIG.length * 7 + k * 131);
        f.j.push({ dx: q() < 0.5 ? 0 : q() < 0.5 ? -1 : 1, dy: q() < 0.6 ? 0 : q() < 0.5 ? -1 : 1, dr: (q() - 0.5) * 0.08 });
      }
      FIG.push(f);
    };
    // o monte: fileiras de gente, cada vez mais estreitas
    for (let row = 0; row < 10; row++) {
      const yb = MH - 2 - row * 14;
      const width = MW * 0.78 * Math.pow(1 - row / 11, 0.7);
      const n = Math.max(1, Math.round(width / 14));
      for (let i = 0; i < n; i++) {
        const x = MW / 2 - width / 2 + (i + 0.5) * (width / n) + (r() * 6 - 3);
        const roll = r();
        // alguns de cabeça pra baixo, outros com o pescoço torto, outros compridos demais
        const rot = roll < 0.07 ? Math.PI + (r() - 0.5) * 0.3 : roll < 0.3 ? (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.6) : (r() - 0.5) * 0.1;
        add(x, yb + (r() * 4 - 2), 1, rot, r() < 0.25 ? 1.35 + r() * 0.45 : 1);
      }
    }
    // gente grande nas bordas, inclinada para fora, como se escorregasse do monte
    add(22, MH + 2, 2, -0.18);
    add(50, MH - 44, 1.6, -0.42);
    add(MW - 22, MH + 2, 2, 0.14);
    add(MW - 50, MH - 50, 1.7, 0.5);
    add(MW / 2 - 34, 46, 1.4, -0.55, 1.3);
    add(MW / 2 + 36, 40, 1.4, Math.PI * 0.86);
    add(MW / 2 + 4, 24, 1.3, 0.2, 1.6);
  })();
  // posição dos olhos de um vulto (coordenadas da massa) num quadro de fervura
  function headOf(f, k) {
    const spr = Dream.SIL[f.v][0];
    const j = f.j[k];
    const lx = (spr.ex - 8 + 0.5) * f.fl * f.sc, ly = (spr.ey - 26) * f.sy * f.sc;
    const a = f.rot + j.dr;
    return { x: f.x + j.dx + Math.cos(a) * lx - Math.sin(a) * ly, y: f.y + j.dy + Math.sin(a) * lx + Math.cos(a) * ly };
  }

  // quadros da massa (um preto só, com o contorno de fora fervendo) + o "negativo" do susto
  const FACE_AT = { x: MW / 2, y: MH * 0.5 };
  const frames = [];
  let negative = null;
  (function buildMass() {
    for (let k = 0; k < BOIL; k++) {
      const c = document.createElement('canvas');
      c.width = MW;
      c.height = MH;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      for (const f of FIG) {
        const j = f.j[k];
        x.save();
        x.translate(Math.round(f.x + j.dx), Math.round(f.y + j.dy));
        x.rotate(f.rot + j.dr);
        x.scale(f.fl * f.sc, f.sy * f.sc);
        x.drawImage(Dream.SIL[f.v][0].c, -8, -26);
        x.restore();
      }
      const img = x.getImageData(0, 0, MW, MH);
      const d = img.data;
      const N = MW * MH;
      const solid = new Uint8Array(N);
      for (let i = 0; i < N; i++) solid[i] = d[i * 4 + 3] > 40 ? 1 : 0;
      // o que é "fora": inunda a partir das bordas (buracos de dentro viram corpo)
      const out = new Uint8Array(N);
      const stack = [];
      for (let px = 0; px < MW; px++) { stack.push(px); stack.push((MH - 1) * MW + px); }
      for (let py = 0; py < MH; py++) { stack.push(py * MW); stack.push(py * MW + MW - 1); }
      while (stack.length) {
        const i = stack.pop();
        if (out[i] || solid[i]) continue;
        out[i] = 1;
        const px = i % MW, py = (i / MW) | 0;
        if (px > 0) stack.push(i - 1);
        if (px < MW - 1) stack.push(i + 1);
        if (py > 0) stack.push(i - MW);
        if (py < MH - 1) stack.push(i + MW);
      }
      const isOut = (px, py) => px < 0 || py < 0 || px >= MW || py >= MH || out[py * MW + px];
      const type = new Uint8Array(N); // 0 fora, 1 corpo, 2 contorno, 3 sombra do contorno
      for (let py = 0; py < MH; py++)
        for (let px = 0; px < MW; px++) {
          if (isOut(px, py)) continue;
          const edge = isOut(px - 1, py) || isOut(px + 1, py) || isOut(px, py - 1) || isOut(px, py + 1);
          const edge2 = !edge && (isOut(px - 2, py) || isOut(px + 2, py) || isOut(px, py - 2));
          type[py * MW + px] = edge ? 2 : edge2 ? 3 : 1;
        }
      for (let i = 0; i < N; i++) {
        const t = type[i];
        const o = i * 4;
        if (!t) { d[o + 3] = 0; continue; }
        const col = t === 1 ? [1, 1, 3] : t === 2 ? [34, 44, 84] : [10, 12, 26];
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      frames.push(c);
      if (k === 0) {
        const n = document.createElement('canvas');
        n.width = MW;
        n.height = MH;
        const nx = n.getContext('2d');
        const ni = nx.createImageData(MW, MH);
        for (let i = 0; i < N; i++) {
          if (!type[i]) continue;
          const v = type[i] === 2 ? 0 : 214;
          ni.data[i * 4] = v; ni.data[i * 4 + 1] = v - 6; ni.data[i * 4 + 2] = v + 8; ni.data[i * 4 + 3] = 255;
        }
        nx.putImageData(ni, 0, 0);
        negative = n;
      }
    }
  })();

  // olhos: um par em cada cabeça que dá pra ver (menos onde fica o rosto)
  const DOTS = [];
  FIG.forEach((f, i) => {
    const h = headOf(f, 0);
    if (Math.abs(h.x - FACE_AT.x) < 24 && Math.abs(h.y - FACE_AT.y - 8) < 40) return;
    if (h.y < 6 || h.y > MH - 30 && f.sc < 1.5) return;
    DOTS.push({ i, ph: f.ph, sp: f.sp });
  });

  // O ROSTO: pálido, comprido, órbitas vazias com um ponto de luz no fundo.
  // A boca vai abrindo a cada turno e o queixo estica junto.
  const FW = 52, FH = 112, FCY = 30; // FCY = altura dos olhos no rosto
  const faceC = document.createElement('canvas');
  faceC.width = FW;
  faceC.height = FH;
  const faceX = faceC.getContext('2d');
  const faceImg = faceX.createImageData(FW, FH);
  const FACE_TONES = [[10, 9, 14], [44, 42, 54], [86, 83, 98], [128, 124, 140], [160, 156, 170]];
  const STREAKS = [[-10, 0.7], [-6, 1.0], [6, 0.85], [10, 0.6], [4, 0.4]];
  function paintFace(mouth, lx, ly, blink, cry) {
    const d = faceImg.data;
    d.fill(0);
    const cx = FW / 2;
    const rxT = 17, ryT = 28;
    const mTop = FCY + 16, mLen = 4 + mouth * 42, mW = 2 + mouth * 3.4;
    const ryB = Math.max(28, mTop + mLen - FCY + 5); // o queixo estica para caber a boca
    const eyes = [cx - 7, cx + 7];
    for (let y = 0; y < FH; y++)
      for (let x = 0; x < FW; x++) {
        const dx = (x + 0.5 - cx) / (rxT - Math.max(0, (y - FCY) / ryB) * 4), dy = (y + 0.5 - FCY) / (y < FCY ? ryT : ryB);
        const q = dx * dx + dy * dy;
        if (q > 1) continue;
        let v = 1 - q * q * 0.95;
        // maçãs do rosto fundas
        if (Math.abs(x + 0.5 - cx) > 8 && y > FCY + 4 && y < FCY + 15) v -= 0.25;
        let lvl = v * 4;
        const base = Math.floor(lvl);
        lvl = Math.min(4, base + ((lvl - base) * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0));
        let col = FACE_TONES[Math.max(0, lvl)];
        // órbitas
        for (const ex of eyes) {
          const e = ((x + 0.5 - ex) / 5.4) ** 2 + ((y + 0.5 - FCY) / (blink ? 0.9 : 4.4)) ** 2;
          if (e < 1) col = [0, 0, 0];
          else if (e < 1.9) col = FACE_TONES[Math.max(0, Math.min(lvl, 1))];
        }
        // lágrimas pretas escorrendo das órbitas
        for (const [sx, len] of STREAKS) {
          if (Math.round(cx + sx) === x && y > FCY + 3 && y < FCY + 3 + cry * len * 40) col = [6, 5, 9];
        }
        // nariz
        if ((x === Math.round(cx) - 2 || x === Math.round(cx) + 1) && y === FCY + 11) col = [20, 18, 26];
        // boca
        const my = mTop + mLen / 2;
        const m = ((x + 0.5 - cx) / mW) ** 2 + ((y + 0.5 - my) / (mLen / 2)) ** 2;
        if (m < 1) col = y > mTop + 3 && m < 0.5 ? [22, 2, 8] : [0, 0, 0];
        const i = (y * FW + x) * 4;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      }
    // pupilas: um pontinho branco no fundo de cada órbita, seguindo o menino
    if (!blink) {
      for (const ex of eyes) {
        const px = Math.round(ex - 0.5 + lx * 3), py = Math.round(FCY - 0.5 + ly * 2);
        const i = (py * FW + px) * 4;
        d[i] = 240; d[i + 1] = 236; d[i + 2] = 244; d[i + 3] = 255;
      }
    }
    faceX.putImageData(faceImg, 0, 0);
  }

  // pescoços compridos que saem da massa e encaram você
  const STALKS = [
    { bx: 70, by: 104, hx: 24, hy: 56, ph: 0.4 },
    { bx: 206, by: 96, hx: 246, hy: 40, ph: 2.2 },
  ];
  // braços que saem da massa (coordenadas da massa -> alvo na tela)
  const ARMS = [
    { bx: 40, by: 150, tx: -30, ty: 150, ph: 0.2 },
    { bx: 56, by: 118, tx: -20, ty: 92, ph: 1.3 },
    { bx: 80, by: 84, tx: 10, ty: 64, ph: 2.6 },
    { bx: 232, by: 140, tx: 330, ty: 150, ph: 3.4 },
    { bx: 220, by: 108, tx: 326, ty: 80, ph: 4.4 },
    { bx: 196, by: 72, tx: 300, ty: 34, ph: 5.2 },
  ];

  // =====================================================================
  //  RETRATO DO MENINO (carta da esquerda): quase sem cor, desenhado em pixel
  //  0 = com medo, 1 = apavorado, 2 = em pânico
  // =====================================================================
  const PW = 44, PH = 40;
  const PCOL = {
    k: '#0b0a0e', h: '#19171d', H: '#3d3a45', s: '#c2bdc7', S: '#9792a0', d: '#66616f',
    w: '#efebf3', e: '#0b0a0e', m: '#29252f', n: '#b8b3bf', t: '#aab8ca', p: '#37323f', l: '#767082',
  };
  const portCache = {};
  function portrait(kind, blink, jit) {
    const key = kind + '|' + (blink ? 1 : 0) + '|' + jit;
    if (portCache[key]) return portCache[key];
    const g = [];
    for (let y = 0; y < PH; y++) g.push(new Array(PW).fill('.'));
    const set = (X, Y, ch) => { if (X >= 0 && Y >= 0 && X < PW && Y < PH) g[Y][X] = ch; };
    const get = (X, Y) => (X >= 0 && Y >= 0 && X < PW && Y < PH ? g[Y][X] : '.');
    const inE = (X, Y, ex, ey, rx, ry) => ((X + 0.5 - ex) / rx) ** 2 + ((Y + 0.5 - ey) / ry) ** 2 <= 1;
    const cx = 22, fy = 22;
    // camisa listrada (ombros)
    for (let y = 35; y < PH; y++) {
      const half = 13 + (y - 35) * 1.5;
      for (let X = 0; X < PW; X++) if (Math.abs(X + 0.5 - cx) <= half) set(X, y, ((y - 35) >> 1) % 2 ? 'p' : 'l');
    }
    // pescoço
    for (let y = 31; y < 36; y++) for (let X = cx - 3; X < cx + 3; X++) set(X, y, y < 34 ? 'S' : 'd');
    // rosto (luz vindo da esquerda, de cima)
    for (let y = 6; y < 36; y++)
      for (let X = 0; X < PW; X++) {
        if (!inE(X, y, cx, fy, 10.6, 12.4)) continue;
        set(X, y, X + 0.5 > cx + 6.5 || y >= 32 ? 'S' : 's');
      }
    for (const sd of [-1, 1]) for (let y = 19; y < 28; y++) for (let X = 0; X < PW; X++) if (inE(X, y, cx + sd * 11, 23, 1.8, 3)) set(X, y, 'S');
    // cabelo: cachos volumosos, franja curta
    const blobs = [[22, 5, 10.5], [12, 8, 7], [32, 8, 7], [8.5, 16, 5.2], [35.5, 16, 5.2], [16, 2, 6], [28, 2, 6], [8, 23, 3.6], [36, 23, 3.6],
      [14.5, 10.5, 2.5], [19.6, 11, 2.4], [24.6, 11, 2.4], [29.5, 10.5, 2.5]];
    for (let y = 0; y < PH; y++)
      for (let X = 0; X < PW; X++) if (blobs.some(([bx, by, r]) => inE(X, y, bx, by, r, r))) set(X, y, 'h');
    const r = rng(314);
    for (let i = 0; i < 60; i++) {
      const X = (r() * PW) | 0, Y = (r() * 24) | 0;
      if (get(X, Y) !== 'h' || get(X + 1, Y) !== 'h' || get(X - 1, Y + 1) !== 'h') continue;
      set(X, Y, 'H'); set(X + 1, Y, 'H'); set(X - 1, Y + 1, 'H');
    }
    // sombra do cabelo na testa
    for (let y = 1; y < PH; y++) for (let X = 0; X < PW; X++) if (get(X, y) === 's' && 'hH'.includes(get(X, y - 1))) set(X, y, 'S');
    // contorno
    const og = g.map((row) => row.slice());
    for (let y = 0; y < PH; y++)
      for (let X = 0; X < PW; X++) {
        if (og[y][X] !== '.') continue;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const yy = y + dy, xx = X + dx; return yy >= 0 && xx >= 0 && yy < PH && xx < PW && og[yy][xx] !== '.'; });
        if (nb) set(X, y, 'k');
      }
    // ---- expressão ----
    const E = [cx - 5, cx + 5]; // centro dos olhos
    const wide = kind >= 1;
    // sobrancelhas: a ponta de dentro sobe (preocupado); quanto pior, mais alto e mais torto
    const bBase = [17, 16, 15][kind], bRise = [1.2, 2, 3][kind];
    for (const [sd, c] of [[-1, E[0]], [1, E[1]]]) {
      for (let i = -3; i <= 3; i++) {
        const X = c - sd * i; // i cresce na direção do nariz
        set(X, Math.round(bBase - ((i + 3) / 6) * bRise), 'k');
      }
      if (kind === 2) set(c - sd * 4, bBase - bRise + 1, 'k'); // franze no meio
    }
    if (blink) {
      // olhos apertados
      for (const c of E) {
        for (let X = c - 2; X <= c + 2; X++) set(X, 21, 'k');
        set(c - 3, 20, 'k'); set(c + 3, 20, 'k');
        if (kind >= 1) { set(c - 2, 22, 'k'); set(c + 2, 22, 'k'); }
      }
    } else {
      for (let ei = 0; ei < 2; ei++) {
        const c = E[ei];
        const rows = wide ? [[19, 2], [20, 3], [21, 3], [22, 3], [23, 2]] : [[20, 2], [21, 3], [22, 2]];
        for (const [Y, hw] of rows) for (let X = c - hw; X <= c + hw; X++) set(X, Y, 'w');
        const top = rows[0][0] - 1;
        for (let X = c - 3; X <= c + 3; X++) set(X, top, 'k'); // cílios
        set(ei ? c + 4 : c - 4, top + (wide ? 2 : 1), 'k');
        const bot = rows[rows.length - 1][0] + 1;
        for (let X = c - 1; X <= c + 1; X++) set(X, bot, kind === 2 ? 'd' : 'S'); // pálpebra de baixo
        if (kind === 2) for (let X = c - 2; X <= c + 2; X++) set(X, bot + 1, 'S'); // olheira
        // pupilas: viradas pra coisa (direita); encolhem com o medo; no pânico tremem
        if (kind === 0) {
          set(c, 21, 'e'); set(c + 1, 21, 'e'); set(c, 22, 'e'); set(c + 1, 22, 'e'); set(c, 21, 'H');
        } else if (kind === 1) {
          set(c + 1, 21, 'e'); set(c + 1, 22, 'e');
        } else {
          const o = ((jit >> ei) & 1) ? 1 : -1;
          set(c + o, 21, 'e');
        }
      }
    }
    // nariz
    set(cx, 25, 'S'); set(cx, 26, 'S'); set(cx + 1, 27, 'd'); set(cx - 1, 27, 'S');
    // boca
    if (kind === 0) {
      [[19, 31], [20, 30], [21, 30], [22, 30], [23, 30], [24, 30], [25, 31]].forEach(([X, Y]) => set(X, Y, 'k'));
      set(21, 31, 'S'); set(22, 31, 'S'); set(23, 31, 'S');
      // gota de suor
      set(31, 14, 'k'); set(30, 15, 'k'); set(32, 15, 'k'); set(31, 15, 't'); set(30, 16, 'k'); set(31, 16, 't'); set(32, 16, 'k'); set(31, 17, 'k');
    } else if (kind === 1) {
      for (let X = 21; X <= 23; X++) { set(X, 29, 'k'); set(X, 33, 'k'); }
      for (let Y = 30; Y <= 32; Y++) { set(20, Y, 'k'); set(24, Y, 'k'); for (let X = 21; X <= 23; X++) set(X, Y, 'm'); }
    } else {
      for (let X = 19; X <= 25; X++) { set(X, 29, 'k'); set(X, 34, 'k'); }
      for (let Y = 30; Y <= 33; Y++) { set(18, Y, 'k'); set(26, Y, 'k'); for (let X = 19; X <= 25; X++) set(X, Y, 'm'); }
      for (let X = 19; X <= 25; X++) set(X, 30, 'n'); // dentes de cima
    }
    // lágrimas
    if (kind >= 1) {
      const len = kind === 1 ? 4 : 10;
      for (const X of [E[0] - 3, E[1] + 3]) for (let Y = 23; Y < 23 + len; Y++) if (get(X, Y) !== 'k') set(X, Y, 't');
    }
    // pinta
    const c = document.createElement('canvas');
    c.width = PW;
    c.height = PH;
    const x = c.getContext('2d');
    for (let y = 0; y < PH; y++)
      for (let X = 0; X < PW; X++) {
        const ch = g[y][X];
        if (ch === '.') continue;
        x.fillStyle = PCOL[ch];
        x.fillRect(X, y, 1, 1);
      }
    portCache[key] = c;
    return c;
  }
  // a carta fica aqui; tudo que mira "nele" mira nela
  const CX = 4, CY = 88, CW = 62, CH = 88;
  const PX = CX + 31, PY = CY + 52;

  // ---------------- poeira ----------------
  const dust = [];
  for (let i = 0; i < 26; i++) dust.push({ x: Math.random() * W, y: Math.random() * H, v: 2 + Math.random() * 5, a: 0.2 + Math.random() * 0.4 });

  // =====================================================================
  //  FLUXO
  // =====================================================================
  function open() {
    active = true;
    st = {
      t: 0,
      phase: 'intro',
      hp: 80,
      max: 80,
      br: 30,
      brMax: 30,
      turn: 0,
      sel: 0,
      queue: [],
      msg: null,
      shake: 0,
      flash: 0,
      lunge: 0,
      stare: 0.3, // quanto os olhos estão abertos
      hurt: 0,
      pops: [],
      helpI: 0,
      endT: 0,
      result: null,
      close: 0, // a coisa chega mais perto a cada turno
      closeTo: 0,
      boil: 0,
      boilT: 0,
      glitch: 0,
      nextGlitch: 4 + Math.random() * 4,
      tilt: 0.12,
      tiltT: 2,
      mouth: 0.05,
      blink: 0,
      down: false,
      nav: { x: 0, y: 0, rep: 0 },
      prompt: { chars: 0, acc: 0, done: false },
    };
    for (const s of B.intro) say(fmt(s));
    Sound.battleStart();
  }
  function close() {
    active = false;
    st = null;
  }

  function say(text, fx, final) {
    st.queue.push({ text, fx, final });
  }
  function step(fn) {
    st.queue.push({ fn });
  }
  function pop(text, x, y, color) {
    st.pops.push({ text, x, y, color, t: 0 });
  }
  function fear() {
    return 1 - st.hp / st.max;
  }

  // próximo passo da fila (funções rodam na hora; textos esperam o "A")
  function advance() {
    st.msg = null;
    while (st.queue.length) {
      const it = st.queue.shift();
      if (it.fn) { it.fn(); continue; }
      st.msg = { text: it.text, chars: 0, acc: 0, done: false, final: !!it.final };
      if (it.fx) it.fx();
      return;
    }
    st.phase = 'menu';
    st.prompt = { chars: 0, acc: 0, done: false };
  }

  function choose(i) {
    st.phase = 'msgs';
    Sound.confirm();
    const name = () => pick(C.BATTLE_NAMES);
    if (i === 0) {
      say('você ataca ' + name() + '.', () => { st.lunge = -0.6; });
      say(fmt(pick(B.fight)), () => {
        Sound.hitDull();
        const w = faceScreen();
        pop('0', w.x, w.y + 6, '#e8e4f0');
        st.shake = 1.5;
        st.stare = 1;
      });
    } else if (i === 1) {
      if (st.br >= 10) {
        const heal = 3 + ((Math.random() * 4) | 0);
        say(B.breathe[0]);
        say(B.breathe[1] + ' (+' + heal + ')', () => {
          st.br -= 10;
          st.hp = Math.min(st.max, st.hp + heal);
          pop('+' + heal, PX, CY + 8, '#7fe0b0');
          Sound.bip(392);
        });
      } else {
        say(B.breatheFail[0]);
        say(B.breatheFail[1]);
      }
    } else if (i === 2) {
      const [a, b] = B.help[st.helpI % B.help.length];
      st.helpI++;
      say(a);
      say(b, () => { st.stare = 1; });
    } else {
      say('você tenta fugir.');
      say(pick(B.run), () => { st.shake = 2; st.closeTo = Math.min(1, st.closeTo + 0.08); });
    }
    step(enemyTurn);
  }

  function enemyTurn() {
    st.turn++;
    st.closeTo = Math.max(st.closeTo, Math.min(1, st.turn / 6));
    // cada turno pior que o outro; lá pelo 6º/7º não sobra nada
    let dmg = 5 + st.turn * 3 + ((Math.random() * 4) | 0);
    if (st.turn >= 7) dmg = st.hp;
    dmg = Math.max(1, Math.min(st.hp, dmg));
    say(fmt(pick(B.enemy)), () => {
      st.lunge = 1;
      st.stare = 1;
      st.shake = 4;
      if (Math.random() < 0.3) Sound.screech();
      else Sound.hitDull();
    });
    say('você sofre ' + dmg + ' de dano.', () => {
      st.hp = Math.max(0, st.hp - dmg);
      st.flash = 1;
      st.shake = 5;
      st.hurt = 0.35;
      pop('-' + dmg, PX, CY + 8, '#ff5060');
      Sound.hitHurt();
    });
    step(() => {
      if (st.hp > 0) return;
      st.phase = 'defeat';
      say(fmt(B.defeat[0]), () => { st.stare = 1; st.down = true; });
      say(fmt(B.defeat[1]), () => { st.lunge = 1.4; st.shake = 6; st.closeTo = 1.25; Sound.hitHurt(); }, true);
    });
  }

  function navStep(dt) {
    const d = Input.dir();
    let dx = Math.abs(d.x) > 0.5 ? Math.sign(d.x) : 0;
    let dy = Math.abs(d.y) > 0.5 ? Math.sign(d.y) : 0;
    if (dx && dy) { if (Math.abs(d.x) > Math.abs(d.y)) dy = 0; else dx = 0; }
    let out = null;
    const n = st.nav;
    if (dx !== n.x || dy !== n.y) {
      if (dx || dy) out = { x: dx, y: dy };
      n.rep = 0.34;
    } else if (dx || dy) {
      n.rep -= dt;
      if (n.rep <= 0) { out = { x: dx, y: dy }; n.rep = 0.16; }
    }
    n.x = dx;
    n.y = dy;
    return out;
  }

  function typeStep(o, text, dt) {
    const arr = [...text];
    o.acc += dt;
    while (!o.done && o.acc >= 0) {
      const ch = arr[o.chars];
      o.chars++;
      o.acc -= ch === '.' || ch === '?' ? 0.22 : ch === ',' ? 0.12 : 0.035;
      if (ch !== ' ' && o.chars % 2 === 1) Sound.bip(260 + Math.random() * 30);
      if (o.chars >= arr.length) o.done = true;
    }
  }

  // retorna 'lost' quando acabou
  function update(dt) {
    if (!st) return null;
    st.t += dt;
    st.shake = Math.max(0, st.shake - dt * 8);
    st.flash = Math.max(0, st.flash - dt * 2.2);
    st.hurt = Math.max(0, st.hurt - dt);
    st.lunge += (0 - st.lunge) * Math.min(1, dt * 4);
    st.stare += (0.3 + 0.15 * Math.sin(st.t * 0.6) - st.stare) * Math.min(1, dt * 0.9);
    st.close += (st.closeTo - st.close) * Math.min(1, dt * 0.8);
    // o contorno "ferve" (às vezes trava num quadro, como animação errada)
    st.boilT -= dt;
    if (st.boilT <= 0) {
      st.boil = (st.boil + 1 + (Math.random() < 0.2 ? 1 : 0)) % BOIL;
      st.boilT = Math.random() < 0.12 ? 0.45 : 0.13;
    }
    // o rosto entorta aos trancos, como boneco; a boca abre a cada turno
    st.tiltT -= dt;
    if (st.tiltT <= 0) {
      const big = Math.random() < 0.12 + fear() * 0.2;
      st.tilt = big ? (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 0.5) : (Math.random() * 2 - 1) * 0.35;
      st.tiltT = big ? 0.6 + Math.random() * 0.6 : 1.5 + Math.random() * 2.5;
    }
    const mouthTo = st.down ? 1 : Math.min(0.95, 0.06 + st.turn * 0.13 + Math.max(0, st.lunge) * 0.3);
    st.mouth += (mouthTo - st.mouth) * Math.min(1, dt * 1.5);
    st.blink = Math.max(0, st.blink - dt);
    if (st.blink <= 0 && Math.random() < dt * 0.15) st.blink = 0.12;
    // susto subliminar: por dois quadros a coisa aparece em negativo, mais perto
    st.glitch = Math.max(0, st.glitch - dt);
    st.nextGlitch -= dt;
    if (st.nextGlitch <= 0 && st.t > 3) {
      st.glitch = 0.07;
      st.nextGlitch = 5 + Math.random() * 7 - fear() * 3;
    }
    for (const p of st.pops) p.t += dt;
    st.pops = st.pops.filter((p) => p.t < 1.2);
    for (const p of dust) { p.y -= p.v * dt; if (p.y < -2) { p.y = H + 2; p.x = Math.random() * W; } }
    if (st.result) return st.result;
    let act = Input.consumeAction();
    Input.consumeBack();
    const tp = Input.consumeTap(W, H);
    if (st.t < 1.0) return null; // entrada
    if (st.phase === 'intro' && !st.msg) { advance(); return null; }
    if (st.msg) {
      if (!st.msg.done) typeStep(st.msg, st.msg.text, dt);
      if (st.msg.final && st.msg.done) {
        st.endT += dt;
        if (st.endT > 2.0 || (act && st.endT > 0.6)) st.result = 'lost';
        return st.result;
      }
      if (act) {
        if (!st.msg.done) { st.msg.chars = [...st.msg.text].length; st.msg.done = true; }
        else advance();
      }
      return null;
    }
    if (st.phase === 'menu') {
      if (!st.prompt.done) typeStep(st.prompt, B.prompt, dt);
      if (tp) {
        // celular: toca direto no comando; tocar fora dele não escolhe nada
        act = false;
        for (let i = 0; i < 4; i++) {
          const x = MX + (i % 2) * 124, y = MY + Math.floor(i / 2) * 22;
          if (tp.x >= x - 2 && tp.x < x + 122 && tp.y >= y - 2 && tp.y < y + 21) {
            st.sel = i;
            act = true;
          }
        }
      }
      const m = navStep(dt);
      if (m) {
        let c = st.sel % 2, r = Math.floor(st.sel / 2);
        if (m.x) c = clamp(c + m.x, 0, 1);
        if (m.y) r = clamp(r + m.y, 0, 1);
        const ns = r * 2 + c;
        if (ns !== st.sel) { st.sel = ns; Sound.bip(600); }
      }
      if (act) {
        choose(st.sel);
        advance();
      }
    }
    return null;
  }

  // =====================================================================
  //  DESENHO
  // =====================================================================
  const BX = 32, BY = 4, BW = 256, BH = 46; // caixa de texto
  const MX = 72, MY = 134; // menu

  // transformação da massa: coordenadas da massa -> tela
  function massT() {
    const t = st.t;
    // respiração irregular (puxa o ar, trava, solta)
    const br = Math.sin(t * 0.9) * 0.012 + Math.max(0, Math.sin(t * 2.3)) * 0.006 * Math.sin(t * 13);
    const s = 1 + st.close * 0.2 + br + Math.max(0, st.lunge) * 0.06 + (st.glitch > 0 ? 0.12 : 0);
    const lx = st.lunge > 0.2 ? Math.sin(t * 40) * st.lunge * 2 : 0;
    return { s, ox: AX - (MW * s) / 2 + lx, oy: AY - MH * s + Math.max(0, st.lunge) * 3 };
  }
  function toScreen(T, x, y) {
    return { x: T.ox + x * T.s, y: T.oy + y * T.s };
  }
  function faceScreen() {
    return toScreen(massT(), FACE_AT.x, FACE_AT.y);
  }

  function box(ctx, x, y, w, h) {
    R(ctx, x, y, w, h, '#cfcbd8');
    R(ctx, x + 1, y + 1, w - 2, h - 2, '#000');
    R(ctx, x + 2, y + 2, w - 4, 1, '#34303e');
    R(ctx, x + 2, y + h - 3, w - 4, 1, '#34303e');
    R(ctx, x + 2, y + 2, 1, h - 4, '#34303e');
    R(ctx, x + w - 3, y + 2, 1, h - 4, '#34303e');
  }
  function heartIcon(ctx, x, y, c) {
    R(ctx, x, y + 1, 2, 2, c); R(ctx, x + 3, y + 1, 2, 2, c);
    R(ctx, x + 1, y, 1, 1, c); R(ctx, x + 3, y, 1, 1, c);
    R(ctx, x, y + 2, 5, 1, c); R(ctx, x + 1, y + 3, 3, 1, c); R(ctx, x + 2, y + 4, 1, 1, c);
  }
  function dropIcon(ctx, x, y, c) {
    R(ctx, x + 2, y, 1, 1, c); R(ctx, x + 1, y + 1, 3, 1, c); R(ctx, x, y + 2, 5, 2, c); R(ctx, x + 1, y + 4, 3, 1, c);
  }
  function bar(ctx, x, y, w, v, max, bgc, fg) {
    R(ctx, x, y, w, 8, '#e8e4f0');
    R(ctx, x + 1, y + 1, w - 2, 6, bgc);
    R(ctx, x + 1, y + 1, Math.round((w - 2) * (v / max)), 6, fg);
    R(ctx, x + 1, y + 1, Math.round((w - 2) * (v / max)), 1, 'rgba(255,255,255,0.25)');
    const s = v + '/' + max;
    Font.drawSmall(ctx, s, x + w - 2 - Font.measureSmall(s), y, '#ffffff');
  }

  // para onde os olhos olham: o menino
  function look(sx, sy) {
    const dx = PX - sx, dy = PY - 30 - sy;
    const m = Math.hypot(dx, dy) || 1;
    return [dx / m, (dy / m) * 0.8];
  }

  function drawMass(ctx) {
    const t = st.t;
    const T = massT();
    const lk = Math.max(0, st.lunge);
    const base = st.stare;
    // braços (atrás da massa)
    for (const a of ARMS) {
      const b = toScreen(T, a.bx, a.by);
      let tx = a.tx + Math.sin(t * 0.8 + a.ph) * 7, ty = a.ty + Math.cos(t * 0.6 + a.ph) * 6;
      // no ataque, os braços da esquerda vão no menino
      if (a.tx < 100) { tx += (PX + 4 - tx) * lk * 0.8; ty += (PY - 26 - ty) * lk * 0.8; }
      Dream.drawArm(ctx, b.x, b.y, tx, ty, t, { ph: a.ph, thick: 2.6, wiggle: 7, open: lk > 0.3 ? 0.2 : 0.6 + Math.sin(t * 1.7 + a.ph) * 0.4, size: 1.1 });
    }
    // pescoços (atrás também)
    for (const s of STALKS) {
      const b = toScreen(T, s.bx, s.by);
      let h = toScreen(T, s.hx + Math.sin(t * 0.5 + s.ph) * 8, s.hy + Math.cos(t * 0.37 + s.ph) * 5);
      if (lk > 0.2) h = { x: h.x + (PX - h.x) * lk * 0.3, y: h.y + (PY - 40 - h.y) * lk * 0.3 };
      s.sx = h.x;
      s.sy = h.y;
      const n = 30;
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const mx = b.x + (h.x - b.x) * k + Math.sin(k * Math.PI) * 10 * Math.sin(t * 0.7 + s.ph);
        const my = b.y + (h.y - b.y) * k - Math.sin(k * Math.PI) * 8;
        R(ctx, mx - 2, my - 2, 4, 4, '#222c52');
      }
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const mx = b.x + (h.x - b.x) * k + Math.sin(k * Math.PI) * 10 * Math.sin(t * 0.7 + s.ph);
        const my = b.y + (h.y - b.y) * k - Math.sin(k * Math.PI) * 8;
        R(ctx, mx - 1, my - 1, 2, 2, '#010103');
      }
    }
    // a massa
    if (st.glitch > 0) {
      ctx.drawImage(negative, Math.round(T.ox), Math.round(T.oy), Math.round(MW * T.s), Math.round(MH * T.s));
      return;
    }
    ctx.drawImage(frames[st.boil], Math.round(T.ox), Math.round(T.oy), Math.round(MW * T.s), Math.round(MH * T.s));
    // cabeças dos pescoços (pretas, com os olhos acesos)
    for (const s of STALKS) {
      const hx = Math.round(s.sx), hy = Math.round(s.sy);
      R(ctx, hx - 5, hy - 5, 11, 11, '#222c52');
      R(ctx, hx - 4, hy - 6, 9, 13, '#222c52');
      R(ctx, hx - 4, hy - 4, 9, 9, '#010103');
      R(ctx, hx - 3, hy - 5, 7, 11, '#010103');
      const [lx, ly] = look(hx, hy);
      const ex = Math.round(lx * 1.5), ey = Math.round(ly);
      R(ctx, hx - 3 + ex, hy - 1 + ey, 2, 1, '#e4e2ee');
      R(ctx, hx + 1 + ex, hy + ey, 2, 1, '#e4e2ee'); // um olho mais baixo que o outro
    }
    // um par de olhos em cada cabeça; piscam fora de ritmo e, quando ela ataca, abrem todos juntos
    for (const d of DOTS) {
      const f = FIG[d.i];
      const hp = headOf(f, st.boil);
      const o = base > 0.85 ? 1 : Math.sin(t * d.sp + d.ph) + base * 1.4 - 0.2;
      if (o < 0.15) continue;
      const p = toScreen(T, hp.x, hp.y);
      const [lx] = look(p.x, p.y);
      const sh = lx < -0.3 ? -1 : lx > 0.3 ? 1 : 0;
      const sz = f.sc >= 1.5 ? 2 : 1;
      const gap = Math.round(1.5 * f.sc);
      ctx.globalAlpha = Math.min(1, o);
      R(ctx, p.x - gap - sz + sh, p.y, sz, sz > 1 ? 1 : 1, '#d4d8f0');
      R(ctx, p.x + gap + sh, p.y, sz, 1, '#d4d8f0');
      ctx.globalAlpha = 1;
    }
    // o rosto
    const fp = toScreen(T, FACE_AT.x, FACE_AT.y);
    const [flx, fly] = look(fp.x, fp.y);
    const cry = Math.min(1, st.turn / 6 + (st.down ? 0.4 : 0));
    paintFace(st.mouth, flx, fly, st.blink > 0, cry);
    // no ataque, o rosto avança na direção dele
    ctx.save();
    ctx.translate(Math.round(fp.x + (PX - fp.x) * lk * 0.1), Math.round(fp.y + lk * 4));
    ctx.rotate(st.tilt);
    ctx.drawImage(faceC, -FW / 2, -FCY);
    ctx.restore();
  }

  function emotion() {
    const r = st.hp / st.max;
    return r > 0.6 ? 0 : r > 0.3 ? 1 : 2;
  }
  function drawCard(ctx) {
    const em = emotion();
    const t = st.t;
    const col = em === 0 ? '#b0222c' : em === 1 ? '#d23a2a' : Math.floor(t * 8) % 2 ? '#e8e4f0' : '#c0202a';
    const j = em + st.hurt * 6;
    const jx = Math.round((Math.random() * 2 - 1) * j * 0.6), jy = Math.round((Math.random() * 2 - 1) * j * 0.4);
    R(ctx, CX, CY, CW, CH, col);
    R(ctx, CX + 2, CY + 2, CW - 4, CH - 4, '#0c0a10');
    // emoção
    const lab = ['COM MEDO', 'APAVORADO', 'EM PÂNICO'][em];
    R(ctx, CX + 5, CY + 4, CW - 10, 11, '#d8d4e0');
    R(ctx, CX + 6, CY + 5, CW - 12, 9, '#141018');
    Font.drawSmall(ctx, lab, CX + Math.round((CW - Font.measureSmall(lab)) / 2), CY + 5, '#f0ecf4');
    // retrato (tremendo; respiração curta)
    R(ctx, CX + 5, CY + 17, CW - 10, 40, '#2c2932');
    const r = rng(Math.floor(t * 6) * 31 + 7);
    for (let i = 0; i < 50; i++) R(ctx, CX + 5 + r() * (CW - 11), CY + 17 + r() * 39, 1, 1, r() < 0.5 ? '#3a3741' : '#211f26');
    const blink = (t % (3.4 - em * 0.9)) < 0.14 || st.hurt > 0.2;
    const jit = em === 2 ? Math.floor(t * 9) % 4 : 0;
    const img = portrait(em, blink, jit);
    const bp = 1.2 - em * 0.35;
    const bob = (t % bp) < bp * 0.5 ? 0 : 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(CX + 5, CY + 17, CW - 10, 40);
    ctx.clip();
    ctx.drawImage(img, CX + 9 + jx, CY + 17 + jy + bob);
    if (st.hurt > 0) {
      ctx.fillStyle = `rgba(200,30,40,${st.hurt})`;
      ctx.fillRect(CX + 5, CY + 17, CW - 10, 40);
    }
    ctx.restore();
    // vida e fôlego
    heartIcon(ctx, CX + 5, CY + 62, '#e0404a');
    bar(ctx, CX + 12, CY + 61, CW - 17, st.hp, st.max, '#3a1014', '#d0343e');
    dropIcon(ctx, CX + 5, CY + 72, '#3cc0b8');
    bar(ctx, CX + 12, CY + 71, CW - 17, st.br, st.brMax, '#0e2a2a', '#36aaa2');
    Font.drawSmall(ctx, 'você', CX + Math.round((CW - Font.measureSmall('você')) / 2), CY + CH - 9, '#8a8494');
  }

  function drawMenu(ctx) {
    const on = st.phase === 'menu';
    const low = st.hp / st.max < 0.3;
    for (let i = 0; i < 4; i++) {
      const x = MX + (i % 2) * 124, y = MY + Math.floor(i / 2) * 22;
      box(ctx, x, y, 120, 19);
      let label = B.commands[i];
      if (low && Math.random() < 0.07) label = Math.random() < 0.5 ? '...' : '???';
      const sel = on && st.sel === i;
      const lw = Font.measure(label);
      Font.draw(ctx, label, x + Math.round((120 - lw) / 2) + (sel ? 4 : 0), y + 6, sel ? '#f4f0f8' : on ? '#8a8494' : '#3e3a46');
      if (sel) heartIcon(ctx, x + Math.round((120 - lw) / 2) - 6 + Math.round(Math.sin(st.t * 6)), y + 7, '#c02a36');
    }
  }

  function drawText(ctx) {
    box(ctx, BX, BY, BW, BH);
    let text = null, chars = 0, done = false;
    if (st.msg) { text = st.msg.text; chars = st.msg.chars; done = st.msg.done; }
    else if (st.phase === 'menu') { text = B.prompt; chars = st.prompt.chars; }
    if (!text) return;
    const lines = Font.wrap(text, 29);
    let left = chars;
    lines.slice(0, 4).forEach((ln, i) => {
      const arr = [...ln];
      const n = Math.max(0, Math.min(arr.length, left));
      left -= arr.length + 1;
      Font.draw(ctx, arr.slice(0, n).join(''), BX + 8, BY + 7 + i * 10, '#e8e4f0');
    });
    if (st.msg && done && !st.msg.final && Math.floor(st.t * 2.5) % 2 === 0) {
      ctx.fillStyle = '#e8e4f0';
      const ax = BX + BW - 12, ay = BY + BH - 8;
      ctx.fillRect(ax, ay, 5, 1); ctx.fillRect(ax + 1, ay + 1, 3, 1); ctx.fillRect(ax + 2, ay + 2, 1, 1);
    }
  }

  // mãos vindo das bordas, como no corredor
  const EDGE = [[-12, 30, 34, 58, 0.4], [-14, 100, 22, 112, 3.3], [W + 14, 170, 300, 160, 4.6]];

  function render(ctx) {
    if (!st) return;
    const sh = st.shake;
    const dx = Math.round((Math.random() * 2 - 1) * sh), dy = Math.round((Math.random() * 2 - 1) * sh);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.drawImage(bg, 0, 0);
    for (const p of dust) {
      ctx.globalAlpha = p.a;
      R(ctx, p.x, p.y, 1, 1, '#3e4a74');
    }
    ctx.globalAlpha = 1;
    for (const [ax, ay, bx, by, ph] of EDGE)
      Dream.drawArm(ctx, ax, ay, bx + Math.sin(st.t * 0.7 + ph) * 8, by + Math.cos(st.t * 0.5 + ph) * 6, st.t, { ph, thick: 3, wiggle: 6, open: 0.8, size: 1.1 });
    drawMass(ctx);
    // escuridão por cima de tudo (bordas quase pretas; com pouca vida, pulsa vermelho)
    const f = fear();
    const g = ctx.createRadialGradient(W / 2 + 10, H / 2, 30, W / 2, H / 2, 190);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (f > 0.55) {
      const pu = (Math.sin(st.t * (4 + f * 4)) + 1) / 2;
      ctx.fillStyle = `rgba(90,0,10,${(f - 0.55) * 0.35 * pu})`;
      ctx.fillRect(0, 0, W, H);
    }
    drawMenu(ctx);
    drawCard(ctx);
    drawText(ctx);
    for (const p of st.pops) {
      const a = Math.min(1, (1.2 - p.t) * 2);
      Font.draw(ctx, p.text, p.x - Font.measure(p.text) / 2, p.y - p.t * 14, p.color, { alpha: a, shadow: '#000' });
    }
    ctx.restore();
    if (st.flash > 0) {
      ctx.fillStyle = `rgba(200,20,30,${st.flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    // entrada: faixas pretas abrindo
    if (st.t < 1.0) {
      const k = 1 - st.t / 1.0;
      for (let y = 0; y < H; y += 6) {
        const w = Math.round(W * k * k);
        R(ctx, (y / 6) % 2 ? 0 : W - w, y, w, 6, '#000');
      }
      if (st.t < 0.12) R(ctx, 0, 0, W, H, '#ffffff');
    }
  }

  return {
    open,
    close,
    update,
    render,
    get active() { return active; },
    get showingText() { return !!(st && st.msg); },
    get hp() { return st ? st.hp : 0; },
    // teste: põe a luta num momento específico
    debugSet(o) { if (st) Object.assign(st, o); },
  };
})();
