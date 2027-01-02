import type Phaser from 'phaser';
import { roomFor } from '../game/room';

let steady = true;
/** The bench turns it off, to see what it is worth. */
export const setSteady = (on: boolean): void => {
  steady = on;
};

/** Makes Phaser send its corners and shapes in a few sizes (`src/game/room.ts`). */
export function steadyBuffers(game: Phaser.Game): void {
  const gl = (game.renderer as Partial<Phaser.Renderer.WebGL.WebGLRenderer>).gl;
  if (!gl) return;
  const send = gl.bufferData.bind(gl) as (type: number, data: ArrayBufferView | ArrayBuffer | number, usage: number) => void;
  const views = new WeakMap<ArrayBufferLike, Map<number, Uint8Array>>();
  const wide = (data: ArrayBufferView): ArrayBufferView => {
    const room = roomFor(data.byteLength, data.buffer.byteLength);
    let sizes = views.get(data.buffer);
    if (!sizes) views.set(data.buffer, (sizes = new Map()));
    let view = sizes.get(room);
    if (!view) sizes.set(room, (view = new Uint8Array(data.buffer, 0, room)));
    return view;
  };
  (gl as { bufferData: typeof send }).bufferData = (type, data, usage) => {
    send(type, steady && usage !== gl.STATIC_DRAW && ArrayBuffer.isView(data) && data.byteOffset === 0 ? wide(data) : data, usage);
  };
}
