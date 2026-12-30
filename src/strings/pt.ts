import type { Words } from './en';

/** The Portuguese of Brazil, which every Portuguese locale gets. */
export const PT: Words = {
  name: 'Adorninho e o futebol de areia',
  language: 'PORTUGUÊS',
  html: 'pt-BR',
  hud: { score: 'PONTOS', period: 'TEMPO', goals: 'GOLS', time: 'RELÓGIO' },
  buttons: { run: 'Correr, e duas vezes para virar', sea: 'Para o mar, e duas vezes para passar ou dar carrinho', stand: 'Para a arquibancada, e duas vezes para chutar ou roubar', sound: 'Som', pause: 'Pausa', options: 'Opções' },
  rotate: 'Vire o celular em pé para jogar',
  title: { play: 'JOGAR', controls: 'CONTROLES', choose: 'ESCOLHER', ok: 'OK', poc: 'PROVA DE CONCEITO' },
  how: {
    buttons: 'OS TRÊS BOTÕES',
    keys: 'TECLADO OU CONTROLE',
    run: 'CORRE. SEGURE: PIQUE. 2X: VIRA',
    lanes: 'SOBE E DESCE NA AREIA',
    pass: '2X: PASSE. SEM BOLA: CARRINHO',
    shoot: '2X: CHUTE. SEM BOLA: BOTE',
    power: 'SEGURE O SEGUNDO PARA A FORÇA',
    stop: 'JUNTOS: PARA E PROTEGE A BOLA',
    arrows: 'SETAS',
    move: 'CORRE. 2X OU SHIFT: PIQUE',
    keyPass: 'PASSE. SEM BOLA: CARRINHO',
    keyShoot: 'CHUTE. SEM BOLA: BOTE',
    keyPower: 'SEGURE: FORÇA. SETAS: MIRA',
    go: 'CONTINUAR',
  },
  match: { goal: 'GOL!', bicycle: 'BICICLETA!', volley: 'VOLEIO!', header: 'DE CABEÇA!', against: 'GOL DELES', own: 'GOL CONTRA', foul: 'FALTA!', golden: 'GOL DE OURO', kickoff: 'PRONTO?', end: 'FIM DE JOGO', call: 'TOCA!' },
  over: { won: 'VITÓRIA!', lost: 'GAME OVER', drawn: 'EMPATE', again: 'JOGAR DE NOVO', title: 'INÍCIO', points: 'PONTOS' },
  pause: { title: 'PAUSA', resume: 'CONTINUAR', sound: 'SOM', music: 'MÚSICA', on: 'SIM', off: 'NÃO', restart: 'RECOMEÇAR', quit: 'SAIR', language: 'IDIOMA', back: 'VOLTAR' },
};
