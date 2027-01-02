import type Phaser from 'phaser';
import { audio } from '../audio/engine';
import { write } from '../audio/music';
import { BATUCADA } from '../audio/songs';
import { app } from '../app';
import { VERSION } from '../config';
import { type Bench, TRIAL, TRIALS, cleanBench, nextTrial, opened, results } from '../game/trials';
import { storage } from '../storage';
import { SevenSeg } from './sevenseg';
import { STICK_PARTS, StickView } from './stick';

/**
 * A phone closes the game after some minutes and says nothing of why. This page, `?bench`, does in a minute
 * what a match does in many, one thing at a time, over a match that plays by itself. When the phone closes
 * it, it opens again and goes on with the next trial. The result says what the phone cannot take.
 */
const MANY = 12;

export async function bench(game: Phaser.Game): Promise<void> {
  // `?bench=20` does a twentieth of it, for a look at the page.
  const part = Number(new URLSearchParams(location.search).get('bench')) || 1;
  let b: Bench = opened(cleanBench(storage.bench(), VERSION));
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

  const run = (trial: number, step: (frame: number) => void): Promise<void> =>
    new Promise((done) => {
      const t = TRIALS[trial]!;
      const from = performance.now();
      const now = { trial, seconds: 0, count: 0 };
      b = { ...b, now };
      let told = 0;
      let frame = 0;
      const turn = (at: number): void => {
        game.step(at, 1000 / 60);
        step(frame++);
        now.count += t.each;
        now.seconds = (performance.now() - from) / 1000;
        if (now.seconds - told > 1) {
          told = now.seconds;
          save();
          say(`${trial + 1} of ${TRIALS.length}: ${t.id}\n${Math.round(now.seconds)} of ${TRIAL} s`);
        }
        if (now.seconds < TRIAL / part) requestAnimationFrame(turn);
        else {
          b = { version: VERSION, done: [...b.done, { ...now, end: 'fine' }] };
          save();
          done();
        }
      };
      save();
      requestAnimationFrame(turn);
    });

  const many = document.createElement('div');
  many.id = 'many';
  document.body.append(many);
  const fill = (n: number, what: string, parts: string): HTMLElement[] =>
    Array.from({ length: n }, () => {
      const el = document.createElement('div');
      el.className = what;
      el.innerHTML = parts;
      many.append(el);
      return el;
    });

  /** Gets a trial ready. What it gives back is done at every frame. */
  const ready = async (id: (typeof TRIALS)[number]['id']): Promise<(frame: number) => void> => {
    switch (id) {
      case 'music': {
        const { ctx } = audio;
        if (!ctx) return () => undefined;
        const buffer = await write(BATUCADA, ctx.sampleRate);
        const low = ctx.createGain();
        low.gain.value = 0.01;
        low.connect(ctx.destination);
        for (let i = 0; i < MANY; i++) {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.connect(low);
          source.start(ctx.currentTime + i * 0.37);
          ends.push(() => source.stop());
        }
        ends.push(() => low.disconnect());
        return () => undefined;
      }
      case 'joystick, old':
      case 'joystick, new': {
        const old = id.endsWith('old');
        const all = fill(MANY, old ? 'act blue stick old' : 'act blue stick', STICK_PARTS);
        const views = old ? [] : all.map((el) => new StickView(el));
        return (frame) =>
          all.forEach((el, i) => {
            // Round and round, in and out to the rim, the way a thumb goes.
            const turn = frame * 0.11 + i;
            const far = 0.75 + 0.25 * Math.sin(frame * 0.07 + i);
            const [x, y, rim] = [Math.cos(turn) * far, Math.sin(turn) * far, far > 0.82];
            if (!old) return views[i]!.push(x, y, true, rim);
            el.style.setProperty('--jx', String(x));
            el.style.setProperty('--jy', String(y));
            el.classList.toggle('rim', rim);
          });
      }
      case 'displays': {
        const all = fill(MANY, 'display', '<span class="legend">TIME</span><svg class="seg"></svg>').map((el) => new SevenSeg(el.querySelector('.seg') as SVGSVGElement, 3, 1));
        return (frame) => {
          for (const k of [0, 1]) all[(frame * 2 + k) % MANY]!.set(String((frame * 7 + k) % 1000).padStart(3, '0'));
        };
      }
      case 'saving': {
        const filler = 'x'.repeat(4000);
        ends.push(() => storage.saveLoad(null));
        return (frame) => {
          for (let i = 0; i < 4; i++) storage.saveLoad({ frame, i, filler });
        };
      }
    }
  };
  let ends: Array<() => void> = [];

  // Nothing plays by itself: the trials draw every picture.
  const scene = (): boolean => game.scene.isActive('Match');
  while (!scene()) await new Promise((r) => setTimeout(r, 100));
  game.loop.sleep();
  app.setMusic(false);
  awake();
  if (b.done.length === 0) {
    say('It takes about five minutes by itself. Keep the phone awake and this page in sight.\nIf the phone closes it, it goes on alone. If Safari says there is a problem, open the link again.');
    await press('START');
    awake();
    for (let i = 0; i < 30 && !audio.ready; i++) await new Promise((r) => setTimeout(r, 100));
  }
  for (let trial = nextTrial(b); trial !== undefined; trial = nextTrial(b)) {
    const step = await ready(TRIALS[trial]!.id);
    await run(trial, step);
    for (const end of ends) end();
    ends = [];
    many.replaceChildren();
  }
  say('Done. Please send a picture of this page.');
  await press('START AGAIN');
  b = { version: VERSION, done: [] };
  save();
  location.reload();
}
