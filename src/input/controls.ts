import type { Order } from '../game/man';
import type { Intents } from './intents';
import { type Charge, DirectControl, type Keys, type Scene, type Stick, readPad } from './keys';
import type { Thumb } from './thumb';

export type Device = 'buttons' | 'keys' | 'pad';

/**
 * Whatever is in the player's hands, turned into what Adorninho should do. The last thing
 * touched is the one that is listened to, so nobody has to choose in a menu.
 */
export class Controls {
  private readonly direct = new DirectControl();
  device: Device = 'buttons';

  constructor(
    private readonly thumb: Thumb,
    private readonly intents: Intents,
    private readonly keys: Keys,
    private readonly pads: () => ReadonlyArray<Gamepad | null>,
  ) {}

  get charge(): Charge | undefined {
    return this.direct.charge;
  }

  reset(): void {
    this.direct.reset();
  }

  step(dt: number, scene: Scene): Order {
    return this.direct.step(dt, this.read(), scene);
  }

  /** The stick and the two buttons as they are now, whatever they are on. */
  read(): Stick {
    const { thumb, intents } = this;
    const on = thumb.on;
    // A tap that came and went between two frames is still a tap.
    const buttons: Stick = {
      x: on ? thumb.x : 0,
      y: on ? thumb.y : 0,
      a: [intents.isDown('pass'), intents.takePress('pass')].some(Boolean),
      s: [intents.isDown('shoot'), intents.takePress('shoot')].some(Boolean),
      sprint: thumb.rim,
    };
    const all: Readonly<Record<Device, Stick | undefined>> = { buttons, keys: this.keys.stick(), pad: readPad(this.pads()) };
    const used = (d: Device): boolean => {
      const s = all[d];
      return s !== undefined && (s.x !== 0 || s.y !== 0 || s.a || s.s);
    };
    if (!used(this.device)) this.device = (['buttons', 'keys', 'pad'] as const).find(used) ?? this.device;
    return all[this.device] ?? { x: 0, y: 0, a: false, s: false, sprint: false };
  }
}
