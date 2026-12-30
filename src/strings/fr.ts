import type { Words } from './en';

/** French, which every French locale gets. */
export const FR: Words = {
  name: 'Adorninho et le foot de plage',
  language: 'FRANÇAIS',
  html: 'fr',
  hud: { score: 'SCORE', period: 'PÉRIODE', goals: 'BUTS', time: 'TEMPS' },
  buttons: { run: 'Courir, et deux fois pour se retourner', sea: 'Vers la mer, et deux fois pour passer ou tacler', stand: 'Vers la tribune, et deux fois pour tirer ou piquer le ballon', sound: 'Son', pause: 'Pause', options: 'Options' },
  rotate: 'Tournez le téléphone pour jouer',
  title: { play: 'JOUER', controls: 'COMMANDES', choose: 'CHOISIR', ok: 'OK', poc: 'PREUVE DE CONCEPT' },
  how: {
    buttons: 'LES TROIS BOUTONS',
    keys: 'CLAVIER OU MANETTE',
    run: 'COURIR. TENIR: SPRINT. 2X: TOUR',
    lanes: 'MONTER ET DESCENDRE',
    pass: '2X: PASSE. SANS BALLON: TACLE',
    shoot: '2X: TIR. SANS BALLON: PIQUER',
    power: 'TENIR LE SECOND: PUISSANCE',
    stop: 'ENSEMBLE: STOP ET PROTÉGER',
    arrows: 'FLÈCHES',
    move: 'COURIR. 2X OU MAJ: SPRINT',
    keyPass: 'PASSE. SANS BALLON: TACLE',
    keyShoot: 'TIR. SANS BALLON: PIQUER',
    keyPower: 'TENIR: FORCE. FLÈCHES: VISER',
    go: 'CONTINUER',
  },
  match: { goal: 'BUT!', bicycle: 'RETOURNÉ!', volley: 'VOLÉE!', header: 'DE LA TÊTE!', against: 'BUT CONTRE', own: 'CONTRE SON CAMP', foul: 'FAUTE!', golden: 'BUT EN OR', kickoff: 'PRÊT?', end: 'TERMINÉ', call: 'ICI!' },
  over: { won: 'GAGNÉ!', lost: 'GAME OVER', drawn: 'MATCH NUL', again: 'REJOUER', title: 'ACCUEIL', points: 'POINTS' },
  pause: { title: 'PAUSE', resume: 'REPRENDRE', sound: 'SON', music: 'MUSIQUE', on: 'OUI', off: 'NON', restart: 'RECOMMENCER', quit: 'QUITTER', language: 'LANGUE', back: 'RETOUR' },
};
