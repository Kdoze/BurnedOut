// Áudio: bips (WebAudio), música (elemento <audio> roteado pelo WebAudio p/ fade e filtro)
// e a camada de "desespero" (drone, coração, sussurros, zumbido).
window.Sound = (function () {
  const C = window.CONFIG;
  let ctx = null;
  let master, sfx, musicGain, musicFilter, despairBus;
  let noiseBuf = null;
  let useGraph = false;
  let unlocked = false;
  let unlocking = false;
  let fadeStartedAt = -1; // usado quando não dá para usar o grafo (volume do elemento)
  let despairNodes = null;
  let ended = false;
  let musicKilled = false; // a música principal foi desligada (rota do sonho)

  const music = new Audio();
  music.src = C.MUSIC_SRC;
  music.preload = 'auto';
  music.loop = false;
  music.setAttribute('playsinline', '');
  let musicError = false;
  let musicStarted = false;
  music.addEventListener('error', () => { musicError = true; });

  function makeNoise() {
    const len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // Cria o contexto de áudio (pode nascer "suspenso" se ainda não houve toque/tecla).
  function ensureCtx() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* ignore */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 1;
        master.connect(ctx.destination);
        sfx = ctx.createGain();
        sfx.gain.value = 1;
        sfx.connect(master);
        despairBus = ctx.createGain();
        despairBus.gain.value = 1;
        despairBus.connect(master);
        noiseBuf = makeNoise();
        // A música passa pelo WebAudio (permite fade no iOS, onde audio.volume não funciona).
        // Em file:// isso deixaria a música muda (CORS), então usamos o volume do elemento.
        if (location.protocol !== 'file:') {
          try {
            const src = ctx.createMediaElementSource(music);
            musicFilter = ctx.createBiquadFilter();
            musicFilter.type = 'lowpass';
            musicFilter.frequency.value = 20000;
            musicFilter.Q.value = 0.5;
            musicGain = ctx.createGain();
            musicGain.gain.value = 0;
            src.connect(musicFilter);
            musicFilter.connect(musicGain);
            musicGain.connect(master);
            useGraph = true;
          } catch (e) {
            useGraph = false;
          }
        }
        // buffer silencioso (destrava iOS antigo)
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
      }
    }
  }

  // Tenta ligar o áudio logo ao abrir (alguns navegadores permitem).
  function tryEarly() {
    try { ensureCtx(); } catch (e) { /* ignore */ }
  }

  // Precisa ser chamado DENTRO de um evento de toque/tecla (regras de autoplay, iOS).
  function unlock() {
    ensureCtx();
    if (ctx && ctx.state !== 'running') ctx.resume();
    // "Destrava" o elemento de áudio dentro do gesto, para poder tocar depois (iOS).
    // Só marca como destravado quando o play() realmente funciona.
    if (!unlocked && !unlocking && !musicStarted) {
      unlocking = true;
      if (!useGraph) music.volume = 0;
      const p = music.play();
      if (p && p.then) {
        p.then(() => {
          unlocked = true;
          unlocking = false;
          if (!musicStarted) {
            music.pause();
            music.currentTime = 0;
          }
        }).catch(() => { unlocking = false; });
      } else {
        unlocked = true;
        unlocking = false;
      }
    }
  }

  function now() {
    return ctx ? ctx.currentTime : 0;
  }

  // ---------------- bips ----------------
  function env(g, t, peak, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  // Bip confortável da digitação
  function bip(pitch) {
    if (!ctx || ended) return;
    const t = now();
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = (pitch || 494) * (1 + (Math.random() - 0.5) * 0.03);
    f.type = 'lowpass';
    f.frequency.value = 1600;
    f.Q.value = 0.3;
    env(g, t, 0.05, 0.004, 0.055);
    o.connect(f); f.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.08);
  }

  function confirm() {
    if (!ctx || ended) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = 'triangle';
    o.frequency.setValueAtTime(587, t);
    o.frequency.setValueAtTime(784, t + 0.05);
    f.type = 'lowpass';
    f.frequency.value = 2500;
    env(g, t, 0.07, 0.005, 0.12);
    o.connect(f); f.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  // Bip áspero das vozes intrusivas
  function voice(intensity) {
    if (!ctx || ended) return;
    const t = now();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700 + intensity * 900;
    const base = 70 + Math.random() * 60;
    for (const mul of [1, 1.06]) {
      const o = ctx.createOscillator();
      o.type = mul === 1 ? 'sawtooth' : 'square';
      o.frequency.value = base * mul;
      o.connect(f);
      o.start(t);
      o.stop(t + 0.09);
    }
    env(g, t, 0.035 + intensity * 0.05, 0.003, 0.07);
    f.connect(g); g.connect(despairBus);
  }

  function noiseBurst(dest, t, dur, freq, q, peak, type) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      g.connect(p);
      out = p;
    }
    s.connect(f); f.connect(g); out.connect(dest);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
  }

  // Sussurro (ruído filtrado) que acompanha as palavras
  function whisper(intensity) {
    if (!ctx || ended) return;
    noiseBurst(despairBus, now(), 0.5 + Math.random() * 0.7, 1400 + Math.random() * 2200, 3 + Math.random() * 4, 0.02 + intensity * 0.05);
  }

  // Baque da queda
  function thud() {
    if (!ctx || ended) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    env(g, t, 0.7, 0.005, 0.45);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.5);
    noiseBurst(sfx, t, 0.25, 250, 0.7, 0.35, 'lowpass');
  }

  // Batida do coração ("tum-tum"). gap = distância entre as duas batidas.
  function heartbeat(vol, gap) {
    if (!ctx || ended) return;
    const t = now();
    const g2 = gap || 0.17;
    [[0, 1], [g2, 0.7]].forEach(([dt, k]) => {
      // grave (sente no peito)
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(78, t + dt);
      o.frequency.exponentialRampToValueAtTime(40, t + dt + 0.14);
      env(g, t + dt, vol * k, 0.006, 0.18);
      o.connect(g); g.connect(despairBus);
      o.start(t + dt);
      o.stop(t + dt + 0.24);
      // "toque" abafado (aparece até em caixinha de celular)
      const o2 = ctx.createOscillator();
      const g3 = ctx.createGain();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(160, t + dt);
      o2.frequency.exponentialRampToValueAtTime(70, t + dt + 0.06);
      env(g3, t + dt, vol * k * 0.35, 0.003, 0.07);
      o2.connect(g3); g3.connect(despairBus);
      o2.start(t + dt);
      o2.stop(t + dt + 0.1);
      noiseBurst(despairBus, t + dt, 0.06, 500, 0.7, vol * k * 0.12, 'lowpass');
    });
  }

  // Drone grave + zumbido agudo (liga na queda, cresce com o desespero)
  function startDespair() {
    if (!ctx || despairNodes) return;
    const t = now();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0;
    lp.connect(g); g.connect(despairBus);
    const oscs = [55, 55.45, 77.8].map((fq) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fq;
      o.connect(lp);
      o.start(t);
      return o;
    });
    // zumbido no ouvido (tinnitus): dois tons quase iguais (tremulam) + um harmônico,
    // com um "pulsar" lento de volume
    const rg = ctx.createGain();
    rg.gain.value = 0;
    const trem = ctx.createGain();
    trem.gain.value = 1;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.23;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0;
    lfo.connect(lfoAmt); lfoAmt.connect(trem.gain);
    lfo.start(t);
    trem.connect(rg); rg.connect(despairBus);
    const ring = [[5200, 1], [5211, 0.8], [7810, 0.22]].map(([fq, a]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fq;
      const ga = ctx.createGain();
      ga.gain.value = a;
      o.connect(ga); ga.connect(trem);
      o.start(t);
      return o;
    });
    // ruído grave contínuo
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    ns.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'lowpass';
    nf.frequency.value = 400;
    const ng = ctx.createGain();
    ng.gain.value = 0;
    ns.connect(nf); nf.connect(ng); ng.connect(despairBus);
    ns.start(t);
    despairNodes = { g, lp, oscs, ring, rg, ns, ng, lfoAmt };
  }

  function setDespair(D) {
    if (!ctx) return;
    const t = now();
    if (despairNodes) {
      despairNodes.g.gain.setTargetAtTime(0.02 + D * 0.11, t, 0.5);
      despairNodes.lp.frequency.setTargetAtTime(160 + D * 260, t, 0.5);
      // o zumbido começa cedo e vai ficando bem presente (e mais agudo)
      const ringD = Math.max(0, (D - 0.04) / 0.96);
      despairNodes.rg.gain.setTargetAtTime(0.004 + Math.pow(ringD, 1.15) * 0.03, t, 0.8);
      despairNodes.lfoAmt.gain.setTargetAtTime(0.35 * ringD, t, 1.0);
      despairNodes.ring.forEach((o, i) => o.frequency.setTargetAtTime([5200, 5211, 7810][i] * (1 + D * 0.16), t, 1.5));
      despairNodes.ng.gain.setTargetAtTime(D * 0.05, t, 0.5);
    }
    if (useGraph && musicFilter) {
      // abafa a música aos poucos (dissociação), sem destruir a música
      const f = 20000 * Math.pow(3800 / 20000, Math.min(1, D * 1.1));
      musicFilter.frequency.setTargetAtTime(f, t, 0.8);
    }
  }

  // ---------------- espelho ----------------
  let mirrorNodes = null;
  // Drone grave que cresce enquanto a criatura está no reflexo
  function mirrorDrone(on) {
    if (!ctx || ended) return;
    const t = now();
    if (on && !mirrorNodes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 5);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(140, t);
      lp.frequency.linearRampToValueAtTime(520, t + 5);
      lp.connect(g); g.connect(master);
      const oscs = [41, 41.6, 61.7, 87.3].map((fq, i) => {
        const o = ctx.createOscillator();
        o.type = i < 2 ? 'sawtooth' : 'triangle';
        o.frequency.value = fq;
        o.connect(lp);
        o.start(t);
        return o;
      });
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      ns.loop = true;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 900;
      nf.Q.value = 6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.05, t + 5);
      ns.connect(nf); nf.connect(ng); ng.connect(master);
      ns.start(t);
      mirrorNodes = { g, oscs, ns, ng };
    } else if (!on && mirrorNodes) {
      const m = mirrorNodes;
      mirrorNodes = null;
      m.g.gain.cancelScheduledValues(t);
      m.g.gain.setTargetAtTime(0.0001, t, 0.08);
      m.ng.gain.cancelScheduledValues(t);
      m.ng.gain.setTargetAtTime(0.0001, t, 0.08);
      for (const o of m.oscs) o.stop(t + 0.5);
      m.ns.stop(t + 0.5);
    }
  }

  // ---------------- minigame (CLUTCH) ----------------
  function gunshot() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(sfx, t, 0.12, 1600, 0.6, 0.22, 'lowpass');
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    env(g, t, 0.28, 0.002, 0.1);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.12);
  }
  function hitmark(head) {
    if (!ctx || ended) return;
    const t = now();
    [head ? 1700 : 1150, head ? 2550 : 0].forEach((f, i) => {
      if (!f) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      env(g, t + i * 0.05, 0.06, 0.002, head ? 0.12 : 0.04);
      o.connect(g); g.connect(sfx);
      o.start(t + i * 0.05);
      o.stop(t + i * 0.05 + 0.15);
    });
  }
  function enemyShot() {
    if (!ctx || ended) return;
    noiseBurst(sfx, now(), 0.1, 800, 0.7, 0.12, 'lowpass');
  }
  function reload() {
    if (!ctx || ended) return;
    const t = now();
    [[0, 320], [0.5, 520], [0.9, 420]].forEach(([dt, f]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = f;
      env(g, t + dt, 0.025, 0.002, 0.03);
      o.connect(g); g.connect(sfx);
      o.start(t + dt);
      o.stop(t + dt + 0.05);
    });
  }

  // Presença: a criatura aparece num canto (grave abafado + sussurro)
  function presence() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(master, t, 1.6, 140, 0.9, 0.16, 'lowpass');
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(54, t);
    o.frequency.linearRampToValueAtTime(43, t + 1.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + 1.7);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + 1.8);
    whisper(0.5);
  }

  // Ela agarra: baque no peito + um gemido agudo subindo
  function grabStart() {
    if (!ctx || ended) return;
    const t = now();
    heartbeat(1.0, 0.12);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.55);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 700;
    f.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + 0.65);
    noiseBurst(master, t, 0.55, 300, 1, 0.12, 'lowpass');
  }

  // Vidro do espelho estilhaçando
  function shatter() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(master, t, 0.5, 4200, 0.7, 0.3, 'highpass');
    noiseBurst(master, t, 0.25, 900, 1.2, 0.18);
    for (let i = 0; i < 14; i++) {
      const dt = Math.random() * 0.6;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 2200 + Math.random() * 4200;
      const g = ctx.createGain();
      env(g, t + dt, 0.03 + Math.random() * 0.04, 0.002, 0.08 + Math.random() * 0.12);
      o.connect(g); g.connect(master);
      o.start(t + dt);
      o.stop(t + dt + 0.25);
    }
  }

  // Grito da criatura quando ela "pega" o menino
  function screech() {
    if (!ctx || ended) return;
    const t = now();
    const g = ctx.createGain();
    env(g, t, 0.32, 0.01, 0.9);
    const ws = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 128 - 1;
      curve[i] = Math.tanh(x * 4);
    }
    ws.curve = curve;
    ws.connect(g); g.connect(master);
    [1, 1.47, 2.03].forEach((m) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(820 * m, t);
      o.frequency.exponentialRampToValueAtTime(95 * m, t + 0.85);
      o.connect(ws);
      o.start(t);
      o.stop(t + 1);
    });
    noiseBurst(master, t, 0.7, 2500, 0.8, 0.25);
    thud();
  }

  // Atordoado: música abafada + zumbido (k de 1 até 0)
  let dazeRing = null;
  function setDaze(k) {
    if (!ctx) return;
    const t = now();
    if (k > 0 && !dazeRing) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 4700;
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g); g.connect(master);
      o.start(t);
      dazeRing = { o, g };
    }
    if (dazeRing) {
      dazeRing.g.gain.setTargetAtTime(0.022 * k, t, 0.1);
      if (k <= 0) {
        const r = dazeRing;
        dazeRing = null;
        r.g.gain.setTargetAtTime(0, t, 0.05);
        r.o.stop(t + 0.3);
      }
    }
    if (useGraph && musicFilter) {
      const f = k > 0 ? 20000 * Math.pow(600 / 20000, k) : 20000;
      musicFilter.frequency.setTargetAtTime(f, t, k > 0 ? 0.15 : 0.05);
    }
  }

  // ---------------- música ----------------
  function startMusic(fromTime) {
    musicStarted = true;
    if (fromTime) {
      try { music.currentTime = fromTime; } catch (e) { /* ignore */ }
    } else {
      try { music.currentTime = 0; } catch (e) { /* ignore */ }
    }
    const fade = C.MUSIC_FADE_IN;
    if (useGraph) {
      const t = now();
      const N = 64;
      const curve = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const x = i / (N - 1);
        curve[i] = x * x; // fade perceptualmente suave
      }
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setValueAtTime(0, t);
      musicGain.gain.setValueCurveAtTime(curve, t + 0.01, fade);
    } else {
      music.volume = 0;
      fadeStartedAt = performance.now();
    }
    const p = music.play();
    if (p && p.catch) p.catch(() => { musicError = true; });
  }

  function update() {
    if (!useGraph && fadeStartedAt >= 0 && !ended) {
      const x = Math.min(1, (performance.now() - fadeStartedAt) / 1000 / C.MUSIC_FADE_IN);
      try { music.volume = x * x; } catch (e) { /* iOS ignora */ }
    }
  }

  function musicTime() {
    return music.currentTime || 0;
  }
  function musicDuration() {
    return isFinite(music.duration) && music.duration > 0 ? music.duration : 342.05;
  }
  function musicPlaying() {
    return musicStarted && !music.paused && !music.ended;
  }

  function pauseAll() {
    if (musicStarted && !music.ended) music.pause();
    if (battle && battle.el) battle.el.pause();
    if (ctx && ctx.state === 'running') ctx.suspend();
  }
  function resumeAll() {
    if (ended) return;
    if (ctx) ctx.resume();
    if (battle && battle.el) battle.el.play().catch(() => {});
    if (musicStarted && !music.ended && !musicKilled) {
      const p = music.play();
      if (p && p.catch) p.catch(() => {});
    }
  }


  // =====================================================================
  //  ROTA DO SONHO
  // =====================================================================
  // A música principal some quando ele adormece (e não volta mais).
  function fadeOutMusic(sec) {
    musicKilled = true;
    fadeStartedAt = -1;
    if (useGraph && musicGain && ctx) {
      const t = now();
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setValueAtTime(musicGain.gain.value, t);
      musicGain.gain.linearRampToValueAtTime(0, t + sec);
    } else {
      const v0 = music.volume, t0 = performance.now();
      const iv = setInterval(() => {
        const x = Math.min(1, (performance.now() - t0) / 1000 / sec);
        try { music.volume = v0 * (1 - x); } catch (e) { /* iOS ignora */ }
        if (x >= 1) clearInterval(iv);
      }, 50);
    }
    setTimeout(() => { try { music.pause(); } catch (e) { /* ignore */ } }, sec * 1000 + 80);
  }

  // rangido metálico (ruído num filtro bem estreito que escorrega)
  function scrape(dest, vol) {
    const t = now(), dur = 0.7 + Math.random() * 1.5;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 22;
    const f0 = 500 + Math.random() * 2600;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f0 * (0.55 + Math.random() * 1.0), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 2 - 1;
      g.connect(p); p.connect(dest);
    } else g.connect(dest);
    s.start(t);
    s.stop(t + dur + 0.05);
  }
  // batidas surdas, longe (como alguém batendo numa porta)
  function knock(dest, vol) {
    const t = now();
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.26 + Math.random() * 0.12);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(120, tt);
      o.frequency.exponentialRampToValueAtTime(42, tt + 0.13);
      env(g, tt, vol, 0.004, 0.24);
      o.connect(g); g.connect(dest);
      o.start(tt);
      o.stop(tt + 0.32);
      noiseBurst(dest, tt, 0.08, 800, 0.8, vol * 0.3, 'lowpass');
    }
  }

  let dreamNodes = null;
  // Trilha do corredor: grave que bate, cluster dissonante que sobe, agudo fino,
  // sussurros da multidão e eventos soltos (rangidos, batidas, coração).
  function dreamStart() {
    if (!ctx || ended || dreamNodes) return;
    const t = now();
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.setTargetAtTime(1, t, 1.6);
    bus.connect(master);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 105;
    const rg = ctx.createGain();
    rg.gain.value = 0.16;
    lp.connect(rg); rg.connect(bus);
    const low = [36.7, 38.9, 55.0].map((fq) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fq;
      o.connect(lp);
      o.start(t);
      return o;
    });
    const CL = [233.1, 246.9, 349.2, 370.0];
    const cg = ctx.createGain();
    cg.gain.value = 0;
    cg.connect(bus);
    const cl = CL.map((fq, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = fq;
      const g = ctx.createGain();
      g.gain.value = 0.25;
      o.connect(g); g.connect(cg);
      o.start(t);
      return o;
    });
    const trem = ctx.createOscillator();
    trem.frequency.value = 5.3;
    const tremAmt = ctx.createGain();
    tremAmt.gain.value = 0;
    trem.connect(tremAmt); tremAmt.connect(cg.gain);
    trem.start(t);
    const hg = ctx.createGain();
    hg.gain.value = 0;
    hg.connect(bus);
    const hi = [1864.7, 1975.5].map((fq) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fq;
      o.connect(hg);
      o.start(t);
      return o;
    });
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    ns.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.8;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    ns.connect(bp); bp.connect(wg); wg.connect(bus);
    ns.start(t);
    const ns2 = ctx.createBufferSource();
    ns2.buffer = noiseBuf;
    ns2.loop = true;
    ns2.playbackRate.value = 0.5;
    const lp2 = ctx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = 280;
    const bg = ctx.createGain();
    bg.gain.value = 0;
    ns2.connect(lp2); lp2.connect(bg); bg.connect(bus);
    ns2.start(t);
    dreamNodes = { bus, rg, low, cg, cl, CL, trem, tremAmt, hg, hi, ns, bp, wg, ns2, bg, next: t + 2.5, nextBeat: t + 4, nextWh: t + 1 };
  }

  // k: quanto já andou no corredor (0..1); crowd: quanto da multidão ainda existe (0..1)
  function dreamSet(k, crowd) {
    if (!dreamNodes || !ctx || ended) return;
    const n = dreamNodes, t = now();
    n.rg.gain.setTargetAtTime(0.15 + k * 0.16, t, 0.6);
    n.cg.gain.setTargetAtTime(0.004 + Math.pow(k, 1.2) * 0.055, t, 0.8);
    n.tremAmt.gain.setTargetAtTime(Math.pow(k, 1.2) * 0.035, t, 0.8);
    n.trem.frequency.setTargetAtTime(5.3 + k * 4, t, 1);
    n.cl.forEach((o, i) => o.frequency.setTargetAtTime(n.CL[i] * (1 + k * 0.2), t, 2.5));
    n.hg.gain.setTargetAtTime(Math.pow(k, 1.8) * 0.02, t, 1);
    n.hi.forEach((o, i) => o.frequency.setTargetAtTime([1864.7, 1975.5][i] * (1 + k * 0.3), t, 2.5));
    // multidão sussurrando: sobe e desce como falas, some junto com as silhuetas
    const w = crowd * (0.012 + 0.03 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.71 + 1)));
    n.wg.gain.setTargetAtTime(w, t, 0.08);
    n.bp.frequency.setTargetAtTime(900 + 1000 * Math.abs(Math.sin(t * 1.7)), t, 0.1);
    n.bg.gain.setTargetAtTime(0.05 + 0.08 * (0.5 + 0.5 * Math.sin(t * 0.55)), t, 0.3);
    if (crowd > 0.05 && t >= n.nextWh) {
      noiseBurst(n.bus, t, 0.4 + Math.random() * 0.8, 1500 + Math.random() * 2500, 3 + Math.random() * 5, 0.015 + crowd * 0.04);
      n.nextWh = t + 0.4 + Math.random() * 1.6;
    }
    if (t >= n.next) {
      const r = Math.random();
      if (r < 0.45) scrape(n.bus, 0.05 + k * 0.1);
      else if (r < 0.75) knock(n.bus, 0.18 + k * 0.32);
      else voice(0.3 + k * 0.6);
      n.next = t + (4.2 - k * 2.8) * (0.5 + Math.random());
    }
    if (k > 0.18 && t >= n.nextBeat) {
      heartbeat(0.12 + k * 0.45, 0.15);
      n.nextBeat = t + (1.05 - k * 0.6) * (0.85 + Math.random() * 0.3);
    }
  }

  // as mãos pegam: grito, estouro e um baque grave
  function dreamGrab() {
    if (!ctx || ended) return;
    screech();
    const t = now();
    noiseBurst(master, t, 0.9, 2200, 0.6, 0.5, 'bandpass');
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.9);
    env(g, t, 0.5, 0.005, 0.9);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + 1);
  }

  function dreamStop(hard) {
    if (!dreamNodes || !ctx) return;
    const n = dreamNodes;
    dreamNodes = null;
    const t = now();
    n.bus.gain.cancelScheduledValues(t);
    n.bus.gain.setTargetAtTime(0, t, hard ? 0.01 : 0.4);
    setTimeout(() => {
      [...n.low, ...n.cl, ...n.hi, n.trem, n.ns, n.ns2].forEach((o) => { try { o.stop(); } catch (e) { /* ignore */ } });
      try { n.bus.disconnect(); } catch (e) { /* ignore */ }
    }, hard ? 250 : 2600);
  }

  // ---- música da batalha: toca em loop com crossfade (o fim emenda no começo) ----
  let battleBuf = null;
  let battleLoading = false;
  let battleWant = false;
  let battle = null;
  const XF = 4.5; // segundos de crossfade
  function battleLoad() {
    if (battleBuf || battleLoading || !window.fetch || location.protocol === 'file:') return;
    battleLoading = true;
    ensureCtx();
    fetch(C.BATTLE_MUSIC_SRC)
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => {
        const p = ctx.decodeAudioData(ab, res, rej);
        if (p && p.then) p.then(res, rej);
      }))
      .then((b) => {
        battleBuf = b;
        battleLoading = false;
        if (battleWant && !battle) battleStart();
      })
      .catch(() => {
        battleLoading = false;
        if (battleWant && !battle) battleStart();
      });
  }
  let battleRate = 1;
  function battleStart(rate) {
    if (!ctx || ended) return;
    if (rate) battleRate = rate;
    battleWant = true;
    if (battle) return;
    if (!battleBuf && battleLoading) return; // começa assim que terminar de carregar
    const g = ctx.createGain();
    g.gain.value = 0.85;
    g.connect(master);
    const B = { g, srcs: [], next: 0, timer: null, el: null };
    battle = B;
    if (battleBuf) {
      const rate = battleRate;
      const d = battleBuf.duration / rate;
      const N = 48;
      const fin = new Float32Array(N), fout = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const x = i / (N - 1);
        fin[i] = Math.sin((x * Math.PI) / 2); // crossfade de potência igual
        fout[i] = Math.cos((x * Math.PI) / 2);
      }
      const play = (at, first) => {
        const s = ctx.createBufferSource();
        s.buffer = battleBuf;
        s.playbackRate.value = rate;
        const e = ctx.createGain();
        e.gain.value = 0;
        e.gain.setValueCurveAtTime(fin, at, first ? 2.5 : XF);
        e.gain.setValueAtTime(1, at + d - XF - 0.01);
        e.gain.setValueCurveAtTime(fout, at + d - XF, XF);
        s.connect(e); e.connect(g);
        s.start(at);
        s.stop(at + d + 0.05);
        B.srcs.push(s);
        if (B.srcs.length > 3) B.srcs.shift();
        B.next = at + d - XF;
      };
      play(now() + 0.05, true);
      B.timer = setInterval(() => {
        if (battle !== B) return;
        if (now() > B.next - 2) play(B.next, false);
      }, 250);
    } else {
      // reserva (sem fetch): o próprio elemento em loop
      const el = new Audio(C.BATTLE_MUSIC_SRC);
      el.loop = true;
      el.volume = 0.85;
      try { el.playbackRate = battleRate; el.preservesPitch = false; } catch (e) { /* ignore */ }
      el.setAttribute('playsinline', '');
      el.play().catch(() => {});
      B.el = el;
    }
  }
  function battleStop(hard) {
    battleWant = false;
    const B = battle;
    battle = null;
    if (!B) return;
    if (B.timer) clearInterval(B.timer);
    if (B.el) { try { B.el.pause(); } catch (e) { /* ignore */ } return; }
    const t = now();
    B.g.gain.cancelScheduledValues(t);
    B.g.gain.setValueAtTime(hard ? 0 : B.g.gain.value, t);
    if (!hard) B.g.gain.linearRampToValueAtTime(0, t + 1);
    setTimeout(() => B.srcs.forEach((s) => { try { s.stop(); } catch (e) { /* ignore */ } }), hard ? 30 : 1100);
  }
  // golpes da batalha
  function hitDull() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(sfx, t, 0.12, 300, 0.9, 0.22, 'lowpass');
  }
  function hitHurt() {
    if (!ctx || ended) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
    env(g, t, 0.16, 0.004, 0.26);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.3);
    noiseBurst(sfx, t, 0.2, 1200, 0.7, 0.2, 'bandpass');
    heartbeat(0.35, 0.13);
  }

  // facada: o "shhk" da lâmina e um baque molhado
  function stab() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(sfx, t, 0.09, 5200, 1.2, 0.32, 'highpass');
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(2600, t);
    o.frequency.exponentialRampToValueAtTime(700, t + 0.08);
    env(g, t, 0.05, 0.002, 0.08);
    o.connect(g); g.connect(sfx);
    o.start(t);
    o.stop(t + 0.12);
    noiseBurst(sfx, t + 0.07, 0.22, 380, 0.9, 0.34, 'lowpass');
    noiseBurst(sfx, t + 0.09, 0.3, 1300, 3, 0.08);
  }
  // o coração rachando, partindo e se espatifando
  function crack() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(master, t, 0.12, 2400, 2, 0.4, 'bandpass');
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    env(g, t, 0.12, 0.002, 0.14);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + 0.2);
  }
  function heartShatter() {
    if (!ctx || ended) return;
    const t = now();
    noiseBurst(master, t, 0.35, 3000, 0.8, 0.3, 'highpass');
    for (let i = 0; i < 9; i++) {
      const dt = i * 0.035 + Math.random() * 0.02;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = 500 + Math.random() * 900;
      env(g, t + dt, 0.05, 0.002, 0.07);
      o.connect(g); g.connect(master);
      o.start(t + dt);
      o.stop(t + dt + 0.1);
    }
  }
  // o coração se consertando (sobe, brilha)
  function mend() {
    if (!ctx || ended) return;
    const t = now();
    [392, 523.3, 659.3, 784].forEach((fq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = fq;
      env(g, t + i * 0.09, 0.08, 0.01, 0.6);
      o.connect(g); g.connect(master);
      o.start(t + i * 0.09);
      o.stop(t + i * 0.09 + 0.7);
    });
  }
  // fundo da pergunta: calmo e quente no "não", azedo no "sim"
  let det = null;
  function detPad(onNo) {
    if (!ctx || ended) return;
    const t = now();
    if (!det) {
      const mk = (freqs, type) => {
        const g = ctx.createGain();
        g.gain.value = 0;
        g.connect(master);
        const os = freqs.map((fq) => {
          const o = ctx.createOscillator();
          o.type = type;
          o.frequency.value = fq;
          const v = ctx.createGain();
          v.gain.value = 1 / freqs.length;
          o.connect(v); v.connect(g);
          o.start(t);
          return o;
        });
        return { g, os };
      };
      det = { warm: mk([220, 277.2, 329.6, 440], 'sine'), sour: mk([233.1, 246.9, 349.2, 1975], 'triangle') };
    }
    det.warm.g.gain.setTargetAtTime(onNo ? 0.09 : 0.015, t, 0.5);
    det.sour.g.gain.setTargetAtTime(onNo ? 0 : 0.05, t, 0.3);
  }
  function detStop() {
    if (!det || !ctx) return;
    const d = det;
    det = null;
    const t = now();
    d.warm.g.gain.setTargetAtTime(0, t, 0.25);
    d.sour.g.gain.setTargetAtTime(0, t, 0.1);
    setTimeout(() => [...d.warm.os, ...d.sour.os].forEach((o) => { try { o.stop(); } catch (e) { /* ignore */ } }), 1500);
  }
  // celular vibrando no chão
  function buzz() {
    if (!ctx || ended) return;
    const t = now();
    for (let i = 0; i < 2; i++) {
      const tt = t + i * 0.42;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = 150;
      f.type = 'lowpass';
      f.frequency.value = 420;
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.linearRampToValueAtTime(0.13, tt + 0.02);
      g.gain.setValueAtTime(0.13, tt + 0.3);
      g.gain.linearRampToValueAtTime(0.0001, tt + 0.33);
      o.connect(f); f.connect(g); g.connect(sfx);
      o.start(tt);
      o.stop(tt + 0.35);
    }
  }

  // final da rota do sonho: só o zumbido no ouvido, crescendo
  function deathRing(sec) {
    if (!ctx || ended) return;
    const t = now();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0006, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + sec);
    g.connect(master);
    [[6100, 1], [6112, 0.8], [9150, 0.22]].forEach(([fq, a]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(fq, t);
      o.frequency.linearRampToValueAtTime(fq * 1.05, t + sec);
      const ga = ctx.createGain();
      ga.gain.value = a;
      o.connect(ga); ga.connect(g);
      o.start(t);
    });
  }

  // Fim seco: tudo para de uma vez.
  function hardStop() {
    ended = true;
    try { music.pause(); } catch (e) { /* ignore */ }
    if (battle && battle.el) try { battle.el.pause(); } catch (e) { /* ignore */ }
    if (ctx) {
      try {
        master.gain.cancelScheduledValues(now());
        master.gain.setValueAtTime(0, now());
      } catch (e) { /* ignore */ }
      setTimeout(() => ctx.suspend(), 60);
    }
  }

  return {
    music,
    unlock,
    tryEarly,
    bip,
    confirm,
    voice,
    whisper,
    thud,
    heartbeat,
    startDespair,
    setDespair,
    mirrorDrone,
    screech,
    grabStart,
    shatter,
    presence,
    gunshot,
    hitmark,
    enemyShot,
    reload,
    setDaze,
    startMusic,
    update,
    musicTime,
    musicDuration,
    musicPlaying,
    pauseAll,
    resumeAll,
    hardStop,
    fadeOutMusic,
    dreamStart,
    dreamSet,
    dreamGrab,
    dreamStop,
    battleLoad,
    battleStart,
    battleStop,
    hitDull,
    hitHurt,
    deathRing,
    stab,
    crack,
    heartShatter,
    mend,
    detPad,
    detStop,
    buzz,
    get musicError() { return musicError; },
    get musicStarted() { return musicStarted; },
    get ready() { return !!ctx; },
  };
})();
