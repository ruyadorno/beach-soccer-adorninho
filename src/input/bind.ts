import { Fingers } from './fingers';
import type { Intent, Intents } from './intents';
import { GAME_KEYS, type Keys } from './keys';
import { buttonAt as buttonIn } from './reach';
import { TOUCH } from '../tuning';

/** The parts of the frame the inputs need. */
export interface Pad {
  /** The frame itself: bare leather is the only thing around the buttons that passes a touch on to them. */
  root: HTMLElement;
  /** The row of action buttons. */
  actions: HTMLElement;
  /** The play view: a tap on it is a tap for the scene. */
  view?: HTMLElement;
  /** Screen pixels to one design pixel of the frame, as it is laid out now. */
  unit(): number;
}

/**
 * Wires the three on-screen buttons to the intents, and the keyboard to the keys.
 *
 * Touches are tracked per finger, so three fingers can hold three buttons at
 * once, and a thumb can slide from one button to the next without lifting.
 *
 * A button hears a little further than it looks (`TOUCH.reach`): the gaps in the row, the
 * leather beside it and a strip under it press the nearest button, so a thumb that lands a
 * few millimetres off is not a missed kick.
 */
export function bindInputs(intents: Intents, keys: Keys, { root, actions, view, unit }: Pad): void {
  const buttons = Array.from(actions.querySelectorAll<HTMLElement>('[data-intent]'));

  const buttonAt = (x: number, y: number): Intent | undefined => {
    const u = unit();
    return buttonIn(
      x,
      y,
      buttons.map((b) => [b.dataset.intent as Intent, b.getBoundingClientRect()] as const),
      { up: TOUCH.reach.up * u, side: TOUCH.reach.side * u, down: TOUCH.reach.down * u },
    );
  };
  // Only a touch that began on the row, or on the bare leather of the frame, is for the buttons:
  // one that began on the view, a display or the sound, pause and options buttons never is.
  const forButtons = (target: EventTarget | null): boolean => target === root || (target instanceof Node && actions.contains(target));

  // Fingers on a touch screen. Every touch event lists all the fingers that are down, so the
  // buttons are read from that list each time and never from a count of who came and who left:
  // a phone that drops a "finger lifted" event (it happens with several fingers at once) is put
  // right by the very next touch. A finger that began on the row or the leather is followed
  // wherever it goes.
  const touchEvents = 'ontouchstart' in window;
  const fingers = new Fingers(intents, 'touch');
  const readTouches = (e: TouchEvent): void => {
    const down: Array<[number, Intent | undefined]> = [];
    for (const t of Array.from(e.touches)) {
      if (forButtons(t.target)) {
        down.push([t.identifier, buttonAt(t.clientX, t.clientY)]);
      }
    }
    fingers.sync(down);
  };
  if (touchEvents) {
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) {
      window.addEventListener(type, readTouches, { capture: true, passive: true });
    }
  }

  // The mouse, a pen, and touch where the browser has no touch events. A pointer that went down
  // on the button row or the leather is followed until it lifts, wherever it goes.
  const pointers = new Fingers(intents, 'pointer');
  const tracked = new Set<number>();
  const byTouchEvents = (e: PointerEvent): boolean => touchEvents && e.pointerType === 'touch';
  root.addEventListener('pointerdown', (e) => {
    if (!forButtons(e.target)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const button = buttonAt(e.clientX, e.clientY);
    if (button || e.target !== root) e.preventDefault();
    if (byTouchEvents(e)) return;
    tracked.add(e.pointerId);
    pointers.at(e.pointerId, button);
  });
  window.addEventListener('pointermove', (e) => {
    if (tracked.has(e.pointerId)) pointers.at(e.pointerId, buttonAt(e.clientX, e.clientY));
  });
  const end = (e: PointerEvent): void => {
    tracked.delete(e.pointerId);
    pointers.lift(e.pointerId);
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  actions.addEventListener('contextmenu', (e) => e.preventDefault());
  view?.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target instanceof HTMLCanvasElement) intents.tap();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !GAME_KEYS.has(e.code)) return;
    // Enter and the space bar on a button of the page are for that button.
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    e.preventDefault();
    keys.press(e.code);
    lit();
  });
  window.addEventListener('keyup', (e) => {
    keys.release(e.code);
    lit();
  });

  // Nothing stays held when the game is left: another window, another app, a locked phone.
  // A finger still on the glass is remembered, so it does not press again by just staying there.
  const letGo = (): void => {
    pointers.clear();
    tracked.clear();
    intents.releaseAll();
    keys.clear();
    lit();
  };
  window.addEventListener('blur', letGo);
  window.addEventListener('pagehide', letGo);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) letGo();
  });

  // The buttons light up as they are pressed. So do the two that a key stands for: A is yellow's
  // double tap and S is green's.
  const byIntent = new Map(buttons.map((b) => [b.dataset.intent as Intent, b]));
  const KEY_FOR: Readonly<Record<Intent, string[]>> = { run: ['ShiftLeft', 'ShiftRight'], sea: ['KeyA'], stand: ['KeyS'] };
  const lit = (): void => {
    for (const [intent, b] of byIntent) b.classList.toggle('down', intents.isDown(intent) || keys.isDown(...KEY_FOR[intent]));
  };
  intents.onChange(lit);
}
