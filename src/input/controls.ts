import { type Order, STILL } from '../game/man';
import { type Charge, Gestures, type Scene } from './gestures';
import type { Intents } from './intents';
import { DirectControl, type Keys, readPad } from './keys';

export type Device = 'buttons' | 'keys' | 'pad';

/**
 * Whatever is in the player's hands, turned into what Adorninho should do. The last thing
 * touched is the one that is listened to, so nobody has to choose in a menu.
 */
export class Controls {
  readonly gestures = new Gestures();
  private readonly direct = new DirectControl();
  device: Device = 'buttons';
  private scene: Scene = { attacking: false, face: 1 };
  private readonly off: () => void;

  constructor(
    intents: Intents,
    private readonly keys: Keys,
    private readonly pads: () => ReadonlyArray<Gamepad | null>,
  ) {
    this.off = intents.onChange((intent, down) => {
      if (down) {
        this.device = 'buttons';
        this.gestures.press(intent, this.scene);
      } else this.gestures.release(intent);
    });
  }

  get charge(): Charge | undefined {
    return this.device === 'buttons' ? this.gestures.charge : this.direct.charge;
  }

  reset(way: 1 | -1): void {
    this.gestures.reset(way);
    this.direct.reset();
  }

  destroy(): void {
    this.off();
  }

  step(dt: number, scene: Scene): Order {
    this.scene = scene;
    const byButtons = this.gestures.step(dt);
    const pad = readPad(this.pads());
    const stick = this.keys.stick();
    if (stick.x || stick.y || stick.a || stick.s) this.device = 'keys';
    else if (pad && (pad.x || pad.y || pad.a || pad.s)) this.device = 'pad';
    if (this.device === 'buttons') return byButtons;
    if (this.device === 'pad') return pad ? this.direct.step(dt, pad, scene) : STILL;
    return this.direct.step(dt, stick, scene);
  }
}
