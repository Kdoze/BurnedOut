// O celular (em cima da cômoda do meu quarto): tela de bloqueio, apps e WhatsApp.
// Navegação: direcional move, ação seleciona, Esc/Backspace/X (ou o "‹" na tela) volta.
// Na galeria, as fotos (js/photos.js) abrem em tela cheia; as deitadas viram o celular de lado.
window.Phone = (function () {
  const C = window.CONFIG;
  const W = C.W, H = C.H;

  // corpo e tela
  const BX = 102, BY = 2, BW = 116, BH = 176;
  const SX = BX + 5, SY = BY + 9, SW = BW - 10, SH = BH - 17;

  const APPS = [
    { id: 'whatsapp', name: 'WhatsApp', color: '#1fa855' },
    { id: 'musica', name: 'Música', color: '#d8424f' },
    { id: 'fotos', name: 'Fotos', color: '#f2f0ec' },
    { id: 'notas', name: 'Notas', color: '#f0cc48' },
    { id: 'relogio', name: 'Relógio', color: '#2a2a33' },
    { id: 'ajustes', name: 'Ajustes', color: '#6f7480' },
  ];

  // fotos da galeria (js/photos.js), em pixel art
  const PH = (window.PHOTOS || []).map((p) => {
    const full = new Image();
    full.src = p.src;
    const th = new Image();
    th.src = p.thumb;
    return { w: p.w, h: p.h, full, th };
  });
  let photoIdx = 0;

  // conversa da Amor (a única que abre)
  const AMOR = C.PHONE_AMOR;
  const amorIdx = C.PHONE_CHATS.findIndex((c) => c.open === 'amor');
  let readAmor = false;
  let unread = C.PHONE_UNREAD;
  let chatScroll = 0; // px a partir do fim (0 = últimas mensagens)
  let chatLayout = null;

  let open = false;
  let screen = 'lock';
  let sel = 0;
  let scroll = 0;
  let toast = null;
  let t = 0;
  const nav = { x: 0, y: 0, rep: 0 };
  const state = {
    liked: true,
    alarms: [{ h: '06:30', on: false }, { h: '07:00', on: true }, { h: '07:10', on: true }],
    settings: [
      { n: 'Wi-Fi', on: true },
      { n: 'Bluetooth', on: false },
      { n: 'Modo avião', on: false },
      { n: 'Não perturbe', on: false },
    ],
  };

  function R(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function rrect(ctx, x, y, w, h, c) {
    R(ctx, x + 1, y, w - 2, h, c);
    R(ctx, x, y + 1, w, h - 2, c);
  }
  function disc(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
    }
  }
  const txt = (ctx, s, x, y, c) => Font.drawSmall(ctx, s, x, y, c);
  const tw = (s) => Font.measureSmall(s);

  function clock(songT) {
    const [h, m] = C.PHONE_START_TIME.split(':').map(Number);
    const tot = h * 60 + m + Math.floor((songT || 0) / 60);
    return String(Math.floor(tot / 60) % 24).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
  }

  function say(msg) {
    toast = { msg, t: 1.8 };
    Sound.bip(330);
  }

  function openPhone() {
    open = true;
    screen = 'lock';
    sel = 0;
    scroll = 0;
    toast = null;
    t = 0;
    nav.x = nav.y = 0;
    Sound.confirm();
  }
  function close() {
    open = false;
  }

  function go(s) {
    screen = s;
    sel = 0;
    scroll = 0;
    toast = null;
    Sound.bip(523);
  }

  // passo de navegação com repetição ao segurar
  function navStep(dt) {
    const d = Input.dir();
    let dx = Math.abs(d.x) > 0.5 ? Math.sign(d.x) : 0;
    let dy = Math.abs(d.y) > 0.5 ? Math.sign(d.y) : 0;
    if (dx && dy) { if (Math.abs(d.x) > Math.abs(d.y)) dy = 0; else dx = 0; }
    let out = null;
    if (dx !== nav.x || dy !== nav.y) {
      if (dx || dy) out = { x: dx, y: dy };
      nav.rep = 0.34;
    } else if (dx || dy) {
      nav.rep -= dt;
      if (nav.rep <= 0) { out = { x: dx, y: dy }; nav.rep = 0.11; }
    }
    nav.x = dx;
    nav.y = dy;
    return out;
  }

  // quantos itens selecionáveis cada tela tem
  function count() {
    switch (screen) {
      case 'home': return APPS.length + 1;
      case 'whatsapp': return C.PHONE_CHATS.length + 1;
      case 'musica': return 5;
      case 'fotos': return PH.length + 1;
      case 'chat': return 2;
      case 'notas': return 1;
      case 'relogio': return state.alarms.length + 1;
      case 'ajustes': return state.settings.length + 1;
      default: return 1;
    }
  }

  function back() {
    if (screen === 'lock') { close(); return; }
    if (screen === 'home') { go('lock'); return; }
    if (screen === 'foto') { go('fotos'); sel = photoIdx + 1; return; }
    if (screen === 'chat') { go('whatsapp'); sel = amorIdx + 1; return; }
    go('home');
  }

  function activate() {
    if (screen === 'lock') { go('home'); return; }
    if (screen === 'home') {
      if (sel === APPS.length) { close(); Sound.bip(392); return; }
      go(APPS[sel].id);
      return;
    }
    if (sel === 0) { back(); return; }
    switch (screen) {
      case 'whatsapp': {
        const ch = C.PHONE_CHATS[sel - 1];
        if (ch && ch.open === 'amor') openChat(ch);
        else say(C.PHONE_CHAT_BLOCKED);
        break;
      }
      case 'chat':
        say(AMOR.reply); // não dá pra responder
        break;
      case 'musica':
        if (sel === 4) { state.liked = !state.liked; Sound.bip(state.liked ? 660 : 440); }
        else say(C.PHONE_SONG.blocked); // não dá pra despausar nem trocar
        break;
      case 'fotos':
        photoIdx = sel - 1;
        go('foto');
        break;
      case 'relogio': {
        const a = state.alarms[sel - 1];
        a.on = !a.on;
        Sound.bip(a.on ? 660 : 440);
        break;
      }
      case 'ajustes': {
        const st = state.settings[sel - 1];
        st.on = !st.on;
        Sound.bip(st.on ? 660 : 440);
        if (st.on && st.n === 'Não perturbe') say('ninguém vai me achar agora.');
        if (st.on && st.n === 'Modo avião') say('sem sinal.');
        break;
      }
    }
  }

  function openChat(ch) {
    go('chat');
    sel = 1;
    chatScroll = 0;
    if (!readAmor) {
      readAmor = true;
      unread = Math.max(0, unread - (ch.unread || 0));
      ch.unread = 0;
    }
  }

  // retorna false quando o celular foi guardado
  function update(dt, action, backPressed) {
    t += dt;
    if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
    if (t < 0.2) return true;
    if (backPressed) { back(); return open; }
    const n = count();
    const m = navStep(dt);
    if (m && screen === 'chat') {
      // cima/baixo rolam a conversa; esquerda escolhe o "<", direita o campo de mensagem
      if (m.y) {
        const L = layoutChat();
        chatScroll = Math.max(0, Math.min(L.max, chatScroll - m.y * 10));
      }
      if (m.x < 0 && sel !== 0) { sel = 0; Sound.bip(600); }
      if (m.x > 0 && sel !== 1) { sel = 1; Sound.bip(600); }
    } else if (m && screen === 'foto') {
      // na foto aberta: lados trocam de foto
      if (m.x && PH.length > 1) {
        photoIdx = (photoIdx + m.x + PH.length) % PH.length;
        Sound.bip(600);
      }
    } else if (m && screen !== 'lock') {
      let step = m.y;
      if (screen === 'home') {
        if (sel < APPS.length) {
          if (m.x) step = m.x;
          else if (m.y) step = m.y * 3;
        } else if (m.y < 0) step = -2;
        else step = 0;
      } else if (screen === 'musica' && sel >= 1) {
        step = m.x || m.y;
      } else if (screen === 'fotos' && sel >= 1) {
        step = m.x || m.y * 3;
        if (m.y < 0 && sel <= 3) step = -sel;
      }
      const ns = Math.max(0, Math.min(n - 1, sel + step));
      if (ns !== sel) { sel = ns; Sound.bip(600); }
    }
    if (action) activate();
    return open;
  }

  // ---------------- ícones ----------------
  function icon(ctx, id, x, y) {
    const app = APPS.find((a) => a.id === id);
    rrect(ctx, x, y, 18, 18, app.color);
    switch (id) {
      case 'whatsapp':
        disc(ctx, x + 9, y + 8, 6, '#ffffff');
        disc(ctx, x + 9, y + 8, 5, app.color);
        R(ctx, x + 3, y + 13, 3, 2, '#ffffff');
        R(ctx, x + 7, y + 6, 2, 2, '#ffffff');
        R(ctx, x + 8, y + 8, 2, 1, '#ffffff');
        R(ctx, x + 9, y + 9, 3, 2, '#ffffff');
        break;
      case 'musica':
        R(ctx, x + 7, y + 4, 2, 9, '#fff');
        R(ctx, x + 9, y + 4, 4, 2, '#fff');
        R(ctx, x + 11, y + 6, 2, 1, '#fff');
        disc(ctx, x + 6, y + 13, 2, '#fff');
        break;
      case 'fotos':
        disc(ctx, x + 6, y + 6, 2, '#f0a030');
        R(ctx, x + 2, y + 12, 14, 4, '#4caf50');
        R(ctx, x + 6, y + 10, 6, 2, '#4caf50');
        R(ctx, x + 8, y + 8, 2, 2, '#4caf50');
        break;
      case 'notas':
        R(ctx, x + 2, y + 2, 14, 3, '#e0b030');
        for (let i = 0; i < 4; i++) R(ctx, x + 4, y + 7 + i * 2, 10 - (i % 2) * 3, 1, '#8a7a40');
        break;
      case 'relogio':
        disc(ctx, x + 9, y + 9, 6, '#f4f4f4');
        R(ctx, x + 9, y + 5, 1, 5, '#222');
        R(ctx, x + 9, y + 9, 3, 1, '#d33');
        break;
      case 'ajustes':
        disc(ctx, x + 9, y + 9, 6, '#d0d3da');
        for (const [ox, oy] of [[0, -7], [0, 6], [-7, 0], [6, 0]]) R(ctx, x + 8 + ox, y + 8 + oy, 3, 3, '#d0d3da');
        disc(ctx, x + 9, y + 9, 2, app.color);
        break;
    }
  }

  function heart(ctx, x, y, c) {
    R(ctx, x, y, 2, 1, c); R(ctx, x + 3, y, 2, 1, c);
    R(ctx, x, y + 1, 5, 1, c);
    R(ctx, x + 1, y + 2, 3, 1, c);
    R(ctx, x + 2, y + 3, 1, 1, c);
  }
  function checks(ctx, x, y, c) {
    for (const ox of [0, 3]) {
      R(ctx, x + ox, y + 2, 1, 1, c);
      R(ctx, x + ox + 1, y + 3, 1, 1, c);
      R(ctx, x + ox + 2, y + 2, 1, 1, c);
      R(ctx, x + ox + 3, y + 1, 1, 1, c);
      R(ctx, x + ox + 4, y, 1, 1, c);
    }
  }
  function muted(ctx, x, y, c) {
    R(ctx, x + 1, y, 3, 1, c); R(ctx, x, y + 1, 5, 3, c); R(ctx, x + 2, y + 4, 1, 1, c);
    R(ctx, x - 1, y - 1, 1, 1, '#121414'); // risco
    for (let i = 0; i < 6; i++) R(ctx, x - 1 + i, y - 1 + i, 1, 1, '#121414');
    for (let i = 0; i < 6; i++) R(ctx, x + i, y - 1 + i, 1, 1, c);
  }

  // ---------------- telas ----------------
  function statusBar(ctx, songT, dark) {
    const c = dark ? '#e6e6e6' : '#ffffff';
    txt(ctx, clock(songT), SX + 4, SY + 2, c);
    // sinal + bateria
    for (let i = 0; i < 4; i++) R(ctx, SX + SW - 26 + i * 2, SY + 6 - i, 1, 1 + i, state.settings[2].on ? '#666' : c);
    R(ctx, SX + SW - 15, SY + 2, 10, 5, c);
    R(ctx, SX + SW - 14, SY + 3, 8, 3, '#000');
    R(ctx, SX + SW - 14, SY + 3, 2, 3, '#e05050'); // 18%
    R(ctx, SX + SW - 5, SY + 3, 1, 3, c);
  }

  function wallpaper(ctx) {
    for (let y = 0; y < SH; y++) {
      const k = y / SH;
      const r = Math.round(26 + 30 * (1 - k)), g = Math.round(14 + 8 * (1 - k)), b = Math.round(48 + 40 * (1 - k));
      R(ctx, SX, SY + y, SW, 1, `rgb(${r},${g},${b})`);
    }
    for (let i = 0; i < 22; i++) {
      const x = SX + ((i * 37) % SW), y = SY + 14 + ((i * 53) % (SH - 40));
      R(ctx, x, y, 1, 1, i % 3 ? '#8f86b8' : '#d8d0f0');
    }
  }

  function header(ctx, title, bg, fg) {
    R(ctx, SX, SY + 9, SW, 13, bg);
    const s = sel === 0;
    if (s) rrect(ctx, SX + 2, SY + 10, 10, 11, 'rgba(255,255,255,0.18)');
    txt(ctx, '<', SX + 5, SY + 12, fg);
    txt(ctx, title, SX + 15, SY + 12, fg);
  }

  function drawLock(ctx, songT) {
    wallpaper(ctx);
    statusBar(ctx, songT);
    const c = clock(songT);
    Font.draw(ctx, c, SX + (SW - Font.measure(c, 2)) / 2, SY + 24, '#f2eefa', { scale: 2 });
    const d = C.PHONE_LOCK_DATE;
    txt(ctx, d, SX + (SW - tw(d)) / 2, SY + 44, '#cfc8e6');
    // notificação
    rrect(ctx, SX + 5, SY + 62, SW - 10, 22, 'rgba(20,16,30,0.82)');
    rrect(ctx, SX + 8, SY + 65, 8, 8, '#1fa855');
    txt(ctx, 'WhatsApp', SX + 19, SY + 65, '#e8e8e8');
    txt(ctx, 'agora', SX + SW - 9 - tw('agora'), SY + 65, '#9a96a8');
    txt(ctx, Font.fitSmall(readAmor ? unread + ' mensagens de 4 conversas' : C.PHONE_NOTIFICATION, SW - 18), SX + 9, SY + 75, '#bdb8cc');
    if (Math.floor(t * 1.5) % 2 === 0) {
      const s = 'aperte para abrir';
      txt(ctx, s, SX + (SW - tw(s)) / 2, SY + SH - 16, '#cfc8e6');
    }
    R(ctx, SX + SW / 2 - 12, SY + SH - 5, 24, 1, '#ffffff');
  }

  function drawHome(ctx, songT) {
    wallpaper(ctx);
    statusBar(ctx, songT);
    const c = clock(songT);
    Font.draw(ctx, c, SX + (SW - Font.measure(c)) / 2, SY + 16, '#f2eefa');
    APPS.forEach((a, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = SX + 9 + col * 31, y = SY + 34 + row * 34;
      if (sel === i) rrect(ctx, x - 4, y - 3, 26, 33, 'rgba(255,255,255,0.22)');
      icon(ctx, a.id, x, y);
      const n = Font.fitSmall(a.name, 30);
      txt(ctx, n, x + 9 - tw(n) / 2, y + 21, '#ffffff');
    });
    // guardar o celular
    const gy = SY + SH - 24;
    rrect(ctx, SX + 20, gy, SW - 40, 13, sel === APPS.length ? '#e8e4f0' : 'rgba(0,0,0,0.45)');
    const g = 'guardar';
    txt(ctx, g, SX + (SW - tw(g)) / 2, gy + 3, sel === APPS.length ? '#1a1622' : '#e8e4f0');
    R(ctx, SX + SW / 2 - 12, SY + SH - 5, 24, 1, '#ffffff');
  }

  function avatar(ctx, chat, x, y) {
    disc(ctx, x + 5, y + 5, 5, chat.color);
    const ini = chat.initial || chat.name[0];
    txt(ctx, ini, x + 6 - tw(ini) / 2, y + 2, '#ffffff');
  }

  function drawWhatsApp(ctx, songT) {
    R(ctx, SX, SY, SW, SH, '#121414');
    statusBar(ctx, songT);
    // topo
    if (sel === 0) rrect(ctx, SX + 2, SY + 10, 10, 11, 'rgba(255,255,255,0.15)');
    txt(ctx, '<', SX + 5, SY + 12, '#e9edef');
    Font.draw(ctx, 'Conversas', SX + 14, SY + 11, '#e9edef');
    disc(ctx, SX + SW - 8, SY + 15, 4, '#21c063');
    R(ctx, SX + SW - 10, SY + 15, 5, 1, '#0b1d12'); R(ctx, SX + SW - 8, SY + 13, 1, 5, '#0b1d12');
    // busca
    rrect(ctx, SX + 3, SY + 24, SW - 6, 10, '#252a2c');
    disc(ctx, SX + 8, SY + 28, 2, '#8a9396'); disc(ctx, SX + 8, SY + 28, 1, '#252a2c');
    txt(ctx, 'Pesquisar', SX + 13, SY + 25, '#8a9396');
    // filtros
    let fx = SX + 3;
    [['Tudo', true], ['Não lidas ' + unread, false], ['+', false]].forEach(([n, on]) => {
      const w = tw(n) + 6;
      rrect(ctx, fx, SY + 37, w, 9, on ? '#103529' : '#1e2224');
      txt(ctx, n, fx + 3, SY + 38, on ? '#d6f5e3' : '#a9b0b3');
      fx += w + 3;
    });
    // lista
    const listY = SY + 49, rowH = 17, vis = Math.floor((SH - 52) / rowH);
    const idx = sel - 1;
    if (idx >= 0) {
      if (idx < scroll) scroll = idx;
      if (idx >= scroll + vis) scroll = idx - vis + 1;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(SX, listY, SW, SH - (listY - SY));
    ctx.clip();
    C.PHONE_CHATS.forEach((ch, i) => {
      const r = i - scroll;
      if (r < 0 || r > vis) return;
      const y = listY + r * rowH;
      if (idx === i) R(ctx, SX, y - 1, SW, rowH, '#24292b');
      avatar(ctx, ch, SX + 3, y + 2);
      let nx = SX + 17;
      const time = ch.time || 'Ontem';
      const tc = ch.unread ? '#21c063' : '#8a9396';
      const nameMax = SW - 21 - tw(time) - 4 - (ch.heart ? 7 : 0);
      const nm = Font.fitSmall(ch.name, nameMax);
      nx = txt(ctx, nm, nx, y + 1, '#e9edef');
      if (ch.heart) heart(ctx, nx + 1, y + 2, ch.heart);
      txt(ctx, time, SX + SW - 3 - tw(time), y + 1, tc);
      let px = SX + 17;
      if (ch.sent) { checks(ctx, px, y + 10, ch.read ? '#53bdeb' : '#8a9396'); px += 9; }
      let pmax = SX + SW - 4 - px;
      if (ch.unread) pmax -= tw(String(ch.unread)) + 8;
      if (ch.muted) pmax -= 8;
      txt(ctx, Font.fitSmall(ch.preview, pmax), px, y + 9, '#8a9396');
      let bx = SX + SW - 3;
      if (ch.unread) {
        const s = String(ch.unread);
        const bw = Math.max(8, tw(s) + 5);
        bx -= bw;
        rrect(ctx, bx, y + 8, bw, 8, '#21c063');
        txt(ctx, s, bx + Math.round((bw - tw(s)) / 2), y + 8, '#06140c');
      }
      if (ch.muted) muted(ctx, bx - 8, y + 10, '#8a9396');
      R(ctx, SX + 17, y + rowH - 1, SW - 17, 1, '#1b2022');
    });
    ctx.restore();
  }

  function drawMusic(ctx, songT) {
    const song = C.PHONE_SONG;
    R(ctx, SX, SY, SW, SH, '#121214');
    statusBar(ctx, songT);
    header(ctx, 'Música', '#121214', '#e8e4f0');
    // capa: o logo da banda (casa em cima de um triângulo invertido), branco no preto
    const cx = SX + 18, cy = SY + 26, cs = SW - 36;
    R(ctx, cx, cy, cs, cs, '#050505');
    bandLogo(ctx, cx, cy, cs, '#f4f4f4');
    const ty = cy + cs + 5;
    txt(ctx, Font.fitSmall(song.title, SW - 16), SX + 8, ty, '#f0ecf8');
    txt(ctx, Font.fitSmall(song.artist, SW - 16), SX + 8, ty + 8, '#9a9aa6');
    // progresso parado (pausado)
    const k = Math.max(0, Math.min(1, song.pos / song.dur));
    R(ctx, SX + 8, ty + 20, SW - 16, 1, '#4a4a52');
    R(ctx, SX + 8, ty + 20, (SW - 16) * k, 1, '#e8e4f0');
    disc(ctx, SX + 8 + (SW - 16) * k, ty + 20, 1, '#ffffff');
    const fm = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    txt(ctx, fm(song.pos), SX + 8, ty + 24, '#9a9aa6');
    txt(ctx, fm(song.dur), SX + SW - 8 - tw(fm(song.dur)), ty + 24, '#9a9aa6');
    // botões: anterior, play (pausado), próximo, curtir
    const by = ty + 36;
    const bxs = [SX + 18, SX + SW / 2 - 4, SX + SW - 26, SX + SW - 12];
    bxs.forEach((bx, i) => {
      if (sel === i + 1) rrect(ctx, bx - 3, by - 3, 14, 14, 'rgba(255,255,255,0.18)');
    });
    // ⏮
    R(ctx, bxs[0], by, 1, 7, '#e8e4f0');
    for (let i = 0; i < 4; i++) R(ctx, bxs[0] + 5 - i, by + i, 1 + i, 7 - i * 2, '#e8e4f0');
    // ▶ (está pausada)
    for (let i = 0; i < 5; i++) R(ctx, bxs[1] + i, by + i * 0.5, 1, 8 - i, '#ffffff');
    // ⏭
    for (let i = 0; i < 4; i++) R(ctx, bxs[2] + i, by + i, 1, 7 - i * 2, '#e8e4f0');
    R(ctx, bxs[2] + 5, by, 1, 7, '#e8e4f0');
    // curtir
    heart(ctx, bxs[3], by + 1, state.liked ? '#e84a6a' : '#6a627a');
    txt(ctx, 'pausado', SX + (SW - tw('pausado')) / 2, by + 14, '#5e5e68');
  }

  // logo da banda em pixel art (proporções tiradas da referência 640x640)
  function bandLogo(ctx, x0, y0, s, c) {
    const t = Math.max(2, Math.round(s * 0.035));
    const X = (u) => Math.round(x0 + u * s), Y = (v) => Math.round(y0 + v * s);
    const box = (u0, v0, u1, v1) => {
      R(ctx, X(u0), Y(v0), X(u1) - X(u0), t, c);
      R(ctx, X(u0), Y(v1) - t, X(u1) - X(u0), t, c);
      R(ctx, X(u0), Y(v0), t, Y(v1) - Y(v0), c);
      R(ctx, X(u1) - t, Y(v0), t, Y(v1) - Y(v0), c);
    };
    const line = (u0, v0, u1, v1) => {
      const n = Math.ceil(Math.hypot(X(u1) - X(u0), Y(v1) - Y(v0)) * 2);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        R(ctx, X(u0 + (u1 - u0) * k) - t / 2, Y(v0 + (v1 - v0) * k) - t / 2, t, t, c);
      }
    };
    // casa
    R(ctx, X(0.22), Y(0.13), X(0.78) - X(0.22), t, c);
    R(ctx, X(0.22), Y(0.13), t, Y(0.49) - Y(0.13), c);
    R(ctx, X(0.78) - t, Y(0.13), t, Y(0.49) - Y(0.13), c);
    box(0.30, 0.13, 0.48, 0.45); // porta alta
    box(0.55, 0.27, 0.71, 0.43); // janela
    R(ctx, X(0.63) - t / 2, Y(0.27), t, Y(0.43) - Y(0.27), c);
    R(ctx, X(0.55), Y(0.35) - t / 2, X(0.71) - X(0.55), t, c);
    // triângulo invertido
    R(ctx, X(0.13), Y(0.48), X(0.87) - X(0.13), t, c);
    line(0.14, 0.49, 0.5, 0.86);
    line(0.86, 0.49, 0.5, 0.86);
    // portinha saindo pela lateral do triângulo (a linha do triângulo não passa por dentro dela)
    R(ctx, X(0.59) + t, Y(0.63) + t, X(0.73) - X(0.59) - 2 * t, Y(0.83) - Y(0.63) - 2 * t, '#050505');
    R(ctx, X(0.59), Y(0.62), t, Y(0.83) - Y(0.62), c);
    R(ctx, X(0.73) - t, Y(0.60), t, Y(0.83) - Y(0.60), c);
    R(ctx, X(0.59), Y(0.83) - t, X(0.73) - X(0.59), t, c);
  }

  // ---------------- conversa da Amor ----------------
  const CH_TOP = SY + 27, CH_BOT = SY + SH - 14;
  function layoutChat() {
    if (chatLayout) return chatLayout;
    const maxW = SW - 26;
    const items = [];
    let y = 4;
    items.push({ kind: 'date', y });
    y += 15;
    let prev = null;
    for (const m of AMOR.msgs) {
      const me = !!m.me;
      if (prev !== null && prev !== me) y += 4;
      const lines = wrapSmall(m.m, maxW);
      const timeW = tw(m.t) + (me ? 9 : 0) + 4;
      let w = Math.max(...lines.map(tw));
      let h = lines.length * 8 + 3;
      const last = tw(lines[lines.length - 1]);
      if (last + timeW > maxW) h += 7;
      else w = Math.max(w, last + timeW);
      items.push({ kind: 'msg', m, me, lines, w: w + 6, h, y, first: prev !== me });
      y += h + 2;
      prev = me;
    }
    const total = y + 2;
    chatLayout = { items, total, max: Math.max(0, total - (CH_BOT - CH_TOP)) };
    return chatLayout;
  }

  function drawChat(ctx, songT) {
    const L = layoutChat();
    R(ctx, SX, SY, SW, SH, '#0b141a');
    // "papel de parede" bem discreto
    for (let yy = SY + 24; yy < SY + SH; yy += 12)
      for (let xx = SX + ((yy / 12) % 2 ? 3 : 9); xx < SX + SW; xx += 12) R(ctx, xx, yy, 1, 1, '#111c22');
    const off = L.total - (CH_BOT - CH_TOP) - chatScroll;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SX, CH_TOP, SW, CH_BOT - CH_TOP);
    ctx.clip();
    for (const it of L.items) {
      const y = CH_TOP + it.y - off;
      if (y > CH_BOT || y + 20 < CH_TOP) continue;
      if (it.kind === 'date') {
        const w = tw(AMOR.date) + 8;
        rrect(ctx, SX + (SW - w) / 2, y, w, 9, '#182229');
        txt(ctx, AMOR.date, SX + (SW - w) / 2 + 4, y + 1, '#8696a0');
        continue;
      }
      const x = it.me ? SX + SW - 4 - it.w : SX + 4;
      const col = it.me ? '#005c4b' : '#202c33';
      rrect(ctx, x, y, it.w, it.h, col);
      if (it.first) {
        // biquinho do balão
        if (it.me) { R(ctx, x + it.w - 1, y, 2, 1, col); R(ctx, x + it.w, y + 1, 1, 1, col); }
        else { R(ctx, x - 1, y, 2, 1, col); R(ctx, x - 1, y + 1, 1, 1, col); }
      }
      it.lines.forEach((ln, i) => txt(ctx, ln, x + 3, y + 1 + i * 8, '#e9edef'));
      const tx = x + it.w - 3 - tw(it.m.t) - (it.me ? 9 : 0);
      const ty = y + it.h - 8;
      txt(ctx, it.m.t, tx, ty, it.me ? '#8fc9b8' : '#8696a0');
      if (it.me) checks(ctx, x + it.w - 10, ty + 1, '#53bdeb');
    }
    ctx.restore();
    // topo: voltar, foto, nome, visto por último
    R(ctx, SX, SY, SW, 27, '#202c33');
    statusBar(ctx, songT);
    if (sel === 0) rrect(ctx, SX + 1, SY + 11, 9, 13, 'rgba(255,255,255,0.18)');
    txt(ctx, '<', SX + 3, SY + 14, '#e9edef');
    const ch = C.PHONE_CHATS[amorIdx];
    avatar(ctx, ch, SX + 11, SY + 12);
    const nx = txt(ctx, ch.name, SX + 25, SY + 10, '#e9edef');
    heart(ctx, nx + 1, SY + 11, ch.heart);
    txt(ctx, Font.fitSmall(AMOR.status, SW - 28), SX + 25, SY + 18, '#8696a0');
    // campo de mensagem (não envia nada)
    R(ctx, SX, CH_BOT, SW, SH - (CH_BOT - SY), '#0b141a');
    rrect(ctx, SX + 3, CH_BOT + 2, SW - 18, 10, sel === 1 ? '#34454f' : '#2a3942');
    txt(ctx, 'Mensagem', SX + 7, CH_BOT + 3, '#8696a0');
    disc(ctx, SX + SW - 7, CH_BOT + 7, 5, '#00a884');
    R(ctx, SX + SW - 8, CH_BOT + 4, 2, 4, '#0b141a'); // microfone
    R(ctx, SX + SW - 9, CH_BOT + 8, 4, 1, '#0b141a');
    // barrinha de rolagem quando não está no fim
    if (L.max > 0) {
      const vh = CH_BOT - CH_TOP;
      const bh = Math.max(8, Math.round((vh * vh) / L.total));
      const by = CH_TOP + Math.round((vh - bh) * (1 - chatScroll / L.max));
      R(ctx, SX + SW - 2, by, 1, bh, 'rgba(233,237,239,0.25)');
    }
  }

  function drawPhotos(ctx, songT) {
    R(ctx, SX, SY, SW, SH, '#0e0e10');
    statusBar(ctx, songT);
    header(ctx, 'Fotos', '#0e0e10', '#e8e4f0');
    txt(ctx, 'Recentes', SX + 4, SY + 26, '#9a9aa6');
    txt(ctx, PH.length + ' fotos', SX + SW - 4 - tw(PH.length + ' fotos'), SY + 26, '#5a5a66');
    PH.forEach((p, i) => {
      const x = SX + 4 + (i % 3) * 33, y = SY + 36 + Math.floor(i / 3) * 33;
      if (p.th.complete && p.th.naturalWidth) ctx.drawImage(p.th, x, y);
      else R(ctx, x, y, 31, 31, '#2a2a33');
      if (sel === i + 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 0.5, y - 0.5, 32, 32);
      }
    });
  }

  // foto aberta (as em pé, aqui dentro do celular em pé)
  function drawPhotoPortrait(ctx, songT) {
    const p = PH[photoIdx];
    R(ctx, SX, SY, SW, SH, '#000');
    statusBar(ctx, songT);
    const px = SX + Math.floor((SW - p.w) / 2), py = SY + 9 + Math.floor((SH - 18 - p.h) / 2);
    if (p.full.complete && p.full.naturalWidth) ctx.drawImage(p.full, px, py);
    txt(ctx, '<', SX + 4, SY + SH - 8, '#e8e4f0');
    const n = photoIdx + 1 + ' de ' + PH.length;
    txt(ctx, n, SX + SW - 4 - tw(n), SY + SH - 8, '#9a9aa6');
  }

  // foto aberta deitada: o celular vira de lado
  const LW = 176, LH = 116, LX = Math.floor((W - LW) / 2), LY = Math.floor((H - LH) / 2);
  const LSX = LX + 9, LSY = LY + 5, LSW = LW - 17, LSH = LH - 10;
  function drawPhotoLandscape(ctx) {
    const p = PH[photoIdx];
    rrect(ctx, LX, LY, LW, LH, '#26262e');
    rrect(ctx, LX + 1, LY + 1, LW - 2, LH - 2, '#111116');
    R(ctx, LX + 4, LY + LH / 2 - 8, 2, 16, '#26262e'); // alto-falante (agora do lado)
    R(ctx, LX + 30, LY + LH, 14, 1, '#26262e'); // botões laterais (agora embaixo/em cima)
    R(ctx, LX + 26, LY - 1, 22, 1, '#26262e');
    R(ctx, LSX, LSY, LSW, LSH, '#000');
    const px = LSX + Math.floor((LSW - p.w) / 2), py = LSY + Math.floor((LSH - p.h) / 2);
    if (p.full.complete && p.full.naturalWidth) ctx.drawImage(p.full, px, py);
    // barrinha por cima da foto
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(LSX, LSY, LSW, 9);
    txt(ctx, '<', LSX + 3, LSY + 1, '#e8e4f0');
    const n = photoIdx + 1 + ' de ' + PH.length;
    txt(ctx, n, LSX + LSW - 3 - tw(n), LSY + 1, '#c8c4d0');
  }

  function drawNotes(ctx, songT) {
    R(ctx, SX, SY, SW, SH, '#f4efe0');
    R(ctx, SX, SY, SW, 9, '#2a2620');
    statusBar(ctx, songT);
    header(ctx, 'Notas', '#e6dfc8', '#3a3326');
    let y = SY + 27;
    for (const line of C.PHONE_NOTE) {
      for (const ln of wrapSmall(line, SW - 10)) {
        txt(ctx, ln, SX + 5, y, '#3a3326');
        y += 9;
      }
      y += 2;
    }
  }

  function wrapSmall(s, maxW) {
    const words = s.split(' ');
    const out = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (tw(test) > maxW && cur) { out.push(cur); cur = w; } else cur = test;
    }
    if (cur) out.push(cur);
    return out;
  }

  function toggle(ctx, x, y, on) {
    rrect(ctx, x, y, 14, 7, on ? '#21c063' : '#4a4a55');
    disc(ctx, on ? x + 10 : x + 3, y + 3, 2, '#ffffff');
  }

  function drawClock(ctx, songT) {
    R(ctx, SX, SY, SW, SH, '#101014');
    statusBar(ctx, songT);
    header(ctx, 'Alarmes', '#101014', '#e8e4f0');
    state.alarms.forEach((a, i) => {
      const y = SY + 28 + i * 24;
      if (sel === i + 1) rrect(ctx, SX + 2, y - 3, SW - 4, 22, '#24242c');
      Font.draw(ctx, a.h, SX + 6, y, a.on ? '#f0f0f4' : '#5a5a66');
      txt(ctx, a.on ? 'seg a sex' : 'desativado', SX + 6, y + 10, '#8a8a96');
      toggle(ctx, SX + SW - 20, y + 3, a.on);
    });
  }

  function drawSettings(ctx, songT) {
    R(ctx, SX, SY, SW, SH, '#101014');
    statusBar(ctx, songT);
    header(ctx, 'Ajustes', '#101014', '#e8e4f0');
    state.settings.forEach((st, i) => {
      const y = SY + 28 + i * 18;
      if (sel === i + 1) rrect(ctx, SX + 2, y - 4, SW - 4, 16, '#24242c');
      txt(ctx, st.n, SX + 7, y, '#e8e4f0');
      toggle(ctx, SX + SW - 20, y - 1, st.on);
    });
    txt(ctx, 'bateria: 18%', SX + 7, SY + SH - 14, '#8a8a96');
  }

  function render(ctx, songT, touch) {
    // escurece o quarto atrás
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, W, H);
    const hintFoto = touch ? 'A: voltar  lados: trocar' : 'esc: voltar  setas: trocar';
    if (screen === 'foto' && PH[photoIdx].w > PH[photoIdx].h) {
      drawPhotoLandscape(ctx);
      Font.drawSmall(ctx, hintFoto, W - Font.measureSmall(hintFoto) - 4, H - 10, '#4e4a58');
      return;
    }
    // corpo do celular
    rrect(ctx, BX, BY, BW, BH, '#26262e');
    rrect(ctx, BX + 1, BY + 1, BW - 2, BH - 2, '#111116');
    R(ctx, BX + BW / 2 - 8, BY + 4, 16, 2, '#26262e'); // alto-falante
    R(ctx, BX - 1, BY + 30, 1, 14, '#26262e'); // botões laterais
    R(ctx, BX + BW, BY + 26, 1, 22, '#26262e');
    ctx.save();
    ctx.beginPath();
    ctx.rect(SX, SY, SW, SH);
    ctx.clip();
    switch (screen) {
      case 'lock': drawLock(ctx, songT); break;
      case 'home': drawHome(ctx, songT); break;
      case 'whatsapp': drawWhatsApp(ctx, songT); break;
      case 'musica': drawMusic(ctx, songT); break;
      case 'fotos': drawPhotos(ctx, songT); break;
      case 'foto': drawPhotoPortrait(ctx, songT); break;
      case 'chat': drawChat(ctx, songT); break;
      case 'notas': drawNotes(ctx, songT); break;
      case 'relogio': drawClock(ctx, songT); break;
      case 'ajustes': drawSettings(ctx, songT); break;
    }
    if (toast) {
      const lines = wrapSmall(toast.msg, SW - 16);
      const h = lines.length * 9 + 6;
      const y = SY + SH - 18 - h;
      ctx.globalAlpha = Math.min(1, toast.t * 3);
      rrect(ctx, SX + 5, y, SW - 10, h, '#2b2b33');
      lines.forEach((ln, i) => txt(ctx, ln, SX + (SW - tw(ln)) / 2, y + 3 + i * 9, '#f0eef4'));
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // dica fora do celular
    const hint = screen === 'foto' ? hintFoto
      : screen === 'chat' ? (touch ? 'esquerda + A: voltar' : 'esc: voltar  setas: rolar')
      : touch ? 'toque em < para voltar' : 'esc ou x: voltar';
    Font.drawSmall(ctx, hint, W - Font.measureSmall(hint) - 4, H - 10, '#4e4a58');
  }

  return {
    open: openPhone,
    close,
    update,
    render,
    get active() { return open; },
    get readAmor() { return readAmor; }, // leu a conversa da Amor (libera o sonho na cama)
  };
})();
