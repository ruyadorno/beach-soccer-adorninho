/** What the joystick is made of, inside its button. */
const way = (turn: number): string => `<path transform="rotate(${turn})" d="M-9 -40 L0 -49 L9 -40"/>`;
export const STICK_PARTS = `<span class="ring"></span><span class="well"></span><span class="glow"></span><svg class="ways" viewBox="-60 -60 120 120" aria-hidden="true">${[0, 90, 180, 270].map(way).join('')}</svg><span class="shaft"></span><span class="knob"></span>`;

/** How far the ball and its shaft go, as a share of the button's shorter side. */
const KNOB = 0.2;
const SHAFT = 0.08;
/** Milliseconds it takes for most of the way: after the thumb, and back to the middle. */
const AFTER = 14;
const BACK = 32;

/**
 * The joystick as it is seen. The ball and the shaft are two pictures the phone makes once, and from
 * then on they are only moved, once a frame. They used to have a CSS transition, which a thumb begins
 * anew at every move: an iPhone makes a picture for each of those.
 */
export class StickView {
  private readonly knob: HTMLElement;
  private readonly shaft: HTMLElement;
  private x = 0;
  private y = 0;
  private toX = 0;
  private toY = 0;
  private held = false;
  private size = 0;
  private at?: number;

  constructor(private readonly root: HTMLElement) {
    this.knob = root.querySelector('.knob') as HTMLElement;
    this.shaft = root.querySelector('.shaft') as HTMLElement;
    new ResizeObserver(() => {
      this.size = Math.min(root.clientWidth, root.clientHeight);
      this.place();
    }).observe(root);
  }

  /** Pushed this far, from -1 to 1 each way. */
  push(x: number, y: number, held: boolean, rim: boolean): void {
    this.toX = x;
    this.toY = y;
    this.held = held;
    this.root.classList.toggle('rim', rim);
    if (this.at !== undefined || (x === this.x && y === this.y)) return;
    this.at = performance.now();
    requestAnimationFrame(this.turn);
  }

  private readonly turn = (now: number): void => {
    const part = 1 - Math.exp(-Math.max(0, Math.min(50, now - this.at!)) / (this.held ? AFTER : BACK));
    this.at = now;
    this.x += (this.toX - this.x) * part;
    this.y += (this.toY - this.y) * part;
    if (Math.hypot(this.toX - this.x, this.toY - this.y) < 0.004) {
      this.x = this.toX;
      this.y = this.toY;
      this.at = undefined;
    } else requestAnimationFrame(this.turn);
    this.place();
  };

  private place(): void {
    const to = (far: number): string => `translate3d(-50%, -50%, 0) translate3d(${(this.x * far * this.size).toFixed(2)}px, ${(this.y * far * this.size).toFixed(2)}px, 0)`;
    this.knob.style.transform = to(KNOB);
    this.shaft.style.transform = to(SHAFT);
  }
}
