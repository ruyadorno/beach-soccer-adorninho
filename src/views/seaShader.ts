import Phaser from 'phaser';
import { VIEW } from '../config';
import { surge } from '../game/sea';
import { SEA } from '../tuning';

/**
 * The sea, as `tools/art/pitch.py` paints it: the wet sand, the foam where the water ends (`seaEdge`),
 * a second crest behind it, and lights on the water. The graphics chip works it out for itself. It was
 * a picture painted here and sent to the chip many times a second, and an iPhone closes a page that
 * keeps sending it pictures (README, "On a phone").
 */
const SOURCE = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;
uniform float uLeft;
uniform float uTop;
uniform float uRest;
uniform float uReach;
uniform float uSurge;
uniform float uBack;
uniform vec3 uTurn;
uniform float uTwinkle;
varying vec2 outTexCoord;

float chance(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031 + uTwinkle * 0.0717);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec4 paint(vec3 colour, float alpha) {
  return vec4(colour / 255.0 * alpha, alpha);
}

void main() {
  float x = floor(outTexCoord.x * uSize.x) + uLeft;
  float y = floor((1.0 - outTexCoord.y) * uSize.y) + uTop;
  float edge = uRest - uSurge + 2.4 * sin(x / 31.0 + uTurn.x) + 1.3 * sin(x / 12.0 - uTurn.y);
  float first = floor(edge + 0.5);
  if (y < first) {
    float wet = floor(uRest - uReach - 1.0 + 2.4 * sin(x / 31.0) + 1.3 * sin(x / 12.0));
    if (y < wet) gl_FragColor = vec4(0.0);
    else if (y < wet + 0.5) gl_FragColor = paint(vec3(232.0, 214.0, 180.0), 0.7);
    else gl_FragColor = paint(vec3(200.0, 156.0, 96.0), 0.55);
    return;
  }
  float next = uRest + 10.0 + 1.6 * sin(x / 25.0 + uTurn.z) - uBack;
  float d = y - edge;
  bool crest = y > first + 5.0 && y >= floor(next) && y < floor(next) + 3.0;
  if (d < 2.2 || (crest && y < next + 1.6)) gl_FragColor = vec4(1.0);
  else if (d > 3.0 && d < 24.0 && chance(vec2(floor(x / 3.0), floor(y / 2.0))) < 0.16 - d * 0.004) gl_FragColor = paint(vec3(226.0, 246.0, 250.0), 0.95);
  else if (crest) gl_FragColor = paint(vec3(120.0, 214.0, 222.0), 1.0);
  else if (d < 7.0) gl_FragColor = paint(vec3(140.0, 232.0, 224.0), 0.72);
  else {
    float q = min(1.0, (d - 7.0) / 16.0);
    gl_FragColor = paint(vec3(44.0 - 24.0 * q, 180.0 - 48.0 * q, 216.0 - 16.0 * q), 0.94);
  }
}
`;

const TOP = 200;
const ROUND = Math.PI * 2;

/** The sea at the bottom of the view. `look` says from where along the pitch, and when. */
export class Sea {
  private left = 0;
  private t = 0;
  readonly quad: Phaser.GameObjects.Shader;

  constructor(scene: Phaser.Scene) {
    const size = [VIEW, VIEW - TOP];
    const setupUniforms = (set: (name: string, value: unknown) => void): void => {
      const { t } = this;
      set('uSize', size);
      set('uTop', TOP);
      set('uRest', SEA.rest);
      set('uReach', SEA.reach);
      set('uLeft', this.left);
      set('uSurge', surge(t));
      set('uBack', ((t / SEA.period) % 1) * 7);
      // Turned back into one round, so that they are as fine late in a match as early in it.
      set('uTurn', [(t * 0.6) % ROUND, (t * 0.9) % ROUND, t % ROUND]);
      set('uTwinkle', Math.floor(t * 3) % 97);
    };
    this.quad = scene.add.shader({ name: 'sea', fragmentSource: SOURCE, setupUniforms } as Phaser.Types.GameObjects.Shader.ShaderQuadConfig, 0, TOP, VIEW, VIEW - TOP).setOrigin(0, 0);
  }

  /** The water moves fifteen times a second, like everything else that is painted. */
  look(cam: number, t: number): void {
    this.left = Math.floor(cam);
    this.t = Math.floor(t * 15) / 15;
  }
}
