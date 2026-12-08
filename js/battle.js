// A batalha do sonho: por turnos, contra uma coisa sem nome. Não dá pra vencer.
// Ela é o medo de não ser escolhido: a multidão do corredor fundida num monte só,
// sem rosto, só um sorriso torto de dentes demais e olhos em fenda que não saem de você.
// Na primeira derrota o coração quebra e alguém pergunta se você quer voltar.
window.Battle = (function () {
  const C = window.CONFIG;
  const W = C.W, H = C.H;
  const B1 = C.BATTLE, B2 = C.BATTLE2, DET = C.DETERMINATION;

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
  const rand = (n) => (Math.random() * n) | 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  // ---------------- textos ----------------
  const SHORT_VOICES = C.INTRUSIVE.filter((v) => [...v].length <= 40).concat(C.BATTLE.voices || []);
  const BG_WORDS = C.INTRUSIVE.filter((v) => [...v].length <= 34);
  // "de"/"em" + nome: daquilo, nisso, da coisa, no que sobrou...
  const CONTRACT = {
    de: { o: 'do', a: 'da', aquilo: 'daquilo', aquela: 'daquela', isso: 'disso', essa: 'dessa' },
    em: { o: 'no', a: 'na', aquilo: 'naquilo', aquela: 'naquela', isso: 'nisso', essa: 'nessa' },
  };
  function nameAfter(prep, name) {
    const [first, ...rest] = name.split(' ');
    const c = CONTRACT[prep][first];
    return c ? [c, ...rest].join(' ') : prep + ' ' + name;
  }
  function fmt(s, D) {
    let out = s.replace(/\b(de|em) \{X\}|\{X\}/g, (m, prep) => {
      const n = deal(C.BATTLE_NAMES);
      return prep ? nameAfter(prep, n) : n;
    });
    out = out.replace(/\{V\}/g, () => pick(SHORT_VOICES));
    if (D != null) out = out.replace(/\{D\}/g, String(D));
    return out.charAt(0).toUpperCase() + out.slice(1);
  }
  // o texto da luta atual (a segunda usa os dela quando tem)
  function T(key) {
    return st && st.round === 2 && B2[key] ? B2[key] : B1[key];
  }
  // sorteia sem repetir até a lista acabar
  const decks = new Map();
  function deal(arr) {
    let d = decks.get(arr);
    if (!d || !d.order.length) {
      const order = arr.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
      const last = d ? d.last : -1;
      if (order.length > 1 && order[order.length - 1] === last) [order[0], order[order.length - 1]] = [order[order.length - 1], order[0]];
      d = { order, last };
      decks.set(arr, d);
    }
    d.last = d.order.pop();
    return arr[d.last];
  }

  // =====================================================================
  //  FUNDO (pré-desenhado): breu com dithering. Na volta, fica vermelho.
  // =====================================================================
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function buildBg(a, b, seed) {
    return Pre.make(W, H, (x) => paintBg(x, a, b, seed));
  }
  function paintBg(x, a, b, seed) {
    const img = x.createImageData(W, H);
    const d = img.data;
    const r = rng(seed);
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
  }
  const BG1 = buildBg([2, 2, 6], [16, 22, 44], 41);
  const BG2 = buildBg([4, 0, 1], [50, 6, 12], 43);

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
  const frames = [];
  let negative = null;
  function paintMass(x, k) {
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
  }
  for (let k = 0; k < BOIL; k++) frames.push(Pre.make(MW, MH, (x) => paintMass(x, k)));
  // o negativo sai do primeiro quadro: contorno (cor 34,44,84) vira preto, o resto vira branco
  negative = Pre.make(MW, MH, (nx) => {
    const src = Pre.ctx(frames[0]).getImageData(0, 0, MW, MH).data;
    const ni = nx.createImageData(MW, MH);
    for (let i = 0; i < MW * MH; i++) {
      if (!src[i * 4 + 3]) continue;
      const v = src[i * 4] === 34 ? 0 : 214;
      ni.data[i * 4] = v; ni.data[i * 4 + 1] = v - 6; ni.data[i * 4 + 2] = v + 8; ni.data[i * 4 + 3] = 255;
    }
    nx.putImageData(ni, 0, 0);
  });

  // olhos: um par em cada cabeça que dá pra ver (menos onde fica o sorriso)
  const DOTS = [];
  FIG.forEach((f, i) => {
    const h = headOf(f, 0);
    if (Math.abs(h.x - MW / 2) < 64 && h.y > 50 && h.y < 150) return;
    if (h.y < 6 || h.y > MH - 30 && f.sc < 1.5) return;
    DOTS.push({ i, ph: f.ph, sp: f.sp });
  });

  // =====================================================================
  //  O ROSTO: não tem rosto. Só o que brilha no escuro: olhos em fenda,
  //  tortos, e um sorriso largo demais, de dentes demais, rasgado nos cantos.
  // =====================================================================
  const FW = 150, FH = 120, FCX = 75, FEY = 30; // FEY = altura dos olhos
  const faceC = Pre.scratch(FW, FH);
  const faceX = Pre.ctx(faceC);
  const faceImg = faceX.createImageData(FW, FH);
  const fd = faceImg.data;
  function fpx(x, y, c, a) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= FW || y >= FH) return;
    const i = (y * FW + x) * 4;
    fd[i] = c[0]; fd[i + 1] = c[1]; fd[i + 2] = c[2]; fd[i + 3] = a == null ? 255 : a;
  }
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const FC = {
    tooth: hex('#e6e0cc'), toothS: hex('#a69e8a'), tip: hex('#fffbef'), blood: hex('#a0182c'), bloodD: hex('#5e0c18'),
    gum: hex('#520f1c'), in1: hex('#2c0711'), in2: hex('#150208'), throat: [0, 0, 0], tongue: hex('#3e0f1a'),
    drool: hex('#7c6c80'), crack: hex('#3c0a15'), crackL: hex('#82182a'), eye: hex('#f2f0e2'), eyeS: hex('#b9b6aa'),
    halo: hex('#23232f'), pupil: hex('#09070b'), pupilR: hex('#d4162e'), lid: hex('#4c4a5c'), tear: hex('#6e0a1a'),
    inner: hex('#8e8676'),
  };
  // dentes: tortos, de tamanhos diferentes, alguns faltando, alguns quebrados
  function genTeeth(seed, n, lenMin, lenMax, crook, missing, blood) {
    const r = rng(seed);
    const out = [];
    for (let i = 0; i < n; i++) {
      const miss = r() < missing;
      const u = (i + 0.5 + (r() - 0.5) * 0.4) / n;
      const mid = Math.sin(Math.PI * u);
      let len = Math.round(lenMin + (lenMax - lenMin) * (0.45 * mid + 0.55 * r()));
      if (r() < 0.1) len = 2; // quebrado
      const w = 2 + ((r() * 2.6) | 0);
      const sk = (r() - 0.5) * crook;
      const bl = r() < blood;
      if (!miss) out.push({ u, w, len, sk, bl });
    }
    return out;
  }
  const TEETH = {
    1: { up: genTeeth(11, 18, 3, 7, 2.4, 0.06, 0), lo: genTeeth(23, 17, 3, 6, 2.2, 0.08, 0), inner: [] },
    2: { up: genTeeth(31, 25, 4, 11, 3.4, 0.05, 0.3), lo: genTeeth(47, 23, 4, 9, 3.2, 0.07, 0.25), inner: genTeeth(59, 15, 2, 5, 2, 0.2, 0.2) },
  };
  // rasgos que continuam o sorriso pra fora da boca
  function genCrack(seed, n, dir) {
    const r = rng(seed);
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      x += dir;
      const q = r();
      if (q < 0.52) y -= 1;
      else if (q < 0.6) y += 1;
      pts.push([x, y, r() < 0.25]);
    }
    return pts;
  }
  const CRACKS = {
    1: { l: genCrack(5, 9, -1), r: genCrack(6, 8, 1) },
    2: { l: genCrack(7, 27, -1), r: genCrack(8, 24, 1) },
  };
  const EYES1 = [
    { x: FCX - 24, y: FEY + 2, L: 12, h: 3.2, a: 0.36 },
    { x: FCX + 21, y: FEY - 2, L: 14, h: 3.6, a: -0.42 },
    // um olho pequeno a mais, embaixo, que só abre quando ela ataca
    { x: FCX + 39, y: FEY + 12, L: 5, h: 1.9, a: -0.15, extra: 1, ph: 0.5, sp: 0.9 },
  ];
  const EYES2 = EYES1.concat([
    { x: FCX - 1, y: FEY - 14, L: 6, h: 2.3, a: 1.5, extra: 1, ph: 1.7, sp: 0.7 },
    { x: FCX - 46, y: FEY - 8, L: 6, h: 2, a: 0.62, extra: 1, ph: 3.1, sp: 1.1 },
    { x: FCX + 47, y: FEY - 15, L: 5, h: 1.9, a: -0.7, extra: 1, ph: 4.4, sp: 0.8 },
    { x: FCX - 38, y: FEY + 13, L: 4, h: 1.6, a: 0.2, extra: 1, ph: 5.2, sp: 1.3 },
    { x: FCX + 9, y: FEY - 23, L: 4, h: 1.5, a: -0.3, extra: 1, ph: 2.4, sp: 1.6 },
  ]);

  function paintEye(e, open, lx, ly, r2) {
    const hh = e.h * open;
    const ca = Math.cos(e.a), sa = Math.sin(e.a);
    if (hh < 0.7) {
      // fechado: só um risco
      for (let u = -e.L + 1; u <= e.L - 1; u++) fpx(e.x + u * ca - 0.5, e.y + u * sa - 0.5, FC.lid);
      return;
    }
    const pu = clamp(lx * 0.5, -0.45, 0.45) * e.L, pv = clamp(ly, -0.5, 0.5) * hh * 0.4;
    const ext = e.L + 2;
    for (let y = Math.floor(e.y - ext); y <= Math.ceil(e.y + ext); y++)
      for (let x = Math.floor(e.x - ext); x <= Math.ceil(e.x + ext); x++) {
        const dx = x + 0.5 - e.x, dy = y + 0.5 - e.y;
        const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
        const s = u / e.L;
        if (Math.abs(s) > 1.1) continue;
        // pálpebra de cima pesada (reta), a de baixo curva: um sorriso de olho
        const half = hh * Math.pow(Math.max(0, 1 - s * s), 0.85) * (v < 0 ? 0.7 : 1);
        if (Math.abs(v) <= half + 0.3) {
          let c = v > half * 0.55 ? FC.eyeS : FC.eye;
          const dp = Math.abs(u - pu);
          if (r2) {
            if (dp < 1.7) c = dp < 0.7 && Math.abs(v - pv) < 1.2 ? FC.pupil : FC.pupilR;
          } else if (dp < (e.extra ? 0.6 : 1.05)) c = FC.pupil;
          fpx(x, y, c);
        } else if (Math.abs(v) <= half + 1.4) fpx(x, y, FC.halo);
      }
  }

  // o: { open, lx, ly, blink, stare, round, t, grow, smile }
  // o escuro por trás (sem forma de rosto: só um breu mais fundo, de borda rasgada)
  const back = new Uint8Array(FW * FH);
  (function buildBack() {
    for (let y = 0; y < FH; y++)
      for (let x = 0; x < FW; x++) {
        const dx = (x + 0.5 - FCX) / 66, dy = (y + 0.5 - (FEY + 16)) / 46;
        const ang = Math.atan2(dy, dx);
        const rr = 1 + 0.1 * Math.sin(ang * 5 + 1) + 0.06 * Math.sin(ang * 11 + 2);
        const q = Math.sqrt(dx * dx + dy * dy) / rr;
        if (q < 0.82) back[y * FW + x] = 2;
        else if (q < 1 && (q - 0.82) / 0.18 * 16 < BAYER[(y & 3) * 4 + (x & 3)]) back[y * FW + x] = 1;
      }
  })();
  function paintFace(o) {
    fd.fill(0);
    for (let i = 0; i < FW * FH; i++) if (back[i]) { const k = i * 4; fd[k] = 1; fd[k + 1] = 1; fd[k + 2] = 3; fd[k + 3] = 255; }
    const r2 = o.round === 2;
    const TT = TEETH[o.round];
    const GW = (r2 ? 56 : 46) * o.grow;
    const xL = Math.round(FCX - GW), xR = Math.round(FCX + GW + 2);
    const yl = FEY + 26, yr = FEY + (r2 ? 13 : 18); // o canto direito sobe: sorriso torto
    const sag = 8 + o.smile * 5;
    const G = r2 ? 34 : 26;
    const GAP = r2 ? 9 : 7; // fechada, os dentes ficam cerrados, ponta com ponta
    const n = xR - xL;
    const U = new Array(n + 1), Lw = new Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const u = i / n, sn = Math.sin(Math.PI * u);
      const base = yl + (yr - yl) * u + sag * sn;
      U[i] = Math.round(base - 1.5 * sn);
      Lw[i] = Math.round(base + 1 + (GAP + o.open * G) * Math.pow(sn, 0.8));
    }
    // por dentro: carne escura, garganta preta
    for (let i = 0; i <= n; i++) {
      const x = xL + i, u = i / n;
      const span = Math.max(1, Lw[i] - U[i]);
      for (let y = U[i] + 1; y < Lw[i]; y++) {
        const d = (y - U[i]) / span;
        let c = d < 0.14 || d > 0.86 ? FC.in1 : FC.in2;
        if (o.open > 0.25 && Math.abs(u - 0.5) < 0.17 * o.open + 0.03 && d > 0.28 && d < 0.78) c = FC.throat;
        if (o.open > 0.3 && Math.abs(u - 0.46) < 0.15 && d > 0.8) c = FC.tongue;
        fpx(x, y, c);
      }
      {
        fpx(x, U[i], FC.gum);
        fpx(x, Lw[i], FC.gum);
      }
    }
    // baba esticando entre os dentes
    if (o.open > 0.16 && o.open < 0.8) {
      for (const su of [0.27, 0.46, 0.69]) {
        const i = Math.round(su * n), x0 = xL + i;
        const top = U[i] + 3, bot = Lw[i] - 2;
        for (let y = top; y < bot; y++) {
          const k = (y - top) / Math.max(1, bot - top);
          if (o.open > 0.45 && k > 0.38 && k < 0.62 && (y & 1)) continue;
          fpx(x0 + Math.round(Math.sin(k * Math.PI) * 1.2), y, FC.drool, 210);
        }
      }
    }
    // dentes
    const tooth = (t, up, lipOff, inner) => {
      const i = clamp(Math.round(t.u * n), 0, n);
      const x0 = xL + i + 0.5;
      const lip = up ? U[i] + lipOff : Lw[i] - lipOff;
      // com a boca fechada, cada fileira só vai até o meio
      const len = inner ? t.len : Math.max(1, Math.min(t.len, Math.ceil((Lw[i] - U[i]) / 2) + (up ? 1 : 0)));
      for (let k = 0; k < len; k++) {
        const hw = (t.w / 2) * (1 - k / len);
        const c = x0 + t.sk * (k / len);
        const y = up ? lip + k : lip - k;
        const a = Math.round(c - hw), b = Math.max(a, Math.round(c + hw) - 1);
        for (let x = a; x <= b; x++) {
          let col = inner ? FC.inner : x === a && b > a ? FC.toothS : FC.tooth;
          if (k === len - 1 && !inner) col = FC.tip;
          if (t.bl && k >= len * 0.45) col = k === len - 1 ? FC.blood : FC.bloodD;
          fpx(x, y, col);
        }
      }
    };
    for (const t of TT.lo) tooth(t, false, 0);
    if (o.open > 0.28) for (const t of TT.inner) tooth(t, true, 4, true);
    for (const t of TT.up) tooth(t, true, 0);
    // rasgos nos cantos (na volta, vão até os olhos e pingam)
    const CR = CRACKS[o.round];
    const crack = (pts, ox, oy) => {
      pts.forEach(([cx, cy, lit], k) => {
        fpx(ox + cx, oy + cy, lit ? FC.crackL : FC.crack);
        if (r2 && k % 7 === 3) {
          const drip = 2 + ((Math.sin(o.t * 0.9 + k) + 1) * 2) | 0;
          for (let j = 1; j <= drip; j++) fpx(ox + cx, oy + cy + j, FC.tear);
        }
      });
    };
    crack(CR.l, xL, yl);
    crack(CR.r, xR, yr);
    // olhos
    const eyes = r2 ? EYES2 : EYES1;
    for (const e of eyes) {
      let op;
      if (!e.extra) op = o.blink ? 0.12 : 0.5 + 0.5 * o.stare;
      else if (!r2) op = o.stare > 0.8 ? (o.stare - 0.8) * 5 : 0;
      else op = o.blink ? 0 : clamp(Math.sin(o.t * e.sp + e.ph) * 1.6 + 0.6 + o.stare * 0.5, 0, 1);
      paintEye(e, op, o.lx, o.ly, r2);
    }
    // na volta, os olhos de cima choram preto-vermelho
    if (r2) {
      for (const [ex, ey, len] of [[FCX - 22, FEY + 5, 12], [FCX - 17, FEY + 4, 7], [FCX + 17, FEY + 2, 15], [FCX + 26, FEY - 1, 9]])
        for (let j = 0; j < len; j++) fpx(ex, ey + j, FC.tear, j > len - 3 ? 150 : 255);
    }
    faceX.putImageData(faceImg, 0, 0);
  }

  // pescoços compridos que saem da massa e encaram você
  const STALKS1 = [
    { bx: 70, by: 104, hx: 24, hy: 56, ph: 0.4 },
    { bx: 206, by: 96, hx: 246, hy: 40, ph: 2.2 },
  ];
  const STALKS2 = STALKS1.concat([
    { bx: 60, by: 140, hx: 6, hy: 120, ph: 3.6 },
    { bx: 224, by: 140, hx: 268, hy: 124, ph: 5.1 },
  ]);
  // braços que saem da massa (coordenadas da massa -> alvo na tela)
  const ARMS1 = [
    { bx: 40, by: 150, tx: -30, ty: 150, ph: 0.2 },
    { bx: 56, by: 118, tx: -20, ty: 92, ph: 1.3 },
    { bx: 80, by: 84, tx: 10, ty: 64, ph: 2.6 },
    { bx: 232, by: 140, tx: 330, ty: 150, ph: 3.4 },
    { bx: 220, by: 108, tx: 326, ty: 80, ph: 4.4 },
    { bx: 196, by: 72, tx: 300, ty: 34, ph: 5.2 },
  ];
  const ARMS2 = ARMS1.concat([
    { bx: 100, by: 60, tx: 40, ty: 20, ph: 0.9 },
    { bx: 170, by: 50, tx: 250, ty: 10, ph: 2.9 },
    { bx: 140, by: 40, tx: 150, ty: -10, ph: 4.0 },
  ]);

  // =====================================================================
  //  RETRATO DO MENINO (carta da esquerda): quase sem cor, desenhado em pixel
  //  0 = com medo, 1 = apavorado, 2 = em pânico, 3 = olhos fechados, cansado
  // =====================================================================
  const PW = 44, PH = 40;
  const PCOL = {
    k: '#0b0a0e', h: '#19171d', H: '#3d3a45', s: '#c2bdc7', S: '#9792a0', d: '#66616f',
    w: '#efebf3', e: '#0b0a0e', m: '#29252f', n: '#b8b3bf', t: '#aab8ca', p: '#37323f', l: '#767082',
  };
  const portCache = {};
  function portrait(kind, blink, jit) {
    if (kind === 3) blink = true;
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
    // cabelo: cachos pequenos e definidos, rente à cabeça (sem volume)
    const hairline = (X) => 11 + clamp((Math.abs(X + 0.5 - cx) - 5) / 4, 0, 1) * 7;
    for (let y = 0; y < PH; y++)
      for (let X = 0; X < PW; X++) if (inE(X, y, cx, 14, 11.8, 9.8) && y + 0.5 < hairline(X)) set(X, y, 'h');
    const curls = [];
    for (let i = 0; i <= 11; i++) {
      const a = Math.PI * (0.96 + (i * 1.08) / 11); // contorno da cabeça, de orelha a orelha
      curls.push([cx + Math.cos(a) * 11.6, 14 + Math.sin(a) * 9.6, i % 2 ? 2.2 : 2.6]);
    }
    // franjinha de cachos caindo na testa, costeletas e cachos de dentro
    curls.push([15.6, 11.4, 2.1], [20, 12.2, 2.2], [24.6, 12.1, 2.2], [28.8, 11.3, 2.1], [10.3, 18.4, 2], [33.7, 18.4, 2]);
    const inner = [[16.5, 7, 2.2], [22, 5.8, 2.3], [27.5, 7, 2.2], [13.6, 10.2, 2], [30.4, 10.2, 2], [19.2, 9.4, 2], [25, 9.3, 2]];
    for (const [bx, by, r] of curls)
      for (let y = 0; y < PH; y++) for (let X = 0; X < PW; X++) if (inE(X, y, bx, by, r, r)) set(X, y, 'h');
    const isHair = (X, Y) => 'hH'.includes(get(X, Y));
    const all = curls.concat(inner);
    // a separação entre um cacho e outro (embaixo, à direita) e o brilho em "c" (em cima, à esquerda)
    for (const [bx, by, r] of all)
      for (let a = 15; a <= 105; a += 18) {
        const X = Math.round(bx + Math.cos((a * Math.PI) / 180) * (r - 0.3) - 0.5), Y = Math.round(by + Math.sin((a * Math.PI) / 180) * (r - 0.3) - 0.5);
        if (isHair(X, Y) && isHair(X + 1, Y) && isHair(X - 1, Y) && isHair(X, Y + 1) && isHair(X, Y - 1)) set(X, Y, 'k');
      }
    for (const [bx, by, r] of all)
      for (let a = 195; a <= 290; a += 24) {
        const X = Math.round(bx + Math.cos((a * Math.PI) / 180) * (r - 0.9) - 0.5), Y = Math.round(by + Math.sin((a * Math.PI) / 180) * (r - 0.9) - 0.5);
        if (get(X, Y) === 'h') set(X, Y, 'H');
      }
    // sombra do cabelo na testa
    for (let y = 1; y < PH; y++) for (let X = 0; X < PW; X++) if (get(X, y) === 's' && 'hHk'.includes(get(X, y - 1))) set(X, y, 'S');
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
    const wide = kind === 1 || kind === 2;
    // sobrancelhas: a ponta de dentro sobe (preocupado); quanto pior, mais alto e mais torto
    const bBase = [17, 16, 15, 17][kind], bRise = [1.2, 2, 3, 1.6][kind];
    for (const [sd, c] of [[-1, E[0]], [1, E[1]]]) {
      for (let i = -3; i <= 3; i++) {
        const X = c - sd * i; // i cresce na direção do nariz
        set(X, Math.round(bBase - ((i + 3) / 6) * bRise), 'k');
      }
      if (kind === 2) set(c - sd * 4, bBase - bRise + 1, 'k'); // franze no meio
    }
    if (blink) {
      // olhos fechados (apertados de medo, ou só cansados)
      for (const c of E) {
        for (let X = c - 2; X <= c + 2; X++) set(X, 21, 'k');
        set(c - 3, 20, 'k'); set(c + 3, 20, 'k');
        if (kind === 1 || kind === 2) { set(c - 2, 22, 'k'); set(c + 2, 22, 'k'); }
        if (kind === 3) for (let X = c - 1; X <= c + 1; X++) set(X, 23, 'S'); // olheira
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
    } else if (kind === 2) {
      for (let X = 19; X <= 25; X++) { set(X, 29, 'k'); set(X, 34, 'k'); }
      for (let Y = 30; Y <= 33; Y++) { set(18, Y, 'k'); set(26, Y, 'k'); for (let X = 19; X <= 25; X++) set(X, Y, 'm'); }
      for (let X = 19; X <= 25; X++) set(X, 30, 'n'); // dentes de cima
    } else {
      // cansado: a boca só entreaberta
      for (let X = 21; X <= 23; X++) set(X, 30, 'k');
      set(20, 31, 'k'); set(24, 31, 'k');
      for (let X = 21; X <= 23; X++) set(X, 31, 'm');
    }
    // lágrimas
    if (kind >= 1) {
      const len = kind === 1 ? 4 : kind === 2 ? 10 : 8;
      for (const X of [E[0] - 3, E[1] + 3]) for (let Y = 23; Y < 23 + len; Y++) if (get(X, Y) !== 'k') set(X, Y, 't');
    }
    // pinta
    const c = Pre.make(PW, PH, (x) => {
      for (let y = 0; y < PH; y++)
        for (let X = 0; X < PW; X++) {
          const ch = g[y][X];
          if (ch === '.') continue;
          x.fillStyle = PCOL[ch];
          x.fillRect(X, y, 1, 1);
        }
    });
    portCache[key] = c;
    return c;
  }
  // a carta fica aqui; tudo que mira "nele" mira nela
  const CX = 4, CY = 88, CW = 62, CH = 88;
  const PX = CX + 31, PY = CY + 52;

  // ---------------- a faca ----------------
  const KA = -0.2; // ângulo da lâmina (aponta pra cima, pra direita)
  const KTIP = { x: 28, y: 3 };
  const knife = Pre.make(32, 12, (x) => {
    const ca = Math.cos(KA), sa = Math.sin(KA);
    const P = (i, off, c) => {
      x.fillStyle = c;
      x.fillRect(Math.round(1 + i * ca - off * sa), Math.round(8.6 + i * sa + off * ca), 1, 1);
    };
    for (let i = 0; i <= 6; i++) { P(i, 0, '#3a2a22'); P(i, 1, '#22160f'); }
    for (let o = -1; o <= 2; o++) P(7, o, '#6c6a76');
    for (let i = 8; i <= 27; i++) {
      if (i < 26) P(i, 0, '#a7abb9');
      P(i, i < 26 ? 1 : 0, i >= 26 ? '#ffffff' : '#eef0f8');
      if (i < 20) P(i, -1, '#6f7382');
    }
  });

  // ---------------- poeira ----------------
  const dust = [];
  for (let i = 0; i < 26; i++) dust.push({ x: Math.random() * W, y: Math.random() * H, v: 2 + Math.random() * 5, a: 0.2 + Math.random() * 0.4 });

  // =====================================================================
  //  FLUXO
  // =====================================================================
  function fresh(round) {
    const r2 = round === 2;
    st = {
      round,
      t: 0,
      phase: 'intro',
      hp: 80,
      max: 80,
      br: r2 ? 20 : 30,
      brMax: 30,
      turn: 0,
      sel: 0,
      selT: 0,
      queue: [],
      msg: null,
      shake: 0,
      flash: 0,
      lunge: 0,
      stare: 0.3, // quanto os olhos estão abertos
      hurt: 0,
      pops: [],
      parts: [],
      endT: 0,
      result: null,
      close: r2 ? 0.3 : 0, // a coisa chega mais perto a cada turno
      closeTo: r2 ? 0.3 : 0,
      boil: 0,
      boilT: 0,
      glitch: 0,
      sub: 0,
      nextGlitch: 4 + Math.random() * 4,
      tilt: 0.12,
      tiltT: 2,
      mouth: 0.05,
      laugh: 0,
      talk: false,
      shut: false,
      blink: 0,
      down: false,
      stab: null,
      ebar: null,
      words: [],
      nextWord: 1,
      big: null,
      nextBig: 3,
      nav: { x: 0, y: 0, rep: 0 },
      prompt: { chars: 0, acc: 0, done: false },
    };
  }
  function open() {
    active = true;
    fresh(1);
    for (const s of B1.intro) say(fmt(s));
    Sound.battleStart(1);
  }
  function close() {
    active = false;
    st = null;
    Sound.dreamStop(true);
    Sound.detStop();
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
    st.talk = false;
    while (st.queue.length) {
      const it = st.queue.shift();
      if (it.fn) { it.fn(); continue; }
      st.msg = { text: it.text, chars: 0, acc: 0, done: false, final: !!it.final };
      if (it.fx) it.fx();
      return;
    }
    st.phase = 'menu';
    st.selT = 0;
    st.prompt = { chars: 0, acc: 0, done: false };
  }

  // a faca: puxa, avança, crava
  function startStab(onHit) {
    const f = faceScreen(massT());
    st.stab = { t: 0, hit: onHit, done: false, tx: f.x - 8 + rand(16), ty: f.y + 8 + rand(10) };
  }
  function splash(x, y, n, cols) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 90;
      st.parts.push({ x, y, vx: Math.cos(a) * v + 30, vy: Math.sin(a) * v - 40, life: 0.5 + Math.random() * 0.5, t: 0, c: pick(cols) });
    }
  }
  function selfHurt(n) {
    st.hp = Math.max(1, st.hp - n);
    st.hurt = 0.3;
    st.flash = 0.6;
    pop('-' + n, PX, CY + 8, '#ff5060');
    Sound.hitHurt();
  }

  function choose(i) {
    st.phase = 'msgs';
    Sound.confirm();
    const r2 = st.round === 2;
    if (i === 0) {
      // às vezes parece que doeu. nunca dói.
      const fake = Math.random() < (r2 ? 0.55 : 0.45);
      const D = 12 + rand(29);
      say(fmt(deal(B1.attack)), () => startStab(() => {
        const f = faceScreen(massT());
        if (fake) {
          const bx = Math.round(clamp(f.x - 35, 72, W - 74));
          pop(String(D), bx + 70 + 6 + Font.measure(String(D)) / 2, 54, '#ff4050');
          st.ebar = { a: 4, v: st.ebar ? st.ebar.v : 1, to: Math.max(0.15, 1 - D / 90) };
          st.stare = 1;
        } else {
          pop('0', f.x, f.y - 22, '#e8e4f0');
          st.stare = 1;
          st.laugh = 0.9;
        }
      }));
      if (fake) {
        say(fmt(B1.fake[0], D));
        const after = deal(T('fakeAfter'));
        say(fmt(after), () => {
          if (st.ebar) { st.ebar.to = 1; st.ebar.a = 2.5; }
          st.laugh = 1.4;
          Sound.bip(150);
          if (r2 && /corte|golpe|a sua, não/.test(after)) selfHurt(3 + rand(4));
        });
      } else {
        const line = deal(T('fight'));
        say(fmt(line), () => {
          Sound.hitDull();
          st.shake = 1.5;
          if (r2 && /corte|golpe/.test(line)) selfHurt(3 + rand(4));
        });
      }
    } else if (i === 1) {
      if (st.br >= 10) {
        const heal = r2 ? 1 + rand(3) : 3 + rand(4);
        const [a, b] = deal(T('breathe'));
        say(fmt(a));
        say(fmt(b) + ' (+' + heal + ')', () => {
          st.br -= 10;
          st.hp = Math.min(st.max, st.hp + heal);
          pop('+' + heal, PX, CY + 8, '#7fe0b0');
          Sound.bip(392);
        });
      } else {
        const [a, b] = deal(T('breatheFail'));
        say(fmt(a));
        say(fmt(b), () => { st.hurt = 0.15; });
      }
    } else if (i === 2) {
      const [a, b] = deal(T('help'));
      say(fmt(a));
      say(fmt(b), () => { st.stare = 1; if (r2) st.laugh = 1; });
    } else {
      say(fmt('você tenta fugir.'));
      say(fmt(deal(T('run'))), () => { st.shake = 2; st.closeTo = Math.min(1, st.closeTo + 0.08); });
    }
    step(enemyTurn);
  }

  function enemyTurn() {
    st.turn++;
    const r2 = st.round === 2;
    st.closeTo = Math.max(st.closeTo, Math.min(1, r2 ? 0.3 + st.turn * 0.2 : st.turn / 6));
    // cada turno pior que o outro; na primeira lá pelo 6º/7º não sobra nada, na volta bem antes
    let dmg = r2 ? 14 + st.turn * 5 + rand(6) : 5 + st.turn * 3 + rand(4);
    if (st.turn >= (r2 ? 4 : 7)) dmg = st.hp;
    dmg = Math.max(1, Math.min(st.hp, dmg));
    say(fmt(deal(T('enemy'))), () => {
      st.lunge = 1;
      st.stare = 1;
      st.shake = r2 ? 5 : 4;
      st.talk = true;
      if (Math.random() < (r2 ? 0.55 : 0.3)) Sound.screech();
      else Sound.hitDull();
    });
    say(fmt('você sofre ' + dmg + ' de dano.'), () => {
      st.hp = Math.max(0, st.hp - dmg);
      st.flash = 1;
      st.shake = 5;
      st.hurt = 0.35;
      pop('-' + dmg, PX, CY + 8, '#ff5060');
      Sound.hitHurt();
      // primeira derrota: sem fala nenhuma, a vida zera e corta seco para o coração
      if (!r2 && st.hp <= 0) st.zeroT = 0;
    });
    step(() => {
      if (st.hp > 0) return;
      if (!r2) { startHeart(); return; }
      st.phase = 'defeat';
      const D = T('defeat');
      say(fmt(D[0]), () => { st.stare = 1; st.down = true; });
      say(fmt(D[1]), () => {
        st.lunge = 1.4;
        st.shake = 6;
        st.closeTo = 1.25;
        Sound.hitHurt();
      });
      say(fmt(D[2]), () => {
        st.lunge = 1;
        st.shake = 4;
        st.shut = true;
        Sound.hitDull();
      }, true);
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

  function typeStep(o, text, dt, pitch, slow) {
    const arr = [...text];
    const k = slow || 1;
    o.acc += dt;
    while (!o.done && o.acc >= 0) {
      const ch = arr[o.chars];
      o.chars++;
      o.acc -= (ch === '.' || ch === '?' ? 0.22 : ch === ',' ? 0.12 : 0.035) * k;
      if (ch !== ' ' && o.chars % 2 === 1 && pitch !== 0) Sound.bip((pitch || 260) + Math.random() * 30);
      if (o.chars >= arr.length) o.done = true;
    }
  }

  // ---------------- efeitos que rodam sempre ----------------
  function tick(dt) {
    st.t += dt;
    st.shake = Math.max(0, st.shake - dt * 8);
    st.flash = Math.max(0, st.flash - dt * 2.2);
    st.hurt = Math.max(0, st.hurt - dt);
    st.lunge += (0 - st.lunge) * Math.min(1, dt * 4);
    st.stare += (0.3 + 0.15 * Math.sin(st.t * 0.6) - st.stare) * Math.min(1, dt * 0.9);
    st.close += (st.closeTo - st.close) * Math.min(1, dt * 0.8);
    st.laugh = Math.max(0, st.laugh - dt);
    st.selT += dt;
    // o contorno "ferve" (às vezes trava num quadro, como animação errada)
    st.boilT -= dt;
    if (st.boilT <= 0) {
      st.boil = (st.boil + 1 + (Math.random() < 0.2 ? 1 : 0)) % BOIL;
      st.boilT = Math.random() < 0.12 ? 0.45 : 0.13;
    }
    // o rosto entorta aos trancos, como boneco
    const r2 = st.round === 2;
    st.tiltT -= dt;
    if (st.tiltT <= 0) {
      const big = Math.random() < (r2 ? 0.3 : 0.1) + fear() * 0.15;
      st.tilt = big ? (Math.random() < 0.5 ? -1 : 1) * (r2 ? 0.5 + Math.random() * 0.4 : 0.4 + Math.random() * 0.3) : (Math.random() * 2 - 1) * 0.18;
      st.tiltT = big ? 0.5 + Math.random() * 0.6 : 1.4 + Math.random() * 2.4;
    }
    // a boca: quase fechada; fala junto com o texto; escancara no ataque; ri quando você erra
    let mouthTo = st.shut ? 0 : st.down ? 0.95 : 0.03 + st.turn * (r2 ? 0.05 : 0.03) + Math.max(0, st.lunge) * 0.75;
    if (st.talk && st.msg && !st.msg.done) mouthTo = Math.max(mouthTo, 0.12 + 0.22 * Math.abs(Math.sin(st.msg.chars * 0.9)));
    if (st.laugh > 0) mouthTo = Math.max(mouthTo, 0.16 + 0.16 * Math.abs(Math.sin(st.t * 17)));
    st.mouth += (mouthTo - st.mouth) * Math.min(1, dt * (st.shut ? 14 : 9));
    st.blink = Math.max(0, st.blink - dt);
    if (st.blink <= 0 && Math.random() < dt * 0.15) st.blink = 0.12;
    // susto subliminar: por dois quadros a coisa aparece em negativo (na volta, às vezes, a boca na sua cara)
    st.glitch = Math.max(0, st.glitch - dt);
    st.sub = Math.max(0, st.sub - dt);
    st.nextGlitch -= dt;
    if (st.nextGlitch <= 0 && st.t > 3 && !st.shut) {
      if (r2 && Math.random() < 0.45) { st.sub = 0.08; Sound.hitDull(); } else st.glitch = 0.07;
      st.nextGlitch = (r2 ? 2.6 + Math.random() * 4 : 5 + Math.random() * 7) - fear() * 2;
    }
    for (const p of st.pops) p.t += dt;
    st.pops = st.pops.filter((p) => p.t < 1.2);
    for (const p of st.parts) { p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    st.parts = st.parts.filter((p) => p.t < p.life);
    for (const p of dust) { p.y -= p.v * dt; if (p.y < -2) { p.y = H + 2; p.x = Math.random() * W; } }
    // a facada
    const s = st.stab;
    if (s) {
      s.t += dt;
      if (!s.done && s.t >= 0.28) {
        s.done = true;
        Sound.stab();
        st.shake = Math.max(st.shake, 3);
        splash(s.tx, s.ty, 18, r2 ? ['#b8102a', '#6a0814', '#e8e4f0'] : ['#3a3448', '#6a6480', '#e8e4f0', '#1c1824']);
        if (s.hit) s.hit();
      }
      if (s.t > 0.75) st.stab = null;
    }
    // a barra de vida dela: cai... e volta a encher
    const e = st.ebar;
    if (e) {
      e.v += (e.to - e.v) * Math.min(1, dt * (e.to > e.v ? 1.6 : 5));
      e.a -= dt;
      if (e.a <= 0) st.ebar = null;
    }
    // na volta: palavras no escuro, atrás dela
    if (r2) {
      st.nextWord -= dt;
      if (st.nextWord <= 0 && st.words.length < 14) {
        const text = pick(BG_WORDS);
        const w = Font.measureSmall(text);
        st.words.push({ text, x: rand(Math.max(1, W - w)), y: 52 + rand(80), t: 0, life: 2.5 + Math.random() * 2, vx: (Math.random() - 0.5) * 4 });
        st.nextWord = 0.3 + Math.random() * 0.6;
      }
      for (const w of st.words) { w.t += dt; w.x += w.vx * dt; }
      st.words = st.words.filter((w) => w.t < w.life);
      st.nextBig -= dt;
      if (st.big) { st.big.t += dt; if (st.big.t > 0.22) st.big = null; }
      if (st.nextBig <= 0) {
        st.big = { text: pick(C.INTRUSIVE_BIG), t: 0, x: 60 + rand(120), y: 54 + rand(60) };
        st.nextBig = 3 + Math.random() * 5;
      }
      Sound.dreamSet(0.6, 0);
    }
  }

  // retorna 'lost' (perdeu de vez) ou 'giveup' (escolheu desistir) quando acabou
  function update(dt) {
    if (!st) return null;
    if (HEART.has(st.phase)) {
      const act = Input.consumeAction();
      Input.consumeBack();
      const tp = Input.consumeTap(W, H);
      if (!st.result) updateHeart(dt, act, tp);
      return st.result;
    }
    tick(dt);
    if (st.result) return st.result;
    if (st.zeroT != null) {
      // a barra esvazia, o "você sofre N de dano." termina de aparecer... e corta seco pro coração
      Input.consumeAction();
      Input.consumeBack();
      Input.consumeTap(W, H);
      if (st.msg && !st.msg.done) typeStep(st.msg, st.msg.text, dt);
      else st.zeroT += dt;
      if (st.zeroT > 0.45) startHeart();
      return null;
    }
    let act = Input.consumeAction();
    Input.consumeBack();
    const tp = Input.consumeTap(W, H);
    if (st.t < 1.0) return null; // entrada
    if (st.phase === 'intro' && !st.msg) { advance(); return null; }
    if (st.msg) {
      if (!st.msg.done) typeStep(st.msg, st.msg.text, dt);
      if (st.msg.final && st.msg.done) {
        st.endT += dt;
        if (st.endT > 2.0 || (act && st.endT > 0.6)) {
          if (st.round === 1) startHeart();
          else st.result = 'lost';
        }
        return st.result;
      }
      if (act) {
        if (!st.msg.done) { st.msg.chars = [...st.msg.text].length; st.msg.done = true; }
        else advance();
      }
      return null;
    }
    if (st.phase === 'menu') {
      if (!st.prompt.done) typeStep(st.prompt, T('prompt'), dt);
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
        if (ns !== st.sel) { st.sel = ns; st.selT = 0; Sound.bip(600); }
      }
      if (act) {
        choose(st.sel);
        advance();
      }
    }
    return null;
  }

  // =====================================================================
  //  O CORAÇÃO (primeira derrota): quebra, e alguém pergunta se você quer voltar
  // =====================================================================
  const HEART = new Set(['heart', 'det', 'no', 'yes']);
  const HMASK = ['.XXX...XXX.', 'XXXXX.XXXXX', 'XXXXXXXXXXX', 'XXXXXXXXXXX', '.XXXXXXXXX.', '..XXXXXXX..', '...XXXXX...', '....XXX....', '.....X.....'];
  const HCRACK = [5, 5, 4, 5, 6, 5, 4, 5, 5]; // coluna da rachadura em cada linha
  const SHARDS = [['XX.', 'X..'], ['XXX', '.X.'], ['X.', 'XX', '.X'], ['.X', 'XX']];
  const HS = 4; // escala do coração

  function startHeart() {
    st.zeroT = null;
    st.phase = 'heart';
    st.msg = null;
    st.queue = [];
    st.stab = null;
    st.heart = { t: 0, x: W / 2, y: 82, beat: false, cracked: false, broken: false, shards: [], back: false, mended: false, flash: 0 };
    st.det = null;
    Sound.battleStop(true);
    Input.releaseAll();
  }
  function spawnShards() {
    const h = st.heart;
    for (let i = 0; i < 8; i++) {
      const ox = h.x + (rand(9) - 4) * HS, oy = h.y + (rand(6) - 3) * HS;
      h.shards.push({ ox, oy, x: ox, y: oy, vx: (Math.random() * 2 - 1) * 80 + (ox - h.x) * 2, vy: -50 - Math.random() * 110, sh: i % SHARDS.length, fx: 0, fy: 0 });
    }
  }
  function startDet() {
    st.phase = 'det';
    st.det = {
      t: 0, q: { chars: 0, acc: 0, done: false }, qAt: -1, sel: 1, list: DET.plead, li: 0,
      line: null, hold: 0, simT: 0, pulled: false, nt: 0, yt: 0, stopped: false, kind: 3,
    };
    Sound.detPad(true);
  }
  function detLine(text) {
    st.det.line = { text, chars: 0, acc: 0, done: false };
    st.det.hold = 0;
  }
  // onde dá pra tocar
  const NO_BOX = { x: 118, y: 98, w: 84, h: 36 };
  const YES_BOX = { x: 244, y: 144, w: 70, h: 30 };
  const inBox = (p, b) => p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h;

  function updateHeart(dt, act, tp) {
    const h = st.heart;
    h.t += dt;
    h.flash = Math.max(0, h.flash - dt * 1.5);
    if (!h.back) for (const s of h.shards) { s.vy += 300 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    if (st.phase === 'heart') {
      if (!h.beat && h.t > 0.3) { h.beat = true; Sound.heartbeat(0.45, 0.16); }
      if (!h.cracked && h.t > 1.1) { h.cracked = true; Sound.crack(); }
      if (!h.broken && h.t > 2.3) { h.broken = true; Sound.heartShatter(); spawnShards(); }
      if (h.t > 4.0) startDet();
      return;
    }
    const d = st.det;
    d.t += dt;
    const Q = DET.question[0] + DET.question[1];
    if (st.phase === 'det') {
      if (!d.q.done) {
        typeStep(d.q, Q, dt, 200, 1.6);
        if (act || tp) { d.q.chars = [...Q].length; d.q.done = true; } // apertar completa a pergunta
        if (d.q.done) d.qAt = d.t;
        return;
      }
      const since = d.t - d.qAt;
      // ele implora, uma frase de cada vez
      if (since > 0.8) {
        if (!d.line) detLine(d.list[d.li % d.list.length]);
        else if (!d.line.done) typeStep(d.line, d.line.text, dt, 0, 1.8);
        else {
          d.hold += dt;
          if (d.hold > 2.4) { d.li++; detLine(d.list[d.li % d.list.length]); }
        }
      }
      if (since < 1.2) return; // não deixa escolher sem querer
      const setSel = (v) => {
        if (v === d.sel) return;
        d.sel = v;
        d.simT = 0;
        Sound.bip(v ? 330 : 523);
        Sound.detPad(v === 1);
        d.list = v ? DET.plead : DET.pleadYes;
        d.li = 0;
        detLine(d.list[0]);
      };
      const m = navStep(dt);
      if (m) setSel(m.x > 0 || m.y > 0 ? 0 : 1);
      if (d.sel === 0) {
        d.simT += dt;
        // ele puxa você de volta pro NÃO (uma vez só)
        if (!d.pulled && d.simT > 2.8) {
          d.pulled = true;
          setSel(1);
          detLine(DET.pull);
        }
      }
      let go = act;
      if (tp) {
        go = false;
        if (inBox(tp, NO_BOX)) { setSel(1); go = true; }
        else if (inBox(tp, YES_BOX)) { setSel(0); go = true; }
      }
      if (!go) return;
      if (d.sel === 1) {
        st.phase = 'no';
        d.kind = 3;
        detLine(DET.afterNo);
        Sound.bip(392);
      } else {
        st.phase = 'yes';
        d.kind = 2;
        detLine(DET.afterYes);
        Sound.detPad(false);
      }
      return;
    }
    if (d.line && !d.line.done) typeStep(d.line, d.line.text, dt, 0, 2.2);
    if (st.phase === 'no') {
      d.nt += dt;
      if (!d.stopped && d.nt > 2.6) { d.stopped = true; Sound.detStop(); }
      if (d.nt > 4.8) st.result = 'giveup';
      return;
    }
    // 'yes': os cacos voltam, o coração cola (com cicatriz) e a luta recomeça
    d.yt += dt;
    if (!d.stopped && d.yt > 0.9) { d.stopped = true; Sound.detStop(); }
    if (!h.back && d.yt > 1.9) {
      h.back = true;
      // voltam de onde caíram (da beira da tela, pra dar pra ver)
      for (const s of h.shards) { s.fx = clamp(s.x, -4, W + 4); s.fy = clamp(s.y, -4, H + 2); }
    }
    if (h.back && !h.mended) {
      const k = ease(clamp((d.yt - 1.9) / 1.0, 0, 1));
      for (const s of h.shards) { s.x = lerp(s.fx, s.ox, k); s.y = lerp(s.fy, s.oy, k); }
      if (k >= 1) { h.mended = true; h.mt = d.yt; h.flash = 1; Sound.mend(); }
    }
    if (h.mended) {
      if (!h.b1 && d.yt - h.mt > 0.5) { h.b1 = true; Sound.heartbeat(0.55, 0.15); }
      if (d.yt - h.mt > 1.7) startRound2();
    }
  }

  function startRound2() {
    fresh(2);
    for (const s of B2.intro) say(fmt(s));
    Sound.battleStart(0.84);
    Sound.dreamStart();
  }

  function drawHeart(ctx, cx, cy, s, o) {
    const x0 = Math.round(cx - (11 * s) / 2), y0 = Math.round(cy - (9 * s) / 2);
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 11; x++) {
        if (HMASK[y][x] !== 'X') continue;
        const ck = HCRACK[y];
        if (o.crack && x === ck) {
          if (o.scar) R(ctx, x0 + x * s, y0 + y * s, s, s, '#6a0c1a');
          continue;
        }
        const dx = o.split ? (x < ck ? -o.split : o.split) : 0;
        let c = o.color || '#d8202e';
        if ((y === 1 && (x === 1 || x === 2)) || (y === 2 && x === 1)) c = o.hi || '#ff7a80';
        R(ctx, x0 + x * s + dx, y0 + y * s, s, s, c);
      }
  }

  function renderHeart(ctx) {
    R(ctx, 0, 0, W, H, '#000');
    const h = st.heart, d = st.det;
    const t = h.t;
    // o coração
    if (!h.broken) {
      const beat = h.beat && t < 0.5 ? 1 : 0;
      const tr = h.cracked ? Math.round((Math.random() * 2 - 1) * (t > 2.0 ? 1.5 : 0.7)) : 0;
      drawHeart(ctx, h.x + tr, h.y, HS + beat, { crack: h.cracked, split: h.cracked && t > 1.9 ? 1 : 0 });
    } else if (h.mended) {
      const since = d.yt - h.mt;
      const beat = since > 0.5 && since < 0.7 ? 1 : 0;
      drawHeart(ctx, h.x, h.y, HS + beat, { crack: true, scar: true });
    } else {
      // os cacos
      for (const s of h.shards) {
        const m = SHARDS[s.sh];
        const flip = Math.floor(t * 9 + s.sh) % 2 === 1 && !h.back;
        for (let y = 0; y < m.length; y++)
          for (let x = 0; x < m[y].length; x++) {
            const xx = flip ? m[y].length - 1 - x : x;
            if (m[y][xx] === 'X') R(ctx, Math.round(s.x) + x * 3, Math.round(s.y) + y * 3, 3, 3, '#d8202e');
          }
      }
    }
    if (h.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${h.flash * 0.8})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (!d) return;
    renderDet(ctx);
  }

  function centered(ctx, str, y, color, o) {
    const s = (o && o.scale) || 1;
    Font.draw(ctx, str, Math.round((W - Font.measure(str, s)) / 2), y, color, o || {});
  }
  function renderDet(ctx) {
    const d = st.det;
    const t = d.t;
    const ph = st.phase;
    // a cena vai embora: no "não" devagar; no "sim" rápido (pra dar lugar ao coração)
    const outA = ph === 'no' ? 1 - clamp((d.nt - 2.4) / 2.0, 0, 1) : ph === 'yes' ? 1 - clamp(d.yt / 1.6, 0, 1) : 1;
    const uiA = ph === 'det' ? 1 : ph === 'no' ? 1 - clamp(d.nt * 2, 0, 1) : 1 - clamp(d.yt * 3, 0, 1);
    if (outA <= 0) return;
    // pergunta
    const q1 = [...DET.question[0]], q2 = [...DET.question[1]];
    const n1 = Math.min(q1.length, d.q.chars), n2 = Math.max(0, Math.min(q2.length, d.q.chars - q1.length));
    const qa = uiA * outA;
    if (qa > 0) {
      Font.draw(ctx, q1.slice(0, n1).join(''), Math.round((W - q1.length * 8) / 2), 12, '#e8e4f0', { alpha: qa });
      Font.draw(ctx, q2.slice(0, n2).join(''), Math.round((W - q2.length * 8) / 2), 24, '#e8e4f0', { alpha: qa });
    }
    if (d.qAt < 0) return;
    const since = d.t - d.qAt;
    // ele: o retrato dele, implorando
    const pa = clamp(since / 1.2, 0, 1) * outA;
    const onNo = d.sel === 1 && ph !== 'yes';
    const kind = ph === 'no' ? 3 : ph === 'yes' ? 2 : onNo ? 3 : 2;
    const jit = kind === 2 ? Math.floor(t * 9) % 4 : 0;
    const img = portrait(kind, false, jit);
    const jx = kind === 2 ? rand(3) - 1 : 0;
    const bob = kind === 3 ? Math.round(Math.sin(t * 1.4)) : 0;
    // uma luz morna atrás dele quando está no "não"
    if (onNo || ph === 'no') {
      const g = ctx.createRadialGradient(W / 2, 62, 4, W / 2, 62, 46);
      g.addColorStop(0, `rgba(255,226,200,${0.13 * pa})`);
      g.addColorStop(1, 'rgba(255,226,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(W / 2 - 50, 14, 100, 96);
    }
    ctx.globalAlpha = pa;
    ctx.drawImage(img, Math.round(W / 2 - PW / 2) + jx, 40 + bob);
    ctx.globalAlpha = 1;
    // a frase dele
    if (d.line) {
      const arr = [...d.line.text];
      const shown = arr.slice(0, d.line.chars).join('');
      const col = ph === 'yes' ? '#9a94a4' : d.sel === 1 ? '#d8d0e4' : '#e8a8b0';
      const lw = arr.length * 8;
      Font.draw(ctx, shown, Math.round((W - lw) / 2), 86, col, { alpha: outA, jitter: d.sel === 0 && ph === 'det' ? 0.6 : 0 });
    }
    if (uiA <= 0) return;
    const oa = clamp((since - 0.5) / 0.8, 0, 1) * uiA;
    if (oa <= 0) return;
    // NÃO: grande, quente, no meio, respirando devagar
    const breathe = 0.85 + 0.15 * Math.sin(t * 1.8);
    const g = ctx.createRadialGradient(W / 2, 112, 2, W / 2, 112, 52);
    g.addColorStop(0, `rgba(255,232,210,${0.22 * breathe * oa})`);
    g.addColorStop(1, 'rgba(255,232,210,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W / 2 - 60, 60, 120, 104);
    const noSel = d.sel === 1;
    centered(ctx, DET.no, 104, noSel ? '#fff6ea' : '#cfc6bf', { scale: 2, alpha: oa, shadow: '#3a2a20' });
    const sub = DET.noSub;
    Font.drawSmall(ctx, sub, Math.round((W - Font.measureSmall(sub)) / 2), 123, noSel ? '#d8cfc4' : '#8f8780', { alpha: oa });
    if (noSel) heartIcon(ctx, W / 2 - 34 + Math.round(Math.sin(t * 3)), 109, '#d8202e');
    // SIM: pequeno, apagado, no canto
    const yesSel = d.sel === 0;
    const sx = 262, sy = 150;
    const yj = yesSel ? rand(3) - 1 : 0;
    Font.draw(ctx, DET.yes, sx + yj, sy, yesSel ? '#8f8a96' : '#4a4652', { alpha: oa });
    Font.drawSmall(ctx, DET.yesSub, sx + 12 - Math.round(Font.measureSmall(DET.yesSub) / 2), sy + 11, yesSel ? '#5e5866' : '#2e2b34', { alpha: oa });
    if (yesSel) {
      // o cursor no "sim" é um coração rachado
      heartIcon(ctx, sx - 9, sy + 1, '#7a1a24');
      R(ctx, sx - 7, sy + 1, 1, 2, '#000');
      R(ctx, sx - 6, sy + 3, 1, 1, '#000');
    }
  }

  // =====================================================================
  //  DESENHO DA LUTA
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
  // onde fica o "rosto" na tela (os olhos)
  function faceScreen(T) {
    return { x: T.ox + (MW / 2) * T.s, y: 80 - st.close * 8 + Math.max(0, st.lunge) * 4 };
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

  function faceParams(fp, over) {
    const [lx, ly] = look(fp.x, fp.y);
    return Object.assign({
      open: st.mouth, lx, ly, blink: st.blink > 0 && !st.talk, stare: st.stare, round: st.round, t: st.t,
      grow: 1 + st.close * 0.12, smile: Math.min(1, st.turn / (st.round === 2 ? 4 : 6) + (st.laugh > 0 ? 0.3 : 0)),
    }, over || {});
  }

  function drawMass(ctx) {
    const t = st.t;
    const r2 = st.round === 2;
    const T = massT();
    const lk = Math.max(0, st.lunge);
    const base = st.stare;
    // braços (atrás da massa)
    for (const a of r2 ? ARMS2 : ARMS1) {
      const b = toScreen(T, a.bx, a.by);
      let tx = a.tx + Math.sin(t * 0.8 + a.ph) * 7, ty = a.ty + Math.cos(t * 0.6 + a.ph) * 6;
      // no ataque, os braços da esquerda vão no menino
      if (a.tx < 100) { tx += (PX + 4 - tx) * lk * 0.8; ty += (PY - 26 - ty) * lk * 0.8; }
      Dream.drawArm(ctx, b.x, b.y, tx, ty, t, { ph: a.ph, thick: 2.6, wiggle: 7, open: lk > 0.3 ? 0.2 : 0.6 + Math.sin(t * 1.7 + a.ph) * 0.4, size: 1.1 });
    }
    // pescoços (atrás também)
    const stalks = r2 ? STALKS2 : STALKS1;
    for (const s of stalks) {
      const b = toScreen(T, s.bx, s.by);
      let h = toScreen(T, s.hx + Math.sin(t * 0.5 + s.ph) * 8, s.hy + Math.cos(t * 0.37 + s.ph) * 5);
      if (lk > 0.2) h = { x: h.x + (PX - h.x) * lk * 0.3, y: h.y + (PY - 40 - h.y) * lk * 0.3 };
      s.sx = h.x;
      s.sy = h.y;
      const n = 30;
      for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          const mx = b.x + (h.x - b.x) * k + Math.sin(k * Math.PI) * 10 * Math.sin(t * 0.7 + s.ph);
          const my = b.y + (h.y - b.y) * k - Math.sin(k * Math.PI) * 8;
          if (pass === 0) R(ctx, mx - 2, my - 2, 4, 4, '#222c52');
          else R(ctx, mx - 1, my - 1, 2, 2, '#010103');
        }
    }
    // a massa
    if (st.glitch > 0) ctx.drawImage(negative, Math.round(T.ox), Math.round(T.oy), Math.round(MW * T.s), Math.round(MH * T.s));
    else ctx.drawImage(frames[st.boil], Math.round(T.ox), Math.round(T.oy), Math.round(MW * T.s), Math.round(MH * T.s));
    if (st.glitch <= 0) {
      // cabeças dos pescoços (pretas, com os olhos acesos; na volta, sorrindo também)
      for (const s of stalks) {
        const hx = Math.round(s.sx), hy = Math.round(s.sy);
        R(ctx, hx - 5, hy - 5, 11, 11, '#222c52');
        R(ctx, hx - 4, hy - 6, 9, 13, '#222c52');
        R(ctx, hx - 4, hy - 4, 9, 9, '#010103');
        R(ctx, hx - 3, hy - 5, 7, 11, '#010103');
        const [lx, ly] = look(hx, hy);
        const ex = Math.round(lx * 1.5), ey = Math.round(ly);
        const ec = r2 ? '#e8243a' : '#e4e2ee';
        R(ctx, hx - 3 + ex, hy - 1 + ey, 2, 1, ec);
        R(ctx, hx + 1 + ex, hy + ey, 2, 1, ec); // um olho mais baixo que o outro
        if (r2) for (let i = 0; i < 7; i += 2) R(ctx, hx - 3 + i, hy + 3 + (i === 0 || i === 6 ? -1 : 0), 1, 2, '#e6e0cc');
      }
      // um par de olhos em cada cabeça; piscam fora de ritmo e, quando ela ataca, abrem todos juntos
      for (const d of DOTS) {
        const f = FIG[d.i];
        const hp = headOf(f, st.boil);
        const o = base > 0.85 ? 1 : Math.sin(t * d.sp + d.ph) + base * 1.4 - 0.2 + (r2 ? 0.4 : 0);
        if (o < 0.15) continue;
        const p = toScreen(T, hp.x, hp.y);
        const [lx] = look(p.x, p.y);
        const sh = lx < -0.3 ? -1 : lx > 0.3 ? 1 : 0;
        const sz = f.sc >= 1.5 ? 2 : 1;
        const gap = Math.round(1.5 * f.sc);
        const c = r2 && d.i % 3 === 0 ? '#e8243a' : '#d4d8f0';
        ctx.globalAlpha = Math.min(1, o);
        R(ctx, p.x - gap - sz + sh, p.y, sz, 1, c);
        R(ctx, p.x + gap + sh, p.y, sz, 1, c);
        ctx.globalAlpha = 1;
      }
    }
    // o rosto: olhos e sorriso
    const fp = faceScreen(T);
    paintFace(faceParams(fp));
    ctx.save();
    ctx.translate(Math.round(fp.x + (PX - fp.x) * lk * 0.08), Math.round(fp.y));
    ctx.rotate(st.tilt);
    if (st.glitch > 0) ctx.globalCompositeOperation = 'difference';
    ctx.drawImage(faceC, -FCX, -FEY);
    ctx.restore();
  }

  function emotion() {
    const r = st.hp / st.max;
    const e = r > 0.6 ? 0 : r > 0.3 ? 1 : 2;
    return st.round === 2 ? Math.max(1, e) : e;
  }
  function drawCard(ctx) {
    const em = emotion();
    const t = st.t;
    const r2 = st.round === 2;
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
    // vida e fôlego (na volta, o coração tem a cicatriz)
    heartIcon(ctx, CX + 5, CY + 62, '#e0404a');
    if (r2) { R(ctx, CX + 7, CY + 63, 1, 2, '#0c0a10'); R(ctx, CX + 8, CY + 65, 1, 1, '#0c0a10'); }
    bar(ctx, CX + 12, CY + 61, CW - 17, st.hp, st.max, '#3a1014', '#d0343e');
    dropIcon(ctx, CX + 5, CY + 72, '#3cc0b8');
    bar(ctx, CX + 12, CY + 71, CW - 17, st.br, st.brMax, '#0e2a2a', '#36aaa2');
    Font.drawSmall(ctx, 'você', CX + Math.round((CW - Font.measureSmall('você')) / 2), CY + CH - 9, '#8a8494');
  }

  function drawMenu(ctx) {
    const on = st.phase === 'menu';
    const r2 = st.round === 2;
    const low = st.hp / st.max < 0.3;
    for (let i = 0; i < 4; i++) {
      const x = MX + (i % 2) * 124, y = MY + Math.floor(i / 2) * 22;
      box(ctx, x, y, 120, 19);
      const sel = on && st.sel === i;
      let label;
      if (r2) {
        // na volta os comandos duvidam de você
        const alt = (sel && st.selT > 0.7 && Math.floor(st.t * 1.3) % 2 === 0) || Math.random() < 0.025;
        label = B2.commands[i][alt ? 1 : 0];
      } else label = B1.commands[i];
      if (low && Math.random() < 0.07) label = Math.random() < 0.5 ? '...' : '???';
      const lw = Font.measure(label);
      Font.draw(ctx, label, x + Math.round((120 - lw) / 2) + (sel ? 4 : 0), y + 6, sel ? '#f4f0f8' : on ? '#8a8494' : '#3e3a46');
      if (sel) heartIcon(ctx, x + Math.round((120 - lw) / 2) - 6 + Math.round(Math.sin(st.t * 6)), y + 7, '#c02a36');
    }
  }

  function drawText(ctx) {
    box(ctx, BX, BY, BW, BH);
    let text = null, chars = 0, done = false;
    if (st.msg) { text = st.msg.text; chars = st.msg.chars; done = st.msg.done; }
    else if (st.phase === 'menu') { text = T('prompt'); chars = st.prompt.chars; }
    if (!text) return;
    const lines = Font.wrap(text, 29);
    let left = chars;
    // na volta, quando ela fala, as letras tremem
    const jit = st.round === 2 && st.talk ? 0.5 : 0;
    lines.slice(0, 4).forEach((ln, i) => {
      const arr = [...ln];
      const n = Math.max(0, Math.min(arr.length, left));
      left -= arr.length + 1;
      Font.draw(ctx, arr.slice(0, n).join(''), BX + 8, BY + 7 + i * 10, '#e8e4f0', { jitter: jit });
    });
    if (st.msg && done && !st.msg.final && Math.floor(st.t * 2.5) % 2 === 0) {
      ctx.fillStyle = '#e8e4f0';
      const ax = BX + BW - 12, ay = BY + BH - 8;
      ctx.fillRect(ax, ay, 5, 1); ctx.fillRect(ax + 1, ay + 1, 3, 1); ctx.fillRect(ax + 2, ay + 2, 1, 1);
    }
  }

  // a facada: a faca sai da carta, crava, e um corte branco atravessa
  function drawStab(ctx) {
    const s = st.stab;
    if (s) {
      const sx = PX + 22, sy = PY - 34;
      const dx = s.tx - sx, dy = s.ty - sy;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      let k, a = 1;
      if (s.t < 0.16) { k = -0.06 * (s.t / 0.16); a = s.t / 0.16; }
      else if (s.t < 0.28) k = Math.pow((s.t - 0.16) / 0.12, 2);
      else { k = 1 - Math.max(0, s.t - 0.45) * 0.4; a = 1 - clamp((s.t - 0.5) / 0.25, 0, 1); }
      const shake = s.t > 0.28 && s.t < 0.45 ? rand(3) - 1 : 0;
      const tx = sx + dx * k + shake, ty = sy + dy * k;
      // rastro
      if (s.t >= 0.16 && s.t < 0.3) {
        for (let i = 1; i <= 3; i++) {
          ctx.globalAlpha = 0.3 / i;
          ctx.drawImage(knife, Math.round(tx - ux * i * 9 - KTIP.x), Math.round(ty - uy * i * 9 - KTIP.y));
        }
      }
      ctx.globalAlpha = Math.max(0, a);
      ctx.drawImage(knife, Math.round(tx - KTIP.x), Math.round(ty - KTIP.y));
      ctx.globalAlpha = 1;
      // o corte
      if (s.t >= 0.28) {
        const ct = s.t - 0.28;
        const grow = clamp(ct / 0.06, 0, 1), fade = 1 - clamp((ct - 0.12) / 0.3, 0, 1);
        if (fade > 0) {
          const n = Math.round(44 * grow);
          for (let i = 0; i < n; i++) {
            const px = s.tx + 20 - i, py = s.ty - 18 + i * 0.82;
            ctx.globalAlpha = fade;
            R(ctx, px, py, 1, 1, '#ffffff');
            if (ct < 0.1) { R(ctx, px + 1, py, 1, 1, '#d8d4e8'); R(ctx, px, py - 1, 1, 1, '#9a94b0'); }
            ctx.globalAlpha = 1;
          }
        }
      }
    }
    for (const p of st.parts) {
      ctx.globalAlpha = 1 - p.t / p.life;
      R(ctx, p.x, p.y, 2, 2, p.c);
    }
    ctx.globalAlpha = 1;
  }

  // a barra dela: "???"
  function drawEnemyBar(ctx) {
    const e = st.ebar;
    if (!e) return;
    const f = faceScreen(massT());
    const w = 70, x = Math.round(clamp(f.x - w / 2, 72, W - w - 4)), y = 54;
    ctx.globalAlpha = clamp(e.a / 0.4, 0, 1);
    R(ctx, x, y, w, 7, '#e8e4f0');
    R(ctx, x + 1, y + 1, w - 2, 5, '#3a1014');
    R(ctx, x + 1, y + 1, Math.round((w - 2) * clamp(e.v, 0, 1)), 5, '#d8d4e0');
    Font.drawSmall(ctx, '???', x - Font.measureSmall('???') - 3, y - 1, '#e8e4f0');
    ctx.globalAlpha = 1;
  }

  // mãos vindo das bordas, como no corredor
  const EDGE1 = [[-12, 30, 34, 58, 0.4], [-14, 100, 22, 112, 3.3], [W + 14, 170, 300, 160, 4.6]];
  const EDGE2 = EDGE1.concat([[W + 12, 30, 286, 66, 1.2], [W + 14, 110, 296, 120, 2.6], [120, -12, 128, 24, 5.6]]);
  // na volta, mãos segurando a carta
  const GRAB = [{ bx: 50, by: 118, tx: CX + CW - 5, ty: CY + 26, ph: 0.7 }, { bx: 44, by: 140, tx: CX + CW - 4, ty: CY + 50, ph: 2.2 }];

  function render(ctx) {
    if (!st) return;
    if (HEART.has(st.phase)) { renderHeart(ctx); return; }
    const r2 = st.round === 2;
    const sh = st.shake;
    const dx = Math.round((Math.random() * 2 - 1) * sh), dy = Math.round((Math.random() * 2 - 1) * sh);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.drawImage(r2 ? BG2 : BG1, 0, 0);
    for (const p of dust) {
      ctx.globalAlpha = p.a;
      R(ctx, p.x, p.y, 1, 1, r2 ? '#6a1a24' : '#3e4a74');
    }
    ctx.globalAlpha = 1;
    if (r2) {
      // as palavras no escuro
      for (const w of st.words) {
        const a = Math.sin((Math.PI * w.t) / w.life) * 0.6;
        Font.drawSmall(ctx, w.text, w.x, w.y, '#8a1a28', { alpha: a });
      }
      if (st.big) Font.draw(ctx, st.big.text, st.big.x, st.big.y, '#4a0610', { scale: 3, alpha: 0.9 });
    }
    for (const [ax, ay, bx, by, ph] of r2 ? EDGE2 : EDGE1)
      Dream.drawArm(ctx, ax, ay, bx + Math.sin(st.t * 0.7 + ph) * 8, by + Math.cos(st.t * 0.5 + ph) * 6, st.t, { ph, thick: 3, wiggle: 6, open: 0.8, size: 1.1 });
    drawMass(ctx);
    // escuridão por cima de tudo (bordas quase pretas; com pouca vida, pulsa vermelho)
    const f = fear();
    const g = ctx.createRadialGradient(W / 2 + 10, H / 2, 30, W / 2, H / 2, 190);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const pf = r2 ? Math.max(0.6, f) : f;
    if (pf > 0.55) {
      const pu = (Math.sin(st.t * (4 + pf * 4)) + 1) / 2;
      ctx.fillStyle = `rgba(90,0,10,${(pf - 0.5) * 0.35 * pu})`;
      ctx.fillRect(0, 0, W, H);
    }
    drawMenu(ctx);
    drawCard(ctx);
    if (r2) {
      const T = massT();
      for (const a of GRAB) {
        const b = toScreen(T, a.bx, a.by);
        Dream.drawArm(ctx, b.x, b.y, a.tx + Math.sin(st.t * 0.9 + a.ph) * 2, a.ty + Math.cos(st.t * 0.7 + a.ph) * 2, st.t, { ph: a.ph, thick: 2.6, wiggle: 4, open: 0.15, size: 1.1 });
      }
    }
    drawStab(ctx);
    drawEnemyBar(ctx);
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
    // na volta: por um instante, a boca dela na sua cara
    if (st.sub > 0) {
      R(ctx, 0, 0, W, H, '#000');
      paintFace(faceParams({ x: W / 2, y: H / 2 }, { open: 0.85, stare: 1, blink: false }));
      ctx.drawImage(faceC, Math.round(W / 2 - FCX * 2), Math.round(H / 2 - (FEY + 22) * 2), FW * 2, FH * 2);
    }
    // entrada: faixas pretas abrindo
    if (st.t < 1.0) {
      const k = 1 - st.t / 1.0;
      for (let y = 0; y < H; y += 6) {
        const w = Math.round(W * k * k);
        R(ctx, (y / 6) % 2 ? 0 : W - w, y, w, 6, '#000');
      }
      if (st.t < 0.12) R(ctx, 0, 0, W, H, r2 ? '#d8202e' : '#ffffff');
    }
  }

  return {
    open,
    close,
    update,
    render,
    get active() { return active; },
    get showingText() { return !!(st && st.msg && !HEART.has(st.phase)); },
    get hp() { return st ? st.hp : 0; },
    get phase() { return st ? st.phase : null; },
    get round() { return st ? st.round : 0; },
    // teste: põe a luta num momento específico
    debugSet(o) { if (st) Object.assign(st, o); },
    debugGo(where) {
      if (!st) return;
      if (where === 'heart') startHeart();
      else if (where === 'det') { startHeart(); st.heart.broken = true; spawnShards(); st.heart.t = 4.0; startDet(); }
      else if (where === 'round2') startRound2();
    },
    debugDet(o) { if (st && st.det) Object.assign(st.det, o); },
    debugHeart(o) { if (st && st.heart) Object.assign(st.heart, o); },
  };
})();
