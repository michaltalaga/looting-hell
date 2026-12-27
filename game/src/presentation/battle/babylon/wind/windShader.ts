import { WIND } from "./looseCloth";

/** How fast gusts cross the land, in metres a second, and the way they go (x and z): one flag flares up after another. */
const GUSTS = { pace: 7, way: [0.8, 0.6] } as const;
/** How a flag on a pole flies: how far a wave throws it to a side for each metre from the pole, near it, and the distance over which that levels off; how close its waves follow each other, in radians a metre, and how fast they run, in radians a second; how far it swings round the pole, and how far it droops between gusts, in radians. */
const STREAM = { throws: 0.2, levels: 1.1, close: 7, fast: 9, swings: 0.3, droops: 0.45 } as const;
/** How cloth that hangs moves: how far a gust lifts it off what it hangs on for each metre down, near its top, and the distance over which that levels off; the ripple that runs down it, in metres at most, and over what distance it grows; how close and how fast that runs; how far it sways sideways, of how far it is lifted; and how far off it always stays then, in metres, or its folds would let what is behind them through as they sway. */
const HANG = { lifts: 0.3, levels: 2.5, ripple: 0.1, grows: 0.5, close: 4.5, fast: 5, sideways: 0.65, clear: 0.04 } as const;

const number = (value: number): string => value.toFixed(4);

/**
 * Defines `blow`, which moves a corner of loose cloth and turns the way it faces, both on its model's own axes. `cloth` is
 * what the corner carries (`WIND`), `place` where its model stands in the world, and `seconds` a clock.
 * What hangs is only ever lifted off what it hangs on, never pushed into it.
 */
const BLOW_GLSL = `
float gustAt(vec2 place, float seconds) {
  float t = seconds - dot(place, vec2(${GUSTS.way.map(number).join(", ")})) / ${number(GUSTS.pace)};
  return clamp(0.55 + 0.3 * sin(t * 0.83) + 0.25 * sin(t * 1.91 + 1.3), 0.0, 1.0);
}
void blow(inout vec3 at, inout vec3 normal, vec4 cloth, vec2 place, float seconds) {
  float far = abs(cloth.z);
  if (far == 0.0) return;
  vec3 way = vec3(cloth.x, 0.0, cloth.y), across = vec3(-cloth.y, 0.0, cloth.x);
  float gust = gustAt(place, seconds);
  if (cloth.z > 0.0) {
    float strength = ${number(STREAM.throws)} * (0.45 + 0.55 * gust), level = 1.0 + far / ${number(STREAM.levels)};
    float wave = far * ${number(STREAM.close)} - seconds * ${number(STREAM.fast)} + cloth.w + at.y * 1.6;
    float swing = ${number(STREAM.swings)} * sin(seconds * 0.9 + cloth.w * 3.0);
    float droop = ${number(STREAM.droops)} * (1.0 - gust) * (1.0 - gust) + 0.05 * sin(seconds * 3.7 + cloth.w);
    float throwing = strength * far / level;
    float slope = strength * sin(wave) / (level * level) + throwing * ${number(STREAM.close)} * cos(wave) + swing;
    // Cloth thrown into waves reaches less far.
    float drawnIn = 0.25 * pow(throwing * ${number(STREAM.close)}, 2.0) + 1.0 - cos(droop);
    at += across * (throwing * sin(wave) + swing * far) - way * far * drawnIn;
    at.y -= far * sin(droop) - 0.05 * far * sin(wave * 0.7 + 1.0);
    normal -= way * dot(normal, across) * slope;
  } else {
    float level = 1.0 + far / ${number(HANG.levels)}, grown = far / (far + ${number(HANG.grows)});
    float lifting = ${number(HANG.lifts)} * gust * gust;
    float wave = far * ${number(HANG.close)} - seconds * ${number(HANG.fast)} + cloth.w + dot(at, across) * 3.0;
    float ripple = ${number(HANG.ripple)} * (0.35 + 0.65 * gust) * grown * 0.5;
    float off = lifting * far / level + ripple * (1.0 + sin(wave)) + ${number(HANG.clear)} * grown;
    float aside = ${number(HANG.sideways)} * ${number(HANG.lifts)} * gust * far / level * sin(seconds * 1.3 + cloth.w);
    float slope = lifting / (level * level) + ripple * ${number(HANG.close)} * cos(wave);
    at += way * off + across * aside;
    at.y += (off * off + aside * aside) / (2.0 * far);
    normal.y += dot(normal, way) * slope;
  }
}`;

/** For a vertex shader: the numbers each corner carries for the wind, and `blow`. */
export const WIND_GLSL = `
attribute vec4 ${WIND};
${BLOW_GLSL}`;
