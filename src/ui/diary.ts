import type Phaser from 'phaser';
import { app } from '../app';
import { VERSION } from '../config';
import { type Visit, noted, report } from '../game/diary';
import { storage } from '../storage';

const EVERY = 2;

/** Keeps the diary of this visit (`src/game/diary.ts`). `where` says what is on, and whether it is being played. */
export function keepDiary(game: Phaser.Game, where: () => { text: string; playing: boolean }): void {
  const before = storage.visits();
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const now: Visit = {
    began: Date.now(),
    version: VERSION,
    lasted: 0,
    seen: 0,
    played: 0,
    where: 'start',
    fps: 0,
    sound: app.soundOn,
    opened: nav?.type ?? 'unknown',
    as: window.self !== window.top ? 'inside a page' : standalone ? 'on the home screen' : 'in a browser',
  };
  const note = (): void => storage.saveVisits(noted(before, now));
  let at = performance.now();
  let frame = game.loop.frame;
  const look = (): void => {
    const t = performance.now();
    const dt = (t - at) / 1000;
    if (dt < 0.5) return;
    const w = where();
    now.lasted += dt;
    if (!document.hidden) now.seen += dt;
    if (w.playing && !app.paused && !document.hidden) now.played += dt;
    now.where = w.text;
    now.fps = Math.round((game.loop.frame - frame) / dt);
    now.sound = app.soundOn;
    at = t;
    frame = game.loop.frame;
    note();
  };
  window.setInterval(look, EVERY * 1000);
  const trouble = (what: string): void => {
    now.trouble ??= what.slice(0, 160);
    note();
  };
  window.addEventListener('error', (e) => trouble(`error: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) => trouble(`error: ${String(e.reason)}`));
  game.canvas?.addEventListener('webglcontextlost', () => trouble('the graphics chip let go'));
  window.addEventListener('pagehide', () => {
    now.bye = 'left';
    note();
  });
  const sight = (): void => {
    now.bye = document.hidden ? (now.bye ?? 'hidden') : undefined;
    note();
  };
  document.addEventListener('visibilitychange', sight);
  window.addEventListener('pageshow', sight);
  note();

  if (!new URLSearchParams(location.search).has('report')) return;
  const sheet = document.createElement('pre');
  sheet.id = 'report';
  sheet.textContent = `${report(noted(before, now), now.began)}\n\n${navigator.userAgent}\n${screen.width}x${screen.height} @${window.devicePixelRatio}`;
  // The frame holds the page still under a finger. This one scrolls.
  sheet.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
  document.body.append(sheet);
}
