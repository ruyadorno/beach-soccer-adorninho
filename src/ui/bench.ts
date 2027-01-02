import type Phaser from 'phaser';
import { audio } from '../audio/engine';
import { type SfxName, sfx, sfxOnTheSpot } from '../audio/sfx';
import { VERSION } from '../config';
import { type Bench, TRIALS, cleanBench, nextTrial, opened, results } from '../game/trials';
import { storage } from '../storage';
import { setSteady } from '../views/buffers';

/**
 * A phone closes the game after some minutes and says nothing of why. This page, `?bench`, does in a minute
 * what a match does in many: first only sounds, then only pictures, each as the game does it now and as it
 * did before. When the phone closes it, it opens again and goes on with the next trial. The result
 * says which one the phone cannot take.
 */
const USUAL: readonly SfxName[] = ['touch', 'touch', 'pass', 'touch', 'shoot', 'land', 'touch', 'slide', 'block', 'net'];
/** Milliseconds of every frame spent drawing, and the most pictures in one. */
const BUDGET = 12;
const MOST = 12;

export async function bench(game: Phaser.Game): Promise<void> {
  // `?bench=20` does a twentieth of it, for a look at the page.
  const part = Number(new URLSearchParams(location.search).get('bench')) || 1;
  let b: Bench = opened(cleanBench(storage.bench()));
  const save = (): void => storage.saveBench(b);
  save();

  const sheet = document.createElement('div');
  sheet.id = 'report';
  sheet.className = 'bench';
  const text = document.createElement('pre');
  const button = document.createElement('button');
  button.type = 'button';
  sheet.append(text, button);
  sheet.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
  document.body.append(sheet);
  const say = (s: string): void => {
    text.textContent = `BENCH ${VERSION}\n\n${s}\n\n${results(b)}\n\n${navigator.userAgent}`;
  };
  const press = (label: string): Promise<void> =>
    new Promise((done) => {
      button.textContent = label;
      button.hidden = false;
      const go = (): void => {
        button.hidden = true;
        done();
      };
      button.addEventListener('click', go, { once: true });
    });
  button.hidden = true;
  window.addEventListener('pagehide', () => {
    if (b.now) b.now.left = true;
    save();
  });
  // A phone that is not touched goes to sleep.
  const awake = (): void => void navigator.wakeLock?.request('screen').catch(() => undefined);

  const run = (trial: number, step: () => number): Promise<void> =>
    new Promise((done) => {
      const t = TRIALS[trial]!;
      const from = performance.now();
      const now = { trial, seconds: 0, count: 0 };
      b = { ...b, now };
      let told = 0;
      const turn = (): void => {
        now.count += step();
        now.seconds = (performance.now() - from) / 1000;
        if (now.seconds - told > 1) {
          told = now.seconds;
          save();
          say(`${trial + 1} of ${TRIALS.length}: ${t.id}\n${now.count} of ${t.most} ${t.what}`);
        }
        if (now.count < t.most / part && now.seconds < 150) requestAnimationFrame(turn);
        else {
          b = { done: [...b.done, { ...now, end: 'fine' }] };
          save();
          done();
        }
      };
      save();
      turn();
    });

  // Nothing plays by itself: the trials draw every picture.
  const scene = (): boolean => game.scene.isActive('Match');
  while (!scene()) await new Promise((r) => setTimeout(r, 100));
  game.loop.sleep();
  awake();

  for (let trial = nextTrial(b); trial !== undefined; trial = nextTrial(b)) {
    const { what, id } = TRIALS[trial]!;
    const old = id.endsWith('old');
    if (what === 'sounds') {
      if (!audio.ready) {
        say('It takes five to seven minutes by itself. Keep the phone awake and this page in sight.\nIf the phone closes it, it goes on alone. If Safari says there is a problem, open the link again.');
        await press('START');
        awake();
        for (let i = 0; i < 30 && !audio.ready; i++) await new Promise((r) => setTimeout(r, 100));
      }
      if (audio.sfxBus) audio.sfxBus.gain.value = 0.03;
      let n = 0;
      await run(trial, () => {
        if (!audio.ready) return 0;
        const name = USUAL[n++ % USUAL.length]!;
        if (old) sfxOnTheSpot(name);
        else sfx(name);
        return 1;
      });
    } else {
      setSteady(!old);
      let at = performance.now();
      const gl = (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
      await run(trial, () => {
        const from = performance.now();
        let n = 0;
        do {
          at += 1000 / 60;
          game.step(at, 1000 / 60);
          gl.flush();
          n++;
        } while (n < MOST && performance.now() - from < BUDGET);
        return n;
      });
    }
  }
  say('Done. Please send a picture of this page.');
  await press('START AGAIN');
  b = { done: [] };
  save();
  location.reload();
}
