// Núcleo do jogo: estados, intro, exploração, queda, desespero e fim seco.
(function () {
  const C = window.CONFIG;
  const W = C.W, H = C.H, T = C.TILE;

  // ---- parâmetros de teste pela URL (ex.: ?skip&t=145) ----
  const QS = new URLSearchParams(location.search);
  const DEBUG = {
    skip: QS.has('skip'),
    t: parseFloat(QS.get('t')) || 0,
    nomusic: QS.has('nomusic'),
    hud: QS.has('debug'),
    creature: QS.has('creature'), // força a criatura no espelho
    apparition: QS.has('apparition'), // força a aparição em toda troca de cômodo
    minigame: QS.has('minigame'), // força o minigame no computador
    // rota do sonho: ?dream força a chance na cama; ?dream=sleep|corridor|battle|dead pula direto
    dream: QS.has('dream') ? QS.get('dream') || 'force' : null,
  };
  // estados da rota do sonho (a música principal já morreu)
  const DREAMY = ['sleep', 'dream', 'battle', 'cut', 'dead'];

  const screen = document.getElementById('screen');
  const sctx = screen.getContext('2d');
  const crt = document.getElementById('crt');
  const controls = document.getElementById('controls');
  const buf = document.createElement('canvas');
  buf.width = W;
  buf.height = H;
  const ctx = buf.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  // se o celular reiniciar a GPU (tela pisca), confere na hora os desenhos guardados
  screen.addEventListener('contextrestored', () => Pre.check());

  World.prerender();

  // =====================================================================
  //  LAYOUT (desktop / celular retrato / celular paisagem)
  // =====================================================================
  let touchUI = Input.isTouch;
  let scale = 1;
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const portrait = vh > vw;
    let availH = vh;
    if (touchUI && portrait) availH = Math.min(vh * 0.58, vh - 230);
    scale = Math.min(vw / W, availH / H);
    // escala inteira quando sobra espaço (pixels mais nítidos)
    if (scale >= 2) {
      const si = Math.floor(scale);
      if (scale - si < 0.35) scale = si;
    }
    const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
    const left = Math.floor((vw - cw) / 2);
    const top = touchUI && portrait ? Math.max(0, Math.floor((availH - ch) / 2) + 8) : Math.floor((vh - ch) / 2);
    for (const el of [screen, crt]) {
      el.style.width = cw + 'px';
      el.style.height = ch + 'px';
      el.style.left = left + 'px';
      el.style.top = top + 'px';
    }
    crt.style.backgroundSize = `100% ${Math.max(2, scale)}px`;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    screen.width = Math.round(cw * dpr);
    screen.height = Math.round(ch * dpr);
    sctx.imageSmoothingEnabled = false;
    controls.classList.toggle('portrait', portrait);
    controls.classList.toggle('landscape', !portrait);
    controls.style.setProperty('--vh', vh + 'px');
    if (touchUI && portrait) {
      controls.style.setProperty('--ctrl-top', top + ch + 'px');
    }
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));
  layout();

  // =====================================================================
  //  ESTADO
  // =====================================================================
  // O jogo abre direto nas mensagens. ('start' só existe no modo de teste ?skip)
  let state = DEBUG.skip ? 'start' : 'intro'; // intro -> gap -> play -> end
  Sound.tryEarly();
  let stateT = 0;
  let paused = false;
  let clock = 0; // relógio de reserva (se a música falhar)

  const intro = { i: 0, chars: 0, acc: 0, done: false, out: 0, inT: 0 };

  const player = {
    x: C.START_POS.x * T,
    y: C.START_POS.y * T,
    dir: 'down',
    anim: 0,
    frame: 0,
    moving: false,
  };
  let room = C.START_ROOM;
  if (QS.get('pos')) {
    const [px, py] = QS.get('pos').split(',').map(Number);
    const r = World.roomAt(px * T, py * T);
    if (r) { player.x = px * T; player.y = py * T; room = r; }
  }
  let trans = null; // { phase:'out'|'in', t, next }
  let dialog = null;
  let shake = 0;
  let flash = 0;
  let pulse = 0;
  let nextBeat = 0;
  let throb = 0; // pulso visual de cada batida do coração
  let skipped = false;
  let fallDone = false;
  let trembleStarted = false;
  let despairStarted = false;
  let lastT = 0;
  let fsTried = false;

  function setState(s) {
    state = s;
    stateT = 0;
  }

  // Toque/tecla: destrava áudio e (no celular) tenta tela cheia
  Input.onGesture((e) => {
    Sound.unlock();
    if (e && e.type !== 'keydown') touchUI = touchUI || e.pointerType === 'touch' || e.type === 'touchend';
    if (!fsTried && (state === 'start' || state === 'intro') && touchUI && e.type !== 'keydown') {
      fsTried = true;
      const el = document.documentElement;
      const rfs = el.requestFullscreen || el.webkitRequestFullscreen;
      if (rfs && !document.fullscreenElement) {
        try {
          const p = rfs.call(el, { navigationUI: 'hide' });
          if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (_) { /* ignore */ } layout(); }).catch(() => {});
        } catch (_) { /* ignore */ }
      }
    }
    // volta da pausa (dentro do gesto, exigência do iOS)
    if ((state === 'play' || DREAMY.includes(state)) && paused) {
      paused = false;
      Sound.resumeAll();
      Input.clear();
      return;
    }
    // se o navegador bloqueou a música, tenta de novo dentro do gesto
    if (state === 'play' && !paused && Sound.musicStarted && Sound.music.paused && !Sound.music.ended) {
      const p = Sound.music.play();
      if (p && p.catch) p.catch(() => {});
    }
  });

  // fim seco assim que a música termina (mesmo se o loop estiver atrasado)
  Sound.music.addEventListener('ended', () => {
    if (state === 'play') endGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (state === 'play' || DREAMY.includes(state))) {
      paused = true;
      Sound.pauseAll();
      Input.releaseAll();
    }
  });

  // =====================================================================
  //  TEMPO DA MÚSICA
  // =====================================================================
  function songTime() {
    if (DEBUG.nomusic || Sound.musicError) return clock;
    if (Sound.musicStarted) {
      const t = Sound.musicTime();
      if (t > 0) clock = t;
      return t;
    }
    return clock;
  }
  function songEnd() {
    return DEBUG.nomusic || Sound.musicError ? 342.05 : Sound.musicDuration();
  }

  // =====================================================================
  //  TEXTO (máquina de escrever)
  // =====================================================================
  function charDelay(ch) {
    if (ch === ',') return 0.2;
    if (ch === '.' || ch === '?' || ch === '!') return 0.34;
    return 0.045;
  }

  function typeStep(obj, text, dt, pitch) {
    const arr = [...text];
    obj.acc += dt;
    while (!obj.done && obj.acc >= 0) {
      const ch = arr[obj.chars];
      obj.chars++;
      obj.acc -= charDelay(ch);
      if (ch !== ' ' && obj.chars % 2 === 1) Sound.bip(pitch);
      if (obj.chars >= arr.length) obj.done = true;
    }
  }

  function drawArrow(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 7, 1);
    ctx.fillRect(x + 1, y + 1, 5, 1);
    ctx.fillRect(x + 2, y + 2, 3, 1);
    ctx.fillRect(x + 3, y + 3, 1, 1);
  }

  // =====================================================================
  //  DIÁLOGO (interações durante a exploração)
  // =====================================================================
  function openDialog(text) {
    dialog = { text, chars: 0, acc: 0, done: false, t: 0 };
    Sound.confirm();
  }
  function drawDialog() {
    if (!dialog) return;
    const x = 8, h = 40, y = H - h - 6, w = W - 16;
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e8e4f0';
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = '#4a4554';
    ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
    ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
    const lines = Font.wrap(dialog.text, 35);
    let left = dialog.chars;
    lines.forEach((ln, i) => {
      const arr = [...ln];
      const n = Math.max(0, Math.min(arr.length, left));
      left -= arr.length + 1;
      Font.draw(ctx, arr.slice(0, n).join(''), x + 10, y + 8 + i * 11, '#e8e4f0');
    });
    if (dialog.done && Math.floor(dialog.t * 2.5) % 2 === 0) drawArrow(x + w - 14, y + h - 9, '#e8e4f0');
  }

  // =====================================================================
  //  JOGADOR
  // =====================================================================
  const FEET_W = 5, FEET_H = 6;
  function free(x, y) {
    return !World.blocked(x - FEET_W, y - FEET_H, x + FEET_W, y);
  }
  function move(dx, dy) {
    if (dx) {
      if (free(player.x + dx, player.y)) player.x += dx;
      else if (!dy) nudge('y', dx);
    }
    if (dy) {
      if (free(player.x, player.y + dy)) player.y += dy;
      else if (!dx) nudge('x', dy);
    }
  }
  // ajuda a passar por portas mesmo desalinhado
  function nudge(axis, d) {
    const step = Math.abs(d);
    for (let off = 1; off <= 11; off++) {
      for (const s of [1, -1]) {
        const o = off * s;
        const ok = axis === 'y' ? free(player.x + d, player.y + o) : free(player.x + o, player.y + d);
        if (ok) {
          const m = Math.min(step, off) * s;
          if (axis === 'y' && free(player.x, player.y + m)) player.y += m;
          if (axis === 'x' && free(player.x + m, player.y)) player.x += m;
          return;
        }
      }
    }
  }

  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  // o que está na frente do menino (só do mesmo cômodo: nada atravessa parede)
  function interactTarget() {
    const [vx, vy] = DIRV[player.dir];
    // anda pela linha do olhar: só vale o que está no mesmo cômodo. Dentro da parede só
    // conta o que está pendurado nela do nosso lado; atravessou a parede, para (o móvel do
    // cômodo vizinho, atrás dela, não responde).
    let inWall = false;
    const mine = (g) => {
      const r = World.furnRoom(g);
      return inWall ? (g.room ? g.room === room : r === null) : r === room || r === null;
    };
    for (let dist = 2; dist <= 26; dist += 2) {
      const px = player.x + vx * dist, py = player.y - 4 + vy * dist;
      if (World.wallAt(px, py)) inWall = true;
      else if (inWall) return null;
      if (dist < 8) continue;
      const f = World.furnitureAt(px, py, mine);
      if (f && (f.action || f.desc)) return f;
    }
    return null;
  }

  function tryInteract(t) {
    const f = interactTarget();
    if (!f) return;
    if (f.action === 'mirror') {
      Mirror.open(t, f.mirror, DEBUG.creature);
      return;
    }
    if (f.action === 'phone') {
      Phone.open();
      return;
    }
    if (f.sleep) {
      // tentou deitar: depois de ler a Isa, às vezes ele dorme de verdade (nunca perto da crise)
      const safe = t < C.TREMBLE_AT - C.DREAM_SAFE_GAP;
      if (safe && (Phone.readAmor || DEBUG.dream) && (DEBUG.dream || Math.random() < C.DREAM_CHANCE)) {
        startSleep();
        return;
      }
    }
    if (f.action === 'pc') {
      // easter egg: às vezes abre o minigame (nunca perto da crise)
      const safe = t < C.TREMBLE_AT - C.MINIGAME_SAFE_GAP;
      if (safe && (DEBUG.minigame || Math.random() < C.MINIGAME_CHANCE)) {
        Minigame.open();
        return;
      }
    }
    if (f.desc) openDialog(f.desc);
  }

  function updateExplore(dt, t) {
    if (trans) return;
    if (Phone.active) {
      Phone.update(dt, Input.consumeAction(), Input.consumeBack());
      return;
    }
    if (Minigame.active) {
      const r = Minigame.update(dt, Input.consumeAction(), Input.consumeBack());
      if (r === 'won') openDialog(C.MINIGAME_WIN);
      else if (r === 'lost') openDialog(C.MINIGAME_LOSE);
      return;
    }
    if (Mirror.active) {
      const r = Mirror.update(dt, Input.consumeAction() || Input.consumeBack());
      if (r === 'grabbed') {
        shake = 5;
        Input.releaseAll();
      }
      return;
    }
    const dz = Mirror.dazeK();
    Input.consumeBack(); // "voltar" não faz nada andando pela casa
    if (Mirror.recovering) {
      // acabou de ser pego: fica de joelhos um instante
      Input.consumeAction();
      player.moving = false;
      return;
    }
    if (dialog) {
      dialog.t += dt;
      if (!dialog.done) typeStep(dialog, dialog.text, dt, 440);
      if (Input.consumeAction()) {
        if (!dialog.done) { dialog.chars = [...dialog.text].length; dialog.done = true; }
        else dialog = null;
      }
      player.moving = false;
      player.frame = 0;
      return;
    }
    if (Input.consumeAction()) {
      if (dz < 0.4) tryInteract(t);
      if (dialog || Mirror.active) return;
    }
    const d = Input.dir();
    // atordoado: anda devagar e meio torto
    if (dz > 0 && (d.x || d.y)) {
      d.x += Math.sin(t * 1.9) * 0.45 * dz;
      d.y += Math.cos(t * 1.4) * 0.3 * dz;
    }
    // pouco antes da queda o corpo fica pesado
    const heavy = (t > 138 ? Math.max(0.62, 1 - (t - 138) / 12 * 0.38) : 1) * (1 - 0.45 * dz);
    const sp = C.PLAYER_SPEED * heavy;
    if (d.x || d.y) {
      if (Math.abs(d.x) > Math.abs(d.y) + 0.01) player.dir = d.x > 0 ? 'right' : 'left';
      else if (Math.abs(d.y) > Math.abs(d.x) + 0.01) player.dir = d.y > 0 ? 'down' : 'up';
      else if (!((d.x > 0 && player.dir === 'right') || (d.x < 0 && player.dir === 'left') || (d.y > 0 && player.dir === 'down') || (d.y < 0 && player.dir === 'up'))) player.dir = d.y > 0 ? 'down' : 'up';
      move(d.x * sp * dt, d.y * sp * dt);
      player.anim += dt * heavy * Math.max(0.55, Math.min(1, Math.hypot(d.x, d.y))); // passo acompanha o quanto o joystick foi empurrado
      player.frame = [1, 0, 2, 0][Math.floor(player.anim * 7) % 4];
      player.moving = true;
    } else {
      player.anim = 0;
      player.frame = 0;
      player.moving = false;
    }
    // troca de cômodo -> corte
    const r = World.roomAt(player.x, player.y - 3);
    if (r && r !== room) {
      trans = { phase: 'out', t: 0, next: r };
    }
  }

  function updateTransition(dt) {
    if (!trans) return 0;
    trans.t += dt;
    const OUT = 0.22, IN = 0.26;
    if (trans.phase === 'out') {
      if (trans.t >= OUT) {
        room = trans.next;
        const [vx, vy] = DIRV[player.dir];
        for (let i = 0; i < 6; i++) if (free(player.x + vx, player.y + vy)) { player.x += vx; player.y += vy; }
        Apparition.clear();
        Apparition.trySpawn(room, player, lastT, DEBUG.apparition);
        trans = { phase: 'in', t: 0 };
        return 1;
      }
      return trans.t / OUT;
    }
    if (trans.t >= IN) {
      trans = null;
      return 0;
    }
    return 1 - trans.t / IN;
  }

  // =====================================================================
  //  DESESPERO
  // =====================================================================
  function despair(t) {
    if (t < C.FALL_AT) return 0;
    const x = Math.min(1, (t - C.FALL_AT) / (C.DESPAIR_FULL_AT - C.FALL_AT));
    return Math.pow(x, 1.05);
  }

  function lightsFor(t, D, cam) {
    const out = [];
    const list = World.LIGHTS[room] || [];
    for (const L of list) {
      let i = L.i;
      if (L.kind === 'lamp') {
        const offAt = 0.46;
        if (D > offAt) i = 0;
        else if (D > offAt - 0.12) i *= Math.random() < 0.25 + (D - offAt + 0.12) * 4 ? 0.1 : 1;
        else if (t > C.TREMBLE_AT) i *= 0.92 + Math.random() * 0.08;
      } else if (L.kind === 'screen') {
        i *= D > 0.6 ? 0 : 0.85 + Math.random() * 0.15;
      } else if (L.kind !== 'tiny') {
        i *= 1 - D * 0.75;
      }
      out.push({ x: L.x - cam.x, y: L.y - cam.y, r: L.r, c: L.c, i, minX: L.minX != null ? L.minX - cam.x : undefined });
    }
    // luz suave em volta do menino
    const pr = 48 - D * 16;
    out.push({ x: player.x - cam.x, y: player.y - 8 - cam.y, r: pr, c: [0.85, 0.8, 0.82], i: 0.36 + D * 0.1 });
    return out;
  }

  function updateStory(dt, t) {
    // 2:30 — o drop: trava e treme
    if (t >= C.TREMBLE_AT && !trembleStarted) {
      trembleStarted = true;
      dialog = null;
      Mirror.reset(); // nunca mistura o espelho com a crise
      Phone.close();
      Apparition.clear();
      Minigame.close();
      if (trans) {
        if (trans.next) room = trans.next;
        trans = null;
      }
      player.moving = false;
      player.frame = 0;
      shake = 3;
      flash = 0.5;
      nextBeat = t + 0.2; // o coração dispara já no drop
      controls.classList.add('fade');
      Input.releaseAll();
    }
    // 2:33 — cai no chão
    if (t >= C.FALL_AT && !fallDone) {
      fallDone = true;
      shake = 6;
      Sound.thud();
      if (!despairStarted) {
        despairStarted = true;
        Sound.startDespair();
      }
      Effects.reset();
    }
    // coração: acelera com a crise (~100 -> ~160 bpm) e fica irregular (palpitação)
    if (trembleStarted && t >= nextBeat) {
      const D = despair(t);
      let interval = 0.6 - 0.22 * D;
      const gap = Math.max(0.11, 0.17 - D * 0.05);
      const r = Math.random();
      const strong = skipped;
      skipped = false;
      if (D > 0.12 && r < 0.1 + D * 0.14) interval *= 0.45; // batida antecipada
      else if (D > 0.25 && r > 0.93 - D * 0.06) { interval *= 1.9; skipped = true; } // falha... e volta forte
      Sound.heartbeat((0.42 + D * 0.5) * (strong ? 1.35 : 1), gap);
      pulse = Math.max(pulse, 0.14 + D * 0.26 + (strong ? 0.15 : 0));
      throb = strong ? 1.6 : 1;
      nextBeat = t + interval;
    }
    if (fallDone) {
      const D = despair(t);
      Sound.setDespair(D);
      const ps = screenPos();
      Effects.updateWords(dt, D, ps);
    }
  }

  function screenPos() {
    const cam = World.camera(room, player.x, player.y, W, H);
    return { x: player.x - cam.x, y: player.y - 8 - cam.y };
  }

  // =====================================================================
  //  UPDATE
  // =====================================================================
  function update(dt) {
    stateT += dt;
    Sound.update();

    if (state === 'start') {
      if (Input.consumeAction()) {
        Sound.confirm();
        if (DEBUG.skip) startGame();
        else setState('intro');
      }
      return;
    }

    if (state === 'intro') {
      const text = C.INTRO_TEXTS[intro.i];
      if (intro.out > 0) {
        intro.out += dt;
        if (intro.out > 0.45) {
          intro.i++;
          intro.chars = 0; intro.acc = -0.35; intro.done = false; intro.out = 0; intro.inT = 0;
          if (intro.i >= C.INTRO_TEXTS.length) setState('gap');
        }
        Input.clear();
        return;
      }
      intro.inT += dt;
      if (!intro.done) typeStep(intro, text, dt, 494);
      if (Input.consumeAction()) {
        if (!intro.done) {
          intro.chars = [...text].length;
          intro.done = true;
        } else {
          intro.out = 0.0001;
          Sound.bip(392);
        }
      }
      return;
    }

    if (state === 'gap') {
      Input.clear();
      if (stateT > 1.6) startGame();
      return;
    }

    if (DREAMY.includes(state)) {
      if (paused) {
        if (Input.consumeAction()) {
          paused = false;
          Sound.resumeAll();
        }
        return;
      }
      updateDream(dt);
      return;
    }

    if (state === 'play') {
      if (paused) {
        if (Input.consumeAction()) {
          paused = false;
          Sound.resumeAll();
        }
        return;
      }
      clock += dt;
      const t = songTime();
      lastT = t;
      if (t >= songEnd() - 0.03 || Sound.music.ended) {
        endGame();
        return;
      }
      if (t < C.TREMBLE_AT) {
        updateExplore(dt, t);
        Mirror.tickDaze(dt);
        Apparition.update(dt, room);
      } else Input.clear();
      updateStory(dt, t);
      shake = Math.max(0, shake - dt * 9);
      flash = Math.max(0, flash - dt * 1.2);
      pulse = Math.max(0, pulse - dt * 0.5);
      throb = Math.max(0, throb - dt * 7);
    }
  }

  function startGame() {
    setState('play');
    clock = DEBUG.t || 0;
    if (!DEBUG.nomusic) Sound.startMusic(DEBUG.t || 0);
    if (touchUI) {
      controls.classList.remove('hidden');
      layout();
    }
    if (DEBUG.t >= C.TREMBLE_AT) controls.classList.add('fade');
    if (DEBUG.dream && DEBUG.dream !== 'force') jumpDream(DEBUG.dream);
  }

  // =====================================================================
  //  ROTA DO SONHO: deita, dorme, corredor, batalha, acorda morto.
  // =====================================================================
  const SLEEP_END = 9.2;
  const SLEEP_LINE = 'talvez se eu dormir, passa.';
  const sleepLine = { chars: 0, acc: -0.2, done: false };
  function startSleep() {
    dialog = null;
    Phone.close();
    Minigame.close();
    Mirror.reset();
    Apparition.clear();
    trans = null;
    player.moving = false;
    player.frame = 0;
    shake = 0;
    flash = 0;
    pulse = 0;
    throb = 0;
    setState('sleep');
    Sound.fadeOutMusic(5.5);
    Sound.battleLoad();
    controls.classList.add('fade');
    Input.releaseAll();
  }
  function jumpDream(where) {
    if (!DEBUG.nomusic) Sound.fadeOutMusic(0.3);
    Sound.battleLoad();
    if (where === 'corridor') {
      Dream.start();
      setState('dream');
    } else if (where === 'battle') {
      Battle.open();
      setState('battle');
      controls.classList.add('fade');
    } else if (where === 'dead') {
      controls.classList.add('fade');
      setState('cut');
    } else startSleep();
  }

  function updateDream(dt) {
    if (state === 'sleep') {
      Input.clear();
      if (stateT > 1.6 && stateT < 6) typeStep(sleepLine, SLEEP_LINE, dt, 330);
      if (stateT >= SLEEP_END) {
        Dream.start();
        setState('dream');
        controls.classList.remove('fade');
      }
      return;
    }
    if (state === 'dream') {
      if (Dream.update(dt) === 'grabbed') {
        Dream.stop();
        Battle.open();
        setState('battle');
        controls.classList.add('fade'); // na luta, toca direto nos comandos
      }
      return;
    }
    if (state === 'battle') {
      const r = Battle.update(dt);
      if (r === 'lost' || r === 'giveup') {
        // perdeu de vez (ou escolheu descansar): corta o sonho na hora, silêncio e preto
        Sound.battleStop(true);
        Battle.close();
        controls.classList.add('fade');
        Input.releaseAll();
        setState('cut');
      }
      return;
    }
    Input.clear();
    if (state === 'cut' && stateT >= 0.9) {
      setState('dead');
      Sound.deathRing(9.5);
      deadNotif = 0;
      return;
    }
    if (state === 'dead') {
      // o celular no chão vibra com as mensagens dela. ele não atende.
      const N = C.DEAD_NOTIFS;
      while (deadNotif < N.length && stateT >= N[deadNotif].at) {
        deadNotif++;
        Sound.buzz();
      }
      if (stateT >= 9.5) endGame();
    }
  }

  function endGame() {
    setState('end');
    Sound.hardStop();
    controls.classList.add('hidden');
    document.body.classList.add('ended');
  }

  // =====================================================================
  //  RENDER
  // =====================================================================
  // máscara de transparência dos sprites (para luzes não "furarem" o personagem)
  const alphaMasks = new WeakMap();
  let lastSprite = null;
  function playerCovers(x, y) {
    const s = lastSprite;
    if (!s) return false;
    const lx = x - s.sx, ly = y - s.sy;
    if (lx < 0 || ly < 0 || lx >= s.img.width || ly >= s.img.height) return false;
    let m = alphaMasks.get(s.img);
    if (!m) {
      m = s.img.getContext('2d').getImageData(0, 0, s.img.width, s.img.height).data;
      alphaMasks.set(s.img, m);
    }
    return m[(ly * s.img.width + lx) * 4 + 3] > 0;
  }

  function drawPlayer(cam, t, D) {
    let img, ox, oy;
    let jx = 0, jy = 0;
    if (t >= C.FALL_AT) {
      img = player.dir === 'right' ? Sprites.lyingR : Sprites.lyingL;
      ox = player.x - 12;
      oy = player.y - 15;
      // respiração e soluços
      if (Math.sin(t * 3.6) > 0.55) jy = -1;
      if (Math.random() < 0.03 + D * 0.12) jx = Math.random() < 0.5 ? -1 : 1;
    } else if ((t >= C.FALL_AT - 0.55 && t >= C.TREMBLE_AT) || Mirror.recovering) {
      img = Sprites.kneel;
      ox = player.x - 8;
      oy = player.y - 23;
      jx = Math.random() < 0.5 ? -1 : 1;
    } else {
      const set = Sprites[player.dir];
      img = set[player.frame] || set[0];
      ox = player.x - 8;
      oy = player.y - 23;
      if (t >= C.TREMBLE_AT) {
        jx = Math.random() < 0.6 ? (Math.random() < 0.5 ? -1 : 1) : 0;
        jy = Math.random() < 0.1 ? 1 : 0;
      }
    }
    const sx = Math.round(ox - cam.x + jx), sy = Math.round(oy - cam.y + jy);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    if (t >= C.FALL_AT) ctx.fillRect(sx + 1, sy + 14, 22, 2);
    else ctx.fillRect(sx + 3, sy + 22, 10, 2);
    ctx.drawImage(img, sx, sy);
    lastSprite = { img, sx, sy };
  }

  function renderPlay() {
    const t = lastT;
    const D = despair(t);
    if (Mirror.active) {
      Mirror.render(ctx, t, touchUI);
      drawOverlays(t, D);
      return;
    }
    if (Minigame.active) {
      Minigame.render(ctx, t, touchUI);
      drawOverlays(t, D);
      return;
    }
    const dz = Mirror.dazeK();
    const fadeTrans = updateTransitionValue;
    let cam = World.camera(room, player.x, player.y, W, H);
    // tremor de tela
    const sh = shake + (D > 0.35 ? (D - 0.35) * 2.2 : 0) + dz * 1.2;
    if (sh > 0.05) {
      cam = { x: cam.x + Math.round((Math.random() * 2 - 1) * sh), y: cam.y + Math.round((Math.random() * 2 - 1) * sh) };
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    World.draw(ctx, room, cam, t, W, H);
    Apparition.drawBody(ctx, cam, t);
    drawPlayer(cam, t, D);

    // luz
    const amb = 1 - 0.9 * Math.pow(D, 1.25);
    const pre = t > 140 && t < C.FALL_AT ? Math.min(1, (t - 140) / 10) : 0; // presságio
    const fl = flash;
    const ambient = [
      (0.30 + fl) * amb * (1 - pre * 0.15),
      (0.33 + fl) * amb * (1 - pre * 0.18),
      (0.50 + fl) * amb * (1 - pre * 0.1),
    ];
    // entrada do jogo: fade lento em dithering
    let fade = fadeTrans;
    if (stateT < 3.2) fade = Math.max(fade, 1 - stateT / 3.2);
    fade = Math.max(fade, Mirror.returnFade);
    const target = screenPos();
    Effects.drawTentacles(D, t, target);
    const app = Apparition.postParams(cam, t);
    const lights = lightsFor(t, D, cam);
    if (app) lights.push(app.light);
    Effects.post(ctx, {
      ambient,
      lights,
      swirl: app ? app.swirl : null,
      desat: Math.min(0.9, D * 1.1 + pre * 0.2 + dz * 0.6),
      vignette: 0.35 + D * 0.75 + pulse + pre * 0.2 + dz * (0.45 + Math.sin(t * 4) * 0.15),
      noise: D * 0.11 + (t > C.TREMBLE_AT && t < C.FALL_AT ? 0.04 : 0) + dz * 0.06,
      wave: dz * 4,
      waveT: t,
      fade,
      glitch: D > 0.45 ? (D - 0.45) * 0.5 : 0,
      vcx: W / 2 + (target.x - W / 2) * Math.min(1, D * 1.5),
      vcy: H / 2 + (target.y - H / 2) * Math.min(1, D * 1.5),
      tint: [
        1 + Math.max(0, D - 0.5) * 0.25 + dz * 0.3 + throb * 0.08,
        1 - Math.max(0, D - 0.5) * 0.3 - dz * 0.25 - throb * 0.06,
        1 - Math.max(0, D - 0.5) * 0.2 - dz * 0.2 - throb * 0.06,
      ],
    });
    // visão dupla quando atordoado
    if (dz > 0.02) {
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = 0.38 * dz;
      ctx.drawImage(buf, Math.round(3 + Math.sin(t * 2.7) * 5 * dz), Math.round(Math.cos(t * 1.9) * 2 * dz));
      ctx.globalAlpha = prevA;
    }
    // luzes que "brilham" por cima da escuridão (cidade lá fora)
    World.drawEmissive(ctx, room, cam, t, (1 - fade) * Math.max(0, 1 - D * 1.6), playerCovers);
    Apparition.drawEye(ctx, cam, player, t, 1 - fade);
    if (t >= C.FALL_AT) Effects.drawWords(ctx, D, t, target);
    drawDialog();
    if (Phone.active) Phone.render(ctx, t, touchUI);
    drawOverlays(t, D);
  }

  function drawOverlays(t, D) {
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(0, 0, W, H);
      const s1 = 'pausado';
      Font.draw(ctx, s1, (W - Font.measure(s1)) / 2, H / 2 - 12, '#e8e4f0');
      const s2 = touchUI ? 'toque para continuar' : 'enter para continuar';
      Font.draw(ctx, s2, (W - Font.measure(s2)) / 2, H / 2 + 6, '#77727f');
    }
    if (DEBUG.hud) {
      const m = Math.floor(t / 60), s = (t % 60).toFixed(1);
      Font.draw(ctx, `${m}:${s.padStart(4, '0')} D${D.toFixed(2)} ${room}`, 2, 2, '#7fff7f', { shadow: '#000' });
    }
  }

  const deadFocus = { x: W / 2, y: H / 2 };
  let deadNotif = 0;
  // quanto a tela do celular está acesa (acende a cada mensagem e vai apagando)
  function phoneGlow(s) {
    let g = 0.22;
    for (const n of C.DEAD_NOTIFS) if (s >= n.at) g = Math.max(g, 1 - (s - n.at) / 2.2);
    return Math.max(0.22, g);
  }
  // a notificação mais nova em cima do celular (as outras empilhadas atrás)
  function drawNotifs(cam, s) {
    const shown = C.DEAD_NOTIFS.filter((n) => s >= n.at);
    if (!shown.length) return;
    const p = { x: Dream.phoneAt.x - cam.x, y: Dream.phoneAt.y - cam.y };
    const n = shown[shown.length - 1];
    const age = s - n.at;
    const a = Math.min(1, age / 0.3);
    const w = 68, bh = 18;
    const x0 = Math.round(p.x - 62), y = Math.round(p.y - 34 - Math.max(0, 1 - age / 0.3) * 5);
    // as anteriores, atrás (bordas de cartão)
    for (let i = Math.min(2, shown.length - 1); i >= 1; i--) {
      ctx.fillStyle = i === 1 ? '#77737f' : '#4a4752';
      ctx.fillRect(x0 + i * 2, y + bh - 1 + i * 2, w - i * 4, 2);
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = '#e9e7ee';
    ctx.fillRect(x0, y, w, bh);
    ctx.fillStyle = '#1b1922';
    ctx.fillRect(x0 + 1, y + 1, w - 2, bh - 2);
    ctx.fillStyle = n.call ? '#d84a4a' : '#4fc46e';
    ctx.fillRect(x0 + 3, y + 3, 3, 3);
    ctx.fillStyle = 'rgba(180,200,236,0.4)';
    ctx.fillRect(Math.round(p.x), y + bh + 4, 1, Math.max(1, Math.round(p.y - 6 - (y + bh + 4))));
    ctx.globalAlpha = 1;
    Font.drawSmall(ctx, n.from, x0 + 8, y + 1, '#f2f0f6', { alpha: a });
    Font.drawSmall(ctx, n.time, x0 + w - 3 - Font.measureSmall(n.time), y + 1, '#8a8694', { alpha: a });
    Font.drawSmall(ctx, Font.fitSmall(n.m, w - 6), x0 + 3, y + 9, n.call ? '#e88a8a' : '#c8c4d2', { alpha: a });
  }
  // o quarto com ele (em pé, na cama ou morto)
  function renderBedScene(mode, o) {
    const inBed = mode !== 'stand';
    const cx = inBed ? Dream.bedCenter.x : player.x, cy = inBed ? Dream.bedCenter.y + 34 : player.y;
    const cam = o.center ? { x: Math.round(cx - W / 2), y: Math.round(Dream.bedCenter.y + 10 - H / 2) } : World.camera(room, cx, cy, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    World.draw(ctx, room, cam, lastT, W, H);
    if (inBed) {
      Dream.drawInBed(ctx, cam, mode, o.breath || 0);
      if (o.onScene) o.onScene(cam);
      lastSprite = null;
    } else drawPlayer(cam, lastT, 0);
    const lights = [];
    for (const L of World.LIGHTS[room] || []) {
      let i = L.i * (o.lamp != null ? o.lamp : 1);
      if (L.kind === 'screen') i *= 0.85 + Math.random() * 0.15;
      lights.push({ x: L.x - cam.x, y: L.y - cam.y, r: L.r, c: L.c, i, minX: L.minX != null ? L.minX - cam.x : undefined });
    }
    const hx = inBed ? Dream.bedCenter.x : player.x, hy = inBed ? Dream.bedCenter.y + 4 : player.y - 8;
    lights.push({ x: hx - cam.x, y: hy - cam.y, r: o.glow || 44, c: o.glowC || [0.85, 0.8, 0.82], i: o.glowI || 0.34 });
    for (const L of o.lights || []) lights.push({ x: L.x - cam.x, y: L.y - cam.y, r: L.r, c: L.c, i: L.i });
    deadFocus.x = hx - cam.x - (o.focusDX || 0);
    deadFocus.y = hy - cam.y;
    const a = o.ambient || 1;
    Effects.post(ctx, {
      ambient: [0.3 * a, 0.33 * a, 0.5 * a],
      lights,
      desat: o.desat || 0,
      vignette: o.vignette != null ? o.vignette : 0.4,
      noise: o.noise || 0,
      fade: o.fade || 0,
      tint: o.tint,
    });
    World.drawEmissive(ctx, room, cam, lastT, (1 - (o.fade || 0)) * (o.emissive != null ? o.emissive : 1), playerCovers);
    if (o.after) o.after(cam);
  }

  function renderSleep() {
    const s = stateT;
    if (s < 0.75) {
      renderBedScene('stand', { fade: s / 0.75 });
    } else if (s < 8.2) {
      // deitado: pisca devagar, os olhos pesam e fecham
      const blink = (s > 2.7 && s < 2.86) || (s > 4.1 && s < 4.32) || (s > 4.9 && s < 5.12) || s > 5.4;
      const breath = (Math.sin(s * (2.4 - Math.min(1, s / 8) * 1.1)) + 1) / 2;
      let fade = s < 1.6 ? 1 - (s - 0.75) / 0.85 : 0;
      if (s > 5.6) fade = Math.min(1, (s - 5.6) / 2.6);
      renderBedScene(blink ? 'closed' : 'awake', {
        fade,
        breath,
        lamp: 1 - Math.max(0, (s - 4.5) / 3.5) * 0.6,
        vignette: 0.5 + Math.max(0, s - 3) * 0.12,
        desat: Math.max(0, s - 4) * 0.08,
      });
      // pensamento (some antes de apagar)
      if (s > 1.6 && s < 6.2) {
        const arr = [...SLEEP_LINE];
        const txt = arr.slice(0, sleepLine.chars).join('');
        const alpha = s > 5.4 ? Math.max(0, 1 - (s - 5.4) / 0.8) : 1;
        Font.draw(ctx, txt, Math.round((W - Font.measure(SLEEP_LINE)) / 2), H - 22, '#b8b2c4', { alpha, shadow: '#000' });
      }
    } else {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    }
    drawOverlays(lastT, 0);
  }

  function renderDead() {
    const s = stateT;
    // entra seco (sem fade), escuro, frio e parado; o quarto vai escurecendo junto com o zumbido
    const k = Math.min(1, s / 9.5);
    const glow = phoneGlow(s);
    renderBedScene('dead', {
      fade: 0,
      center: true,
      ambient: 0.75 - k * 0.3,
      lamp: 0.55 - k * 0.25,
      glow: 34,
      glowC: [0.7, 0.76, 0.92],
      glowI: 0.95,
      desat: 0.82,
      vignette: 0.8 + k * 0.6,
      noise: 0.05 + k * 0.08,
      emissive: 0.6,
      tint: [0.92, 0.96, 1.08],
      focusDX: 18,
      lights: [{ x: Dream.phoneAt.x, y: Dream.phoneAt.y, r: 30 + glow * 16, c: [0.62, 0.76, 1.0], i: 0.35 + glow * 0.75 }],
      onScene: (cam) => Dream.drawFloorPhone(ctx, cam, glow),
      after: (cam) => {
        Dream.drawFloorPhoneScreen(ctx, cam, glow);
        drawNotifs(cam, s);
      },
    });
    drawOverlays(lastT, 0);
  }

  function renderStart() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const p = '[teste] enter';
    Font.draw(ctx, p, (W - Font.measure(p)) / 2, H / 2 - 4, '#3e3a46');
  }

  function renderIntro() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (state === 'gap') return;
    const text = C.INTRO_TEXTS[intro.i];
    if (!text) return;
    const lines = Font.wrap(text, 34);
    const lh = 14;
    const y0 = Math.round((H - lines.length * lh) / 2);
    let left = intro.chars;
    let alpha = 1;
    if (intro.out > 0) alpha = Math.max(0, 1 - intro.out / 0.4);
    let lastX = 0, lastY = 0;
    lines.forEach((ln, i) => {
      const arr = [...ln];
      const n = Math.max(0, Math.min(arr.length, left));
      left -= arr.length + 1;
      const x = Math.round((W - arr.length * 8) / 2);
      Font.draw(ctx, arr.slice(0, n).join(''), x, y0 + i * lh, '#e8e4f0', { alpha });
      lastX = x + arr.length * 8;
      lastY = y0 + i * lh;
    });
    if (intro.done && intro.out === 0) {
      if (Math.floor(intro.inT * 2.2) % 2 === 0) drawArrow(Math.min(W - 12, lastX + 4), lastY + 3, '#e8e4f0');
      if (intro.i === 0) {
        const hint = touchUI ? 'toque para continuar' : 'enter para continuar';
        Font.draw(ctx, hint, (W - Font.measure(hint)) / 2, H - 16, '#3e3a46');
      }
    }
    // primeira mensagem: dica dos fones
    if (intro.i === 0 && intro.out === 0) {
      const s = 'use fones de ouvido.';
      Font.draw(ctx, s, (W - Font.measure(s)) / 2, 14, '#4a4654');
      if (touchUI && window.innerHeight > window.innerWidth) {
        const s2 = '(melhor com o celular deitado)';
        Font.draw(ctx, s2, (W - Font.measure(s2)) / 2, 26, '#36323e');
      }
    }
  }

  function blit() {
    sctx.imageSmoothingEnabled = false;
    if (state === 'dead') {
      // a câmera vai chegando devagar no rosto dele
      const k = Math.min(1, stateT / 9.5);
      const z = 1 + 0.75 * k * k * (3 - 2 * k);
      const sw = W / z, sh = H / z;
      const cx = W / 2 + (deadFocus.x - W / 2) * k, cy = H / 2 + (deadFocus.y + 6 - H / 2) * k;
      const sx = Math.max(0, Math.min(W - sw, cx - sw / 2)), sy = Math.max(0, Math.min(H - sh, cy - sh / 2));
      sctx.drawImage(buf, sx, sy, sw, sh, 0, 0, screen.width, screen.height);
      return;
    }
    // a cada batida do coração a tela "pulsa" um pouquinho
    const z = state === 'play' && throb > 0 ? 1 + throb * (0.008 + despair(lastT) * 0.018) : 1;
    if (z > 1.0005) {
      const w = screen.width * z, h = screen.height * z;
      sctx.drawImage(buf, (screen.width - w) / 2, (screen.height - h) / 2, w, h);
    } else sctx.drawImage(buf, 0, 0, screen.width, screen.height);
  }

  // =====================================================================
  //  LOOP
  // =====================================================================
  let last = performance.now();
  let updateTransitionValue = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'end') {
      // fim seco: só preto.
      sctx.fillStyle = '#000';
      sctx.fillRect(0, 0, screen.width, screen.height);
      return; // para o loop
    }
    update(dt);
    Input.setTapAdvances((state === 'play' && !!dialog) || (state === 'battle' && Battle.showingText));
    if (state === 'play' && !paused) updateTransitionValue = updateTransition(dt);
    if (state === 'start') renderStart();
    else if (state === 'intro' || state === 'gap') renderIntro();
    else if (state === 'play') renderPlay();
    else if (state === 'sleep') renderSleep();
    else if (state === 'dream') {
      Dream.render(ctx, Math.max(0, 1 - stateT / 2.5));
      drawOverlays(lastT, 0);
    } else if (state === 'battle') {
      Battle.render(ctx);
      drawOverlays(lastT, 0);
    } else if (state === 'cut') {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    } else if (state === 'dead') renderDead();
    if (state === 'end') {
      sctx.fillStyle = '#000';
      sctx.fillRect(0, 0, screen.width, screen.height);
      return;
    }
    blit();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ganchos para testes
  window.__game = {
    get state() { return state; },
    get room() { return room; },
    set room(v) { room = v; },
    get t() { return lastT; },
    player,
    interactTarget,
    setClock(v) { clock = v; },
  };
})();
