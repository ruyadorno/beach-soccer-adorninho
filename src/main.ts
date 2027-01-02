import Phaser from 'phaser';
import { BENCH, DEBUG, app } from './app';
import { audio } from './audio/engine';
import { HOME_URL } from './config';
import { parseDare } from './game/share';
import { bindInputs } from './input/bind';
import { intents } from './input/intents';
import { keys } from './input/keys';
import { thumb } from './input/thumb';
import { BootScene } from './scenes/BootScene';
import { AlbumScene } from './scenes/AlbumScene';
import { BracketScene } from './scenes/BracketScene';
import { ChampionScene } from './scenes/ChampionScene';
import { ClubScene } from './scenes/ClubScene';
import { GameOverScene } from './scenes/GameOverScene';
import { InitialsScene } from './scenes/InitialsScene';
import { MatchScene } from './scenes/MatchScene';
import { MateScene } from './scenes/MateScene';
import { ScoresScene } from './scenes/ScoresScene';
import { StoryScene } from './scenes/StoryScene';
import { TipsScene } from './scenes/TipsScene';
import { TitleScene } from './scenes/TitleScene';
import { storage } from './storage';
import { STR } from './strings';
import { bench } from './ui/bench';
import { keepDiary } from './ui/diary';
import { steadyBuffers } from './views/buffers';
import { setupFrame } from './ui/frame';
import { setupInstall } from './ui/install';
import { setupOverlay } from './ui/overlay';
import { setupShareSheet } from './ui/share';
import { viewSizeInDevicePixels, watchViewSize } from './view';

const frame = setupFrame();
bindInputs(thumb, intents, keys, frame);
setupInstall();
setupOverlay(frame.view);
setupShareSheet(frame.view, intents, thumb);
// A friend's link carries a score to beat.
const dare = parseDare(location.search);
if (dare) storage.saveDare(dare);
app.soundOn = storage.sound();
app.musicOn = storage.music();

const size = viewSizeInDevicePixels(frame.view);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  title: STR.name,
  url: HOME_URL,
  backgroundColor: '#000000',
  render: { smoothPixelArt: true },
  // Pictures and shapes come with smooth edges of their own here. Smoothing the whole screen once more,
  // which `smoothPixelArt` turns on, takes four times its room in memory for nothing.
  callbacks: {
    preBoot: (g) => {
      (g.config as { antialiasGL: boolean }).antialiasGL = false;
    },
  },
  input: { activePointers: 3 },
  audio: { noAudio: true }, // sound is synthesized in src/audio, not played by Phaser
  scale: {
    parent: frame.view,
    mode: Phaser.Scale.NONE,
    width: size,
    height: size,
    zoom: 1 / (window.devicePixelRatio || 1),
  },
  scene: [BootScene, TitleScene, StoryScene, ClubScene, MateScene, BracketScene, MatchScene, GameOverScene, ChampionScene, InitialsScene, ScoresScene, AlbumScene, TipsScene],
});

watchViewSize(game, frame.view);
// `?debug` hands the game to the console, and to scripts that drive it for a picture or a check.
if (DEBUG) (window as unknown as { game?: Phaser.Game }).game = game;

frame.pause.addEventListener('click', () => app.setPaused(!app.paused));
frame.options.addEventListener('click', () => app.setPaused(!app.paused));
frame.sound.addEventListener('click', () => app.setSound(!app.soundOn));
// A frame button that was clicked would otherwise take the next Enter or space bar for itself.
for (const b of [frame.pause, frame.options, frame.sound]) b.addEventListener('click', () => b.blur());

const matchUp = (): MatchScene | undefined => (game.scene.isActive('Match') || game.scene.isPaused('Match') ? (game.scene.getScene('Match') as MatchScene) : undefined);
// A match that is over stays over: it cannot be started again from the menu.
app.inMatch = () => matchUp()?.playing ?? false;

game.events.once('ready', () => {
  steadyBuffers(game);
  if (BENCH) void bench(game);
  keepDiary(game, () => {
    const m = matchUp();
    return { text: m ? m.whereabouts : game.scene.getScenes(true).map((s) => s.scene.key).join(' '), playing: m?.playing ?? false };
  });
});

const sync = (): void => {
  frame.setPauseIcon(app.paused);
  frame.setSoundIcon(app.soundOn);
  audio.setSound(app.soundOn);
  audio.setMusic(app.musicOn);
  audio.setDucked(app.paused);
  storage.saveSound(app.soundOn);
  storage.saveMusic(app.musicOn);
  intents.releaseAll();
  intents.flush();
  thumb.clear();
  keys.clear();
  if (app.paused) game.pause();
  else game.resume();
};
app.onChange(sync);
frame.setSoundIcon(app.soundOn);

// Browsers only allow sound after a tap or a key press, so every press asks: a finger landing is
// not yet a tap to them, only a finger lifting is (`src/audio/engine.ts`).
const unlock = (e: Event): void => {
  const landing = e.type === 'pointerdown' && (e as PointerEvent).pointerType !== 'mouse';
  const made = audio.ctx;
  audio.unlock(!landing);
  if (audio.ctx !== made) {
    audio.setSound(app.soundOn);
    audio.setMusic(app.musicOn);
  }
};
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
  window.addEventListener(type, unlock, { capture: true, passive: true });
}

// Nobody plays a game they cannot see: a hidden page or another window pauses a match.
const lookAway = (): void => {
  if (matchUp()?.playing) app.setPaused(true);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.away();
    lookAway();
  } else audio.returned();
});
window.addEventListener('pageshow', () => audio.returned());
window.addEventListener('blur', lookAway);

app.onCommand((c) => {
  const practice = matchUp()?.practising ?? false;
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
  // Starting again is from nothing. Leaving is not: the match waits.
  if (c === 'restart') storage.dropMatch();
  if (c === 'restart') game.scene.start('Match', { practice });
  else game.scene.start('Title');
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') app.setPaused(!app.paused);
});

// The gamepad's Start pauses. A frozen game reads nothing, so this has its own look at it.
let start = false;
window.setInterval(() => {
  const now = Array.from(navigator.getGamepads?.() ?? []).some((p) => p?.buttons[9]?.pressed);
  if (now && !start) app.setPaused(!app.paused);
  start = now;
}, 60);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}
