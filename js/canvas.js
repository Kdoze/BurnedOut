// Canvas pré-desenhados (sprites, letras, silhuetas, cenário, a criatura...).
//
// No celular, quando a memória de vídeo aperta, o navegador reinicia a GPU e
// tudo que estava guardado lá volta TRANSPARENTE: o menino sumia no fim do
// corredor e os textos da batalha ficavam em branco (só o que é redesenhado a
// cada quadro, como as mãos e as caixas, continuava aparecendo).
//
// Por isso:
//  1. todo canvas pré-desenhado fica na memória comum (willReadFrequently),
//     que a GPU não apaga — e o buffer do jogo já é assim, então ainda poupa
//     cópias da placa de vídeo pra memória a cada quadro;
//  2. por garantia, cada um guarda como se desenhar e um pixel de prova:
//     se algum voltar vazio, é redesenhado na hora.
(function () {
  const OPTS = { willReadFrequently: true };
  const list = [];

  function ctx(c) {
    return c.getContext('2d', OPTS);
  }

  // um pixel bem opaco, para saber depois se o canvas perdeu o desenho
  function probe(e) {
    e.px = -1;
    const { c } = e;
    if (!c.width || !c.height) return;
    try {
      const d = ctx(c).getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) {
        if (d[i] > 200) {
          const p = (i - 3) >> 2;
          e.px = p % c.width;
          e.py = (p / c.width) | 0;
          return;
        }
      }
    } catch (err) {
      /* sem leitura: fica sem prova */
    }
  }

  function paint(e) {
    const x = ctx(e.c);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, e.c.width, e.c.height);
    e.draw(x, e.c);
  }

  // cria um canvas w×h e desenha nele com draw(ctx, canvas). draw precisa poder
  // ser chamado de novo (mesmo resultado) e só depender de canvas criados antes.
  function make(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const e = { c, draw, px: -1, py: 0 };
    paint(e);
    probe(e);
    list.push(e);
    return c;
  }

  // canvas que é redesenhado sempre (não precisa de prova), mas na memória comum
  function scratch(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    ctx(c);
    return c;
  }

  function lost(e) {
    if (e.px < 0) return false;
    try {
      return ctx(e.c).getImageData(e.px, e.py, 1, 1).data[3] === 0;
    } catch (err) {
      return false;
    }
  }

  // confere todos; se algum voltou vazio, redesenha os perdidos (na ordem em que
  // foram criados, então quem depende de outro canvas já o encontra pronto)
  let fixes = 0;
  function check() {
    let any = false;
    for (const e of list) if (lost(e)) { any = true; break; }
    if (!any) return 0;
    let n = 0;
    for (const e of list) {
      if (!lost(e)) continue;
      paint(e);
      probe(e);
      n++;
    }
    fixes += n;
    return n;
  }

  setInterval(check, 800);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  window.addEventListener('pageshow', check);

  window.Pre = {
    make,
    scratch,
    ctx,
    check,
    get count() {
      return list.length;
    },
    get fixes() {
      return fixes;
    },
    // só para testes: apaga tudo, como faria uma GPU reiniciada
    debugWipe() {
      for (const e of list) ctx(e.c).clearRect(0, 0, e.c.width, e.c.height);
    },
  };
})();
