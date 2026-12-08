# burned out

Um jogo curto em pixel art (estilo 8-bit), sobre uma noite real.

Você anda por uma casa vazia à noite, começando no seu quarto. A música começa baixinho; em **2:33**
o menino cai no chão e as vozes começam. O jogo termina junto com a música.

No banheiro dá para olhar no espelho. Às vezes (10%) tem alguma coisa atrás de você.
Na suíte da minha mãe também (5%), e não é a mesma coisa. O celular fica em cima da cômoda do meu quarto (na galeria, as fotos estão em pixel art).
E às vezes (3%), ao entrar ou sair de um cômodo, ela aparece por um instante, longe.
No computador do meu quarto há um easter egg (5%): um minigame de tiro tático, o CLUTCH.

Depois de ler a conversa com a Amor no celular, tentar deitar na cama tem 5% de chance de abrir a
**rota do sonho**: ele adormece, anda por um corredor escuro cheio de silhuetas, as mãos o pegam e
começa uma luta que não dá para vencer, contra a personificação do medo de não ser escolhido.
Na primeira derrota, sem fala nenhuma, a vida zera e corta seco para o coração dele quebrando, e aparece a
pergunta: voltar com a determinação?
Ele mesmo implora pelo **NÃO**. Escolhendo **SIM**, o coração cola (com cicatriz) e a luta volta,
muito mais pesada, até ele perder de novo. Nos dois casos ele termina morto na cama, com o
celular vibrando no chão com as mensagens da Amor.

## Como jogar

| Ação | Teclado | Celular |
| --- | --- | --- |
| Andar | setas ou WASD | joystick: encoste o dedo em qualquer lugar da parte esquerda e arraste |
| Interagir / avançar texto | Enter, Espaço ou Z | botão **A** ou tocar na tela |
| Voltar (no celular) | Esc, Backspace ou X | o **<** no topo da tela do celular |

Recomendado: fones de ouvido. No celular, o jogo funciona deitado ou em pé (deitado fica maior).

## Rodar localmente

O jogo é só HTML/JS estático, sem build. Ele precisa ser aberto por um servidor
(abrindo o arquivo direto com `file://` a música fica sem os efeitos de áudio):

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Publicar no GitHub Pages

1. Faça o merge deste conteúdo na branch que o Pages vai servir (ex.: `main`).
2. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, escolha a branch e a pasta `/ (root)`.
3. O jogo fica em `https://<usuario>.github.io/<repositorio>/`.

O arquivo `.nojekyll` já está no repositório para o Pages servir os arquivos como estão.

## Onde editar

Quase tudo que é texto ou tempo fica em **`js/config.js`**:

- `INTRO_TEXTS`: mensagens antes do jogo começar
- `INTRUSIVE`, `INTRUSIVE_BIG`, `INTRUSIVE_WALL`: as vozes intrusivas
- `TREMBLE_AT` (2:30.1, o "drop" da música), `FALL_AT` (2:33), `MUSIC_FADE_IN`
- `START_ROOM` / `START_POS`: onde o menino começa (o meu quarto)
- `MIRROR_*` / `MIRROR2_*`: chance das criaturas nos espelhos, frases, tempo até pegar, tempo atordoado
- `PHONE_*`: hora, notificação, música parada, notas e a lista de conversas do WhatsApp do celular
- `APPARITION_CHANCE`: chance da criatura aparecer ao trocar de cômodo
- `MINIGAME_*`: chance do minigame no computador, folga de segurança antes do drop e frases do fim
- `PHONE_AMOR`: a conversa com a Amor (as mensagens até 21:46)
- `DREAM_CHANCE`, `DREAM_SAFE_GAP`, `BATTLE_*`: rota do sonho (chance na cama, música da luta, nomes da
  criatura — "aquilo", "isso", "o que sobrou"... — e todos os textos da batalha: ataques, dano "fictício",
  respirar, pedir ajuda, fugir, as falas dela e as vozes `{V}` do medo de não ser escolhido)
- `BATTLE2`: os textos da segunda luta (depois de voltar com a determinação) e as falas da derrota final
- `DETERMINATION`: a pergunta depois do coração quebrar, as opções e as súplicas dele
- `DEAD_NOTIFS`: as notificações da Amor no celular caído do lado da cama, no final

Outros arquivos:

- `js/world.js`: mapa da casa (baseado na planta), móveis, textos dos objetos, luzes
- `js/sprites.js`: o menino em pixel art (cores na paleta `PAL`)
- `js/effects.js`: escuridão, tentáculos e vozes
- `js/mirror.js`: os espelhos, as duas criaturas, a captura e o efeito de atordoado
- `js/phone.js`: o celular (tela de bloqueio, apps, WhatsApp, galeria)
- `js/photos.js`: as fotos da galeria em pixel art (PNG embutido)
- `js/apparition.js`: a criatura que aparece de relance ao trocar de cômodo
- `js/minigame.js`: o minigame CLUTCH (easter egg do computador)
- `js/dream.js`: rota do sonho: o menino na cama, o corredor, as silhuetas e as mãos
- `js/battle.js`: a luta contra Aquilo (a criatura, a facada, o retrato do menino, os comandos,
  o coração quebrando, a pergunta da determinação e a segunda luta)
- `js/audio.js`: bips, música, drone/coração do final
- `js/main.js`: estados do jogo (intro → exploração → queda → fim; ou cama → sonho → luta → morto → fim)

### Atalhos de teste (pela URL)

- `?skip`: pula as mensagens iniciais
- `?t=148`: começa a música nesse segundo (ex.: perto da queda)
- `?pos=6,14`: posição inicial do menino em tiles (ex.: na sala)
- `?debug`: mostra o tempo da música e o cômodo atual
- `?apparition`: a criatura aparece em toda troca de cômodo
- `?minigame`: o computador sempre abre o minigame (ex.: `?skip&t=30&minigame`)
- `?creature`: a criatura sempre aparece no espelho (ex.: `?skip&t=30&pos=14.3,14.4&creature`;
  na suíte da minha mãe: `?skip&t=30&pos=28.6,14.4&creature`, olhando para a direita)
- `?dream`: deitar na cama sempre abre a rota do sonho, mesmo sem ler a conversa
  (ex.: `?skip&t=40&pos=24.3,5.5&dream`, olhando para a direita)
- `?dream=corridor`, `?dream=battle`, `?dream=dead`: pula direto para o corredor, a luta ou o final
  (ex.: `?skip&nomusic&dream=battle`)

Exemplo: `index.html?skip&t=148&pos=6,14&debug`. O `?t=` precisa de um servidor que aceite
*range requests* (o GitHub Pages aceita; o `python3 -m http.server` não).

## Créditos

- Música: *Forgive Yourself (memory ver.)*. Os direitos pertencem aos autores originais.
- Música da luta do sonho: *Acrophobia*. Os direitos pertencem aos autores originais.
- Fonte: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), SIL Open Font License 1.1
  (ver `assets/fonts/OFL-PressStart2P.txt`). Convertida para bitmap em `js/fontdata.js`.
- Fonte pequena do celular: [Tiny5](https://fonts.google.com/specimen/Tiny5), SIL Open Font License 1.1
  (ver `assets/fonts/OFL-Tiny5.txt`). Convertida para bitmap em `js/fontsmall.js`.
