// Rota do sonho: o menino deitado na cama, o corredor escuro com as silhuetas
// e as mãos que vêm das bordas da tela até pegarem ele.
window.Dream = (function () {
  const C = window.CONFIG;
  const W = C.W, H = C.H;

  const LEN = 1380; // quanto ele anda até as mãos pegarem (px)
  const CROWD_END = 860; // daqui pra frente não sobra ninguém
  const PATH = 18; // meia-largura do caminho por onde ele anda
  const SIDE0 = 27, SIDE1 = 104; // faixa da multidão de cada lado
  const WALL = 114;
  const SPEED = 38;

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

  // =====================================================================
  //  SILHUETAS (pessoas pretas, sem rosto)
  // =====================================================================
  const SW = 16, SH = 26;
  // forma: v = variação do corpo, leg = 0 parado, 1/2 passo
  function makeSil(v, leg) {
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = SH;
    const x = c.getContext('2d');
    const tall = [0, 1, -1, 2, 0, 1][v];
    const sw = [11, 12, 10, 13, 11, 12][v]; // ombros
    const hr = [3.6, 4.0, 3.4, 4.2, 3.8, 3.6][v]; // cabeça
    const hair = [0, 1, 0, 0, 2, 1][v]; // 1 = cabelo comprido, 2 = capuz
    const top = 3 - tall;
    const hcx = 7.5, hcy = top + hr;
    const inside = (px, py) => {
      const dx = px + 0.5 - hcx, dy = py + 0.5 - hcy;
      if (dx * dx + dy * dy <= hr * hr) return true; // cabeça
      if (hair === 1 && py >= hcy && py <= hcy + hr + 4 && Math.abs(dx) <= hr + 0.3) return true; // cabelo
      if (hair === 2 && py >= top - 1 && py <= hcy && Math.abs(dx) <= hr + 1 - (hcy - py) * 0.25) return true; // capuz
      const neck = hcy + hr;
      if (py >= neck - 1 && py < neck + 1 && Math.abs(dx) <= 1.6) return true;
      const sy = neck + 1;
      if (py >= sy && py < sy + 10) {
        const k = (py - sy) / 10;
        const half = sw / 2 - k * 1.6 + (py - sy < 2 ? -(2 - (py - sy)) * 0.8 : 0);
        return Math.abs(dx) <= half;
      }
      const ly = sy + 10;
      if (py >= ly && py < SH) {
        // pernas
        const off = leg === 1 ? [-1, 1] : leg === 2 ? [1, -1] : [0, 0];
        const lx = dx + 2 - off[0] * 0.5, rx = dx - 2 - off[1] * 0.5;
        const len = SH - 1 - ly + (leg ? -1 : 0);
        if (py - ly > len) return false;
        return Math.abs(lx) <= 1.4 || Math.abs(rx) <= 1.4;
      }
      return false;
    };
    for (let py = 0; py < SH; py++)
      for (let px = 0; px < SW; px++) {
        if (!inside(px, py)) continue;
        // contorno levemente mais claro em cima/à esquerda (só aparece perto da luz)
        const edge = !inside(px - 1, py) || !inside(px, py - 1);
        x.fillStyle = edge ? '#26222f' : '#040306';
        x.fillRect(px, py, 1, 1);
      }
    return { c, ex: Math.round(hcx), ey: Math.round(hcy + 0.5) };
  }
  const NV = 6;
  const SIL = [];
  for (let v = 0; v < NV; v++) SIL.push([0, 1, 2].map((leg) => makeSil(v, leg)));

  // =====================================================================
  //  BRAÇOS E MÃOS (vêm das bordas da tela)
  // =====================================================================
  const ARM_DARK = '#0b0a10', ARM_EDGE = '#211f2b';
  const SKIN = '#59607a', SKIN_D = '#3a3f55', SKIN_L = '#7a8199', OUT = '#101018';
  // carimba quadradinhos ao longo da curva (pixel nítido, sem serrilhado)
  function stamp(ctx, x, y, r, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.max(1, Math.round(r * 2)), Math.max(1, Math.round(r * 2)));
  }
  // braço de (ax,ay) até (bx,by), ondulando; mão aberta (open 0..1) na ponta
  function drawArm(ctx, ax, ay, bx, by, t, o) {
    o = o || {};
    const th = o.thick || 3.2;
    const ph = o.ph || 0;
    const wig = o.wiggle != null ? o.wiggle : 6;
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const steps = Math.ceil(len / 1.4);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const w = Math.sin(s * 5.2 + t * 1.6 + ph) * wig * Math.sin(s * Math.PI) + Math.sin(s * 11 + t * 3.1 + ph * 2) * 0.8 * s;
      pts.push([ax + dx * s + nx * w, ay + dy * s + ny * w, th * (1 - s * 0.45)]);
    }
    for (const [x, y, r] of pts) stamp(ctx, x, y, r + 0.9, ARM_EDGE);
    for (const [x, y, r] of pts) stamp(ctx, x, y, r, ARM_DARK);
    // pulso + mão
    const [hx, hy] = pts[pts.length - 1];
    const [px, py] = pts[Math.max(0, pts.length - 6)];
    const a = Math.atan2(hy - py, hx - px);
    drawHand(ctx, hx, hy, a, o.open != null ? o.open : 1, (o.size || 1), t + ph);
  }
  function drawHand(ctx, x, y, a, open, size, t) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const P = (f, s) => [x + ca * f - sa * s, y + sa * f + ca * s]; // f = para frente, s = para o lado
    const fingers = [
      [-1.05, 5.5, -2.6], // polegar
      [-0.42, 8.5, -1.6],
      [-0.12, 9.5, -0.5],
      [0.18, 9.0, 0.6],
      [0.48, 7.0, 1.7],
    ];
    const spread = 0.35 + open * 0.75;
    const curl = 1 - open;
    const draw = (rr, cc) => {
      // palma
      for (let f = -1; f <= 4; f++)
        for (let s = -3; s <= 3; s++) {
          if (f * f * 0.15 + s * s * 0.12 > 1.4) continue;
          const [qx, qy] = P(f * size, s * size);
          stamp(ctx, qx, qy, rr, cc);
        }
      for (const [ang0, L, base] of fingers) {
        const ang = ang0 * spread + Math.sin(t * 2.1 + base) * 0.06;
        const [bx, by] = P(3.5 * size, base * size);
        for (let k = 0; k <= L * size; k += 0.9) {
          // dedos dobram para dentro quando a mão fecha
          const bend = curl * (k / (L * size)) * 1.4;
          const aa = a + ang + (base < 0 ? bend : -bend) * 0.6;
          stamp(ctx, bx + Math.cos(aa) * k, by + Math.sin(aa) * k, rr * 0.75, cc);
        }
      }
    };
    draw(1.25 * size, OUT);
    draw(0.8 * size, SKIN_D);
    // brilho dos nós dos dedos
    const [lx, ly] = P(2 * size, -1 * size);
    stamp(ctx, lx, ly, 1, SKIN);
    const [lx2, ly2] = P(4 * size, 0.5 * size);
    stamp(ctx, lx2, ly2, 0.5, SKIN_L);
  }

  // =====================================================================
  //  O MENINO NA CAMA (cena no quarto)
  // =====================================================================
  // cama do meu quarto: x 400..448, y 32..144 (mundo)
  const BED = { x: 400, y: 32, w: 48, h: 112, blanket: '#3c4560' };
  // mode: 'awake' | 'closed' | 'dead'; breath: 0..1
  function drawInBed(ctx, cam, mode, breath) {
    const bx = BED.x - cam.x, by = BED.y - cam.y;
    const head = mode === 'dead' ? Sprites.bedHeadDead : mode === 'closed' ? Sprites.bedHeadClosed : Sprites.bedHead;
    const rise = mode === 'dead' ? 0 : Math.round(breath);
    // cabeça no travesseiro
    ctx.drawImage(head, bx + 16, by + 2);
    // cobertor por cima do corpo
    const top = by + 15 - rise;
    R(ctx, bx + 3, top, BED.w - 6, BED.h - 22 + rise, BED.blanket);
    R(ctx, bx + 3, top, BED.w - 6, 3, '#e2dcd2'); // lençol dobrado
    R(ctx, bx + 3, top + 3, BED.w - 6, 1, '#2c3348');
    for (let j = 14; j < BED.h - 30; j += 10) R(ctx, bx + 6 + ((j * 7) % 11), top + j, 16, 1, 'rgba(0,0,0,0.3)');
    R(ctx, bx + 22, top + 4, 1, 40, 'rgba(0,0,0,0.25)'); // corpo embaixo
    R(ctx, bx + 26, top + 4, 1, 40, 'rgba(255,255,255,0.06)');
    // braços por cima do cobertor, junto do corpo (mesmo tamanho do sprite em pé)
    const dead = mode === 'dead';
    const skin = dead ? '#a2a6b4' : '#c48a60';
    const skinD = dead ? '#7b7f92' : '#9b6442';
    for (const [ax, out] of [[bx + 18, bx + 17], [bx + 28, bx + 30]]) {
      if (dead && ax === bx + 18) continue; // morto, esse braço caiu pra fora da cama
      R(ctx, out, top, 1, 7, '#0b080f');
      for (let j = 0; j < 5; j++) R(ctx, ax, top + j, 2, 1, j % 2 ? '#5b2b8e' : '#b892ea');
      R(ctx, ax, top + 5, 2, 2, skin);
      R(ctx, ax + (out < ax ? 1 : 0), top + 6, 1, 1, skinD);
    }
    if (dead) {
      // o braço esquerdo largado por cima do cobertor, pendurado pra fora da cama
      const y = top + 2;
      R(ctx, bx + 1, y - 1, 17, 1, '#0b080f');
      R(ctx, bx + 1, y + 2, 17, 1, '#0b080f');
      for (let x = bx + 11; x < bx + 18; x++) R(ctx, x, y, 1, 2, (x - bx) % 2 ? '#5b2b8e' : '#b892ea'); // manga listrada
      R(ctx, bx + 2, y, 9, 2, skin); // antebraço
      R(ctx, bx + 2, y + 1, 9, 1, skinD);
      // a mão caindo pela beira (mais escura: está pra baixo, na sombra)
      R(ctx, bx - 3, y, 5, 4, '#0b080f');
      R(ctx, bx - 2, y + 1, 3, 2, skinD);
      R(ctx, bx - 2, y + 3, 1, 3, '#5d6072');
      R(ctx, bx, y + 3, 1, 4, '#5d6072');
      R(ctx, bx - 1, y + 3, 1, 2, '#4a4c5c');
    }
  }
  // o celular no chão, do lado da cama (cai da mão dele). glow: 0..1 (tela acesa)
  const PHONE = { x: BED.x - 13, y: BED.y + 26 };
  function drawFloorPhone(ctx, cam, glow) {
    const x = PHONE.x - cam.x, y = PHONE.y - cam.y;
    R(ctx, x - 1, y - 1, 8, 12, '#060508');
    R(ctx, x, y, 6, 10, '#1a1820');
    R(ctx, x + 1, y + 1, 4, 8, glow > 0.05 ? '#2a3448' : '#0a0b10');
  }
  // a tela do celular (por cima da luz: ela é a luz)
  function drawFloorPhoneScreen(ctx, cam, glow) {
    if (glow <= 0.05) return;
    const x = PHONE.x - cam.x, y = PHONE.y - cam.y;
    ctx.globalAlpha = Math.min(1, glow);
    R(ctx, x + 1, y + 1, 4, 8, '#b4c8ec');
    R(ctx, x + 1, y + 2, 4, 2, '#eef3ff'); // a notificação
    R(ctx, x + 1, y + 2, 1, 1, '#5ad07a');
    ctx.globalAlpha = 1;
  }
  const bedCenter = { x: BED.x + BED.w / 2, y: BED.y + 14 };
  const phoneAt = { x: PHONE.x + 3, y: PHONE.y + 5 };

  // =====================================================================
  //  CORREDOR
  // =====================================================================
  let st = null;

  function start() {
    const r = rng(9137);
    const sils = [];
    for (let d = -40; d < CROWD_END; d += 8) {
      const dens = Math.pow(Math.max(0, 1 - d / CROWD_END), 0.75);
      for (const side of [-1, 1]) {
        const n = 1 + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) {
          if (r() > dens) continue;
          const x = side * (SIDE0 + r() * (SIDE1 - SIDE0));
          sils.push({ x, y: -d - r() * 7, v: (r() * NV) | 0, ph: r() * 20, a: 1, fading: false, twitch: 0 });
        }
      }
    }
    sils.sort((a, b) => a.y - b.y);
    st = {
      t: 0,
      x: 0,
      y: 0,
      dir: 'up',
      frame: 0,
      anim: 0,
      depth: 0,
      sils,
      walkers: [],
      nextWalker: 1.5,
      grab: -1,
      shake: 0,
      flash: 0,
      done: false,
    };
    Sound.dreamStart();
  }

  function progress() {
    if (!st) return 0;
    const byWalk = st.depth / LEN;
    const byTime = Math.max(0, (st.t - 25) / 170); // parado, elas vêm do mesmo jeito (devagar)
    return Math.min(1, Math.max(byWalk, byTime));
  }
  function crowdAt(depth) {
    return Math.max(0, 1 - depth / CROWD_END);
  }

  function spawnWalker() {
    const side = Math.random() < 0.5 ? -1 : 1;
    const run = Math.random() < 0.35;
    const cross = Math.random() < 0.18;
    const v = (Math.random() * NV) | 0;
    if (cross) {
      // atravessa o caminho correndo, lá na frente
      st.walkers.push({ x: side * (SIDE1 + 4), y: st.y - 55 - Math.random() * 45, vx: -side * (105 + Math.random() * 30), vy: 0, v, run: true, ph: 0 });
      return;
    }
    const fromFront = Math.random() < 0.6;
    const sp = run ? 85 + Math.random() * 35 : 22 + Math.random() * 12;
    st.walkers.push({
      x: side * (SIDE0 + 6 + Math.random() * (SIDE1 - SIDE0 - 12)),
      y: fromFront ? st.y - 120 - Math.random() * 30 : st.y + 115,
      vx: 0,
      vy: fromFront ? sp : -sp,
      v,
      run,
      ph: Math.random() * 6,
    });
  }

  // retorna 'grabbed' quando as mãos terminam de pegar
  function update(dt) {
    if (!st) return null;
    st.t += dt;
    st.shake = Math.max(0, st.shake - dt * 6);
    st.flash = Math.max(0, st.flash - dt * 2.5);
    const k = progress();
    if (st.grab >= 0) {
      st.grab += dt;
      Input.clear();
      if (st.grab > 1.25 && !st.done) {
        st.done = true;
        Sound.dreamStop(true);
        return 'grabbed';
      }
      return null;
    }
    // andar (o caminho é estreito: quase só pra frente e pra trás)
    const d = Input.dir();
    Input.consumeAction();
    const heavy = 1 - k * 0.35;
    if (d.x || d.y) {
      if (Math.abs(d.x) > Math.abs(d.y) + 0.01) st.dir = d.x > 0 ? 'right' : 'left';
      else st.dir = d.y > 0 ? 'down' : 'up';
      st.x = Math.max(-PATH, Math.min(PATH, st.x + d.x * SPEED * heavy * dt));
      st.y = Math.max(-(LEN + 400), Math.min(24, st.y + d.y * SPEED * heavy * dt));
      st.anim += dt * heavy * Math.max(0.55, Math.min(1, Math.hypot(d.x, d.y)));
      st.frame = [1, 0, 2, 0][Math.floor(st.anim * 6) % 4];
    } else {
      st.anim = 0;
      st.frame = 0;
    }
    st.depth = Math.max(st.depth, -st.y);
    // as silhuetas que ficaram para trás somem
    for (const s of st.sils) {
      if (!s.fading && s.y > st.y + 46) s.fading = true;
      if (s.fading && s.a > 0) s.a = Math.max(0, s.a - dt * (1.2 + Math.random() * 1.5));
      if (s.twitch > 0) s.twitch -= dt;
      else if (Math.random() < dt * 0.05) s.twitch = 0.12;
    }
    // gente passando no meio da multidão (andando ou correndo)
    const crowd = crowdAt(st.depth);
    st.nextWalker -= dt;
    if (st.nextWalker <= 0 && crowd > 0.12) {
      spawnWalker();
      st.nextWalker = (1.1 + Math.random() * 1.8) / (0.4 + crowd);
    }
    for (const w of st.walkers) {
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.ph += dt * (w.run ? 11 : 5);
      // no corredor vazio não sobra ninguém
      if (crowd < 0.08 || st.depth > CROWD_END - 40) w.a = Math.max(0, (w.a == null ? 1 : w.a) - dt * 1.4);
    }
    st.walkers = st.walkers.filter((w) => (w.a == null || w.a > 0) && Math.abs(w.y - st.y) < 160 && Math.abs(w.x) < SIDE1 + 20);
    Sound.dreamSet(k, crowd);
    // pegou
    if (k >= 1) {
      st.grab = 0;
      st.shake = 5;
      st.flash = 1;
      Sound.dreamGrab();
      Input.releaseAll();
    }
    return null;
  }

  // -------- desenho --------
  function floor(ctx, cam) {
    // chão do corredor (o resto é breu)
    const x0 = -WALL - cam.x, x1 = WALL - cam.x;
    R(ctx, x0, 0, x1 - x0, H, '#3a3744');
    const ty0 = Math.floor(cam.y / 16) * 16;
    for (let y = ty0; y < cam.y + H + 16; y += 16) {
      R(ctx, x0, y - cam.y, x1 - x0, 1, '#2c2a34');
      const off = ((y / 16) & 1) * 8;
      for (let x = -WALL + off; x < WALL; x += 16) R(ctx, x - cam.x, y - cam.y, 1, 16, '#302e38');
    }
    // manchas
    const r = rng(Math.floor(cam.y / 64) * 7 + 3);
    for (let y = Math.floor(cam.y / 64) * 64; y < cam.y + H + 64; y += 64) {
      const rr = rng(Math.floor(y) * 13 + 5);
      for (let i = 0; i < 3; i++) R(ctx, -WALL + rr() * WALL * 2 - cam.x, y + rr() * 60 - cam.y, 4 + rr() * 10, 2 + rr() * 4, '#2a2830');
    }
    void r;
    // paredes do corredor
    for (const sx of [-1, 1]) {
      const wx = (sx < 0 ? -WALL - 10 : WALL) - cam.x;
      R(ctx, wx, 0, 10, H, '#141219');
      R(ctx, sx < 0 ? wx + 9 : wx, 0, 1, H, '#34303e');
    }
    // começo do corredor (atrás dele)
    const by = 34 - cam.y;
    if (by < H) {
      R(ctx, x0 - 10, by, x1 - x0 + 20, H - by, '#000');
      R(ctx, x0, by, x1 - x0, 2, '#34303e');
    }
  }

  function drawSil(ctx, cam, s, leg, alpha) {
    const spr = SIL[s.v][leg];
    const sx = Math.round(s.x - 8 - cam.x + (s.twitch > 0 ? 1 : 0)), sy = Math.round(s.y - SH - cam.y);
    if (sx < -20 || sx > W + 4 || sy < -30 || sy > H + 4) return;
    if (alpha < 1) {
      // somem em "chuvisco"
      if (Math.random() > alpha) return;
      ctx.globalAlpha = Math.max(0.15, alpha);
    }
    ctx.drawImage(spr.c, sx, sy);
    ctx.globalAlpha = 1;
  }

  function render(ctx, fadeIn) {
    if (!st) return;
    const k = progress();
    const g = st.grab >= 0 ? st.grab : -1;
    const shake = st.shake + (g >= 0 ? 2 : k * 0.6);
    const cam = {
      x: Math.round(st.x - W / 2 + (Math.random() * 2 - 1) * shake),
      y: Math.round(st.y - 12 - H / 2 + (Math.random() * 2 - 1) * shake),
    };
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    floor(ctx, cam);
    // multidão + gente passando + o menino, por ordem de profundidade
    const list = [];
    for (const s of st.sils) if (s.a > 0 && Math.abs(s.y - st.y) < 150) list.push({ y: s.y, s });
    for (const w of st.walkers) list.push({ y: w.y, w });
    list.push({ y: st.y, me: true });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.me) {
        const set = Sprites[st.dir];
        const img = g >= 0 ? Sprites.kneel : set[st.frame] || set[0];
        const jx = g >= 0 || k > 0.85 ? (Math.random() < 0.5 ? -1 : 1) : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(Math.round(st.x - 5 - cam.x), Math.round(st.y - 1 - cam.y), 10, 2);
        ctx.drawImage(img, Math.round(st.x - 8 - cam.x + jx), Math.round(st.y - 23 - cam.y));
      } else if (it.s) drawSil(ctx, cam, it.s, 0, it.s.a);
      else {
        const w = it.w;
        const leg = Math.floor(w.ph) % 2 ? 1 : 2;
        drawSil(ctx, cam, { x: w.x, y: w.y - (w.run && Math.sin(w.ph * Math.PI) > 0 ? 1 : 0), v: w.v, twitch: 0 }, leg, w.a == null ? 1 : w.a);
      }
    }
    // luz: quase nada, só em volta dele (e encolhendo)
    const pr = 88 - k * 34;
    const crowd = crowdAt(st.depth);
    Effects.post(ctx, {
      ambient: [0.03, 0.03, 0.05],
      lights: [
        { x: st.x - cam.x, y: st.y - 10 - cam.y, r: pr, c: [0.62, 0.64, 0.86], i: 1.0 - k * 0.3 },
        // névoa fraca lá na frente: as silhuetas aparecem recortadas contra ela
        { x: -cam.x, y: st.y - 105 - cam.y, r: 120, c: [0.4, 0.44, 0.7], i: 0.3 * (0.35 + crowd * 0.65) * (1 - k * 0.6) },
      ],
      desat: 0.55,
      vignette: 0.95 + k * 0.7,
      noise: 0.07 + k * 0.07,
      fade: Math.max(fadeIn || 0, 0),
      glitch: k > 0.7 ? (k - 0.7) * 0.4 : 0,
      tint: [1 + st.flash * 0.8, 1 - st.flash * 0.2, 1 - st.flash * 0.2],
    });
    // olhos: quem está na frente dele olha (brilham no escuro, seguindo ele)
    const ef = 1 - (fadeIn || 0);
    for (const s of st.sils) {
      if (s.a <= 0.05 || s.y > st.y + 3) continue;
      const dist = st.y - s.y;
      if (dist > 125) continue;
      if (((st.t * 0.7 + s.ph) % 6) < 0.13) continue; // piscou
      const spr = SIL[s.v][0];
      const look = st.x > s.x + 4 ? 1 : st.x < s.x - 4 ? -1 : 0;
      const ex = Math.round(s.x - 8 - cam.x) + spr.ex + look + (s.twitch > 0 ? 1 : 0);
      const ey = Math.round(s.y - SH - cam.y) + spr.ey;
      if (ex < 0 || ex >= W || ey < 0 || ey >= H) continue;
      const a = Math.max(0, Math.min(1, (0.35 + (1 - dist / 125) * 0.65))) * s.a * ef;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#d6d2e6';
      ctx.fillRect(ex - 2, ey, 1, 1);
      ctx.fillRect(ex + 1, ey, 1, 1);
      ctx.globalAlpha = 1;
    }
    drawHands(ctx, k, g, cam);
    if (st.flash > 0) {
      ctx.fillStyle = `rgba(255,240,240,${Math.min(0.85, st.flash * 0.8)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // as mãos: cada uma começa a se esticar num ponto do caminho
  const HANDS = [
    { ax: -14, ay: -12, s: 0.08, ph: 0.3 },
    { ax: W + 14, ay: H + 12, s: 0.14, ph: 1.7 },
    { ax: W + 16, ay: -10, s: 0.22, ph: 2.9 },
    { ax: -16, ay: H + 10, s: 0.3, ph: 4.1 },
    { ax: -18, ay: H * 0.55, s: 0.4, ph: 5.3 },
    { ax: W + 18, ay: H * 0.4, s: 0.48, ph: 0.9 },
    { ax: W * 0.24, ay: H + 16, s: 0.56, ph: 2.2 },
    { ax: W * 0.78, ay: -16, s: 0.62, ph: 3.6 },
    { ax: W * 0.62, ay: H + 16, s: 0.7, ph: 4.8 },
    { ax: W * 0.36, ay: -16, s: 0.76, ph: 6.1 },
  ];
  function drawHands(ctx, k, g, cam) {
    const tx = st.x - cam.x, ty = st.y - 12 - cam.y; // o menino na tela
    for (const h of HANDS) {
      let e = Math.max(0, Math.min(1, (k - h.s) / (1 - h.s)));
      if (e <= 0 && g < 0) continue;
      e = Math.pow(e, 1.15);
      const dx = tx - h.ax, dy = ty - h.ay;
      const dist = Math.hypot(dx, dy);
      // param a uma distância dele... até pegarem
      let reach = 0.03 + e * 0.87;
      if (g >= 0) reach = Math.min(1.0, 0.9 + g * 0.6);
      const stop = dist - 10;
      const L = Math.min(stop, dist * reach);
      const bx = h.ax + (dx / dist) * L, by = h.ay + (dy / dist) * L;
      drawArm(ctx, h.ax, h.ay, bx, by, st.t, {
        ph: h.ph,
        thick: 3.4,
        wiggle: g >= 0 ? 2 : 7,
        open: g >= 0 ? Math.max(0, 1 - g * 3) : 0.7 + Math.sin(st.t * 1.3 + h.ph) * 0.3,
        size: 1,
      });
    }
  }

  function stop() {
    Sound.dreamStop(false);
    st = null;
  }

  return {
    start,
    update,
    render,
    stop,
    drawInBed,
    drawFloorPhone,
    drawFloorPhoneScreen,
    drawArm,
    bedCenter,
    phoneAt,
    SIL,
    get progress() { return progress(); },
    get state() { return st; },
  };
})();
