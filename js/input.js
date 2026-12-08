// Teclado + controles de toque (direcional e botão de ação).
window.Input = (function () {
  const keys = {};
  let action = false;
  const touch = { x: 0, y: 0 };
  const listeners = [];
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  const ACTION_KEYS = ['Enter', 'NumpadEnter', ' ', 'z', 'Z', 'e', 'E'];
  const BACK_KEYS = ['Escape', 'Backspace', 'x', 'X'];
  let back = false;
  const DIRS = {
    ArrowUp: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', s: 'down', S: 'down',
    ArrowLeft: 'left', a: 'left', A: 'left',
    ArrowRight: 'right', d: 'right', D: 'right',
  };

  function gesture(e) {
    for (const fn of listeners) fn(e);
  }

  window.addEventListener('keydown', (e) => {
    if (DIRS[e.key]) {
      keys[DIRS[e.key]] = true;
      e.preventDefault();
    }
    if (ACTION_KEYS.includes(e.key)) {
      if (!e.repeat) action = true;
      e.preventDefault();
    }
    if (BACK_KEYS.includes(e.key)) {
      if (!e.repeat) back = true;
      e.preventDefault();
    }
    gesture(e);
  });
  window.addEventListener('keyup', (e) => {
    if (DIRS[e.key]) keys[DIRS[e.key]] = false;
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    touch.x = touch.y = 0;
  });
  // gestos que destravam áudio (iOS exige touchend/click)
  ['touchend', 'pointerup', 'click'].forEach((ev) => window.addEventListener(ev, gesture, { passive: true }));

  // ---- joystick analógico na tela ----
  // Flutuante: encosta o dedo em qualquer lugar da zona e a base aparece ali; se o dedo
  // passar da borda, a base vem junto (não precisa voltar o dedo para mudar de direção).
  const zone = document.getElementById('stick-zone');
  const stick = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const btnA = document.getElementById('btn-a');
  const RADIUS = 50; // curso do pino (px)
  const DEAD = 0.18; // zona morta
  const FULL = 0.72; // velocidade máxima a partir daqui (não precisa ir até a borda)
  const SNAP = (11 * Math.PI) / 180; // perto de reto, fica reto (ajuda nos corredores)
  let stickId = null;
  let bx = 0, by = 0;
  let tapAdvances = false;

  function placeBase(x, y) {
    const half = stick.offsetWidth / 2 || 68;
    bx = Math.max(half, Math.min(window.innerWidth - half, x));
    by = Math.max(half, Math.min(window.innerHeight - half, y));
    stick.style.left = bx + 'px';
    stick.style.top = by + 'px';
  }
  function setFromPoint(cx, cy) {
    let dx = cx - bx, dy = cy - by;
    let m = Math.hypot(dx, dy);
    if (m > RADIUS) {
      // a base acompanha o dedo
      placeBase(bx + (dx * (m - RADIUS)) / m, by + (dy * (m - RADIUS)) / m);
      dx = cx - bx; dy = cy - by;
      m = Math.min(RADIUS, Math.hypot(dx, dy));
    }
    const k = m / RADIUS;
    let a = Math.atan2(dy, dx);
    const q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(a - q) < SNAP) a = q;
    const p = k < DEAD ? 0 : Math.min(1, (k - DEAD) / (FULL - DEAD));
    touch.x = Math.abs(Math.cos(a)) < 1e-6 ? 0 : Math.cos(a) * p;
    touch.y = Math.abs(Math.sin(a)) < 1e-6 ? 0 : Math.sin(a) * p;
    if (knob) knob.style.transform = `translate(${Math.cos(Math.atan2(dy, dx)) * m}px, ${Math.sin(Math.atan2(dy, dx)) * m}px)`;
  }
  function releaseStick() {
    stickId = null;
    touch.x = touch.y = 0;
    if (knob) knob.style.transform = '';
    if (stick) {
      stick.classList.remove('active');
      stick.style.left = stick.style.top = ''; // volta para o lugar de descanso (CSS)
    }
  }
  if (zone && stick) {
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (tapAdvances) action = true; // com texto aberto, tocar aqui também passa o texto
      if (stickId !== null) return;
      stickId = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      // tocou em cima da base parada: ela fica; senão, aparece embaixo do dedo
      const r = stick.getBoundingClientRect();
      const rx = r.left + r.width / 2, ry = r.top + r.height / 2;
      if (Math.hypot(e.clientX - rx, e.clientY - ry) <= r.width / 2) placeBase(rx, ry);
      else placeBase(e.clientX, e.clientY);
      stick.classList.add('active');
      setFromPoint(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickId) setFromPoint(e.clientX, e.clientY);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) =>
      zone.addEventListener(ev, (e) => { if (e.pointerId === stickId) releaseStick(); })
    );
  }
  if (btnA) {
    btnA.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      action = true;
      btnA.classList.add('down');
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) { /* ignore */ }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => btnA.addEventListener(ev, () => btnA.classList.remove('down')));
  }

  // toque na tela do jogo = ação (avançar textos)
  const screen = document.getElementById('screen');
  const app = document.getElementById('app');
  let tap = null; // último toque na tela (para tocar direto nos comandos da batalha)
  app.addEventListener('pointerdown', (e) => {
    if (e.target === screen || e.target === app || e.target.id === 'crt') {
      action = true;
      tap = { x: e.clientX, y: e.clientY };
    }
  });

  return {
    isTouch,
    dir() {
      let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.x;
      let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + touch.y;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      return { x, y };
    },
    consumeAction() {
      const a = action;
      action = false;
      return a;
    },
    consumeBack() {
      const b = back;
      back = false;
      return b;
    },
    clear() {
      action = false;
      back = false;
      tap = null;
    },
    // toque na tela em coordenadas internas do jogo (ou null)
    consumeTap(w, h) {
      const t = tap;
      tap = null;
      if (!t || !screen) return null;
      const r = screen.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return { x: ((t.x - r.left) / r.width) * w, y: ((t.y - r.top) / r.height) * h };
    },
    onGesture(fn) {
      listeners.push(fn);
    },
    releaseAll() {
      for (const k in keys) keys[k] = false;
      releaseStick();
    },
    // quando há texto na tela, tocar na zona do joystick também conta como "A"
    setTapAdvances(v) {
      tapAdvances = !!v;
    },
  };
})();
