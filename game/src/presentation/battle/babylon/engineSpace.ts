import { Matrix, Quaternion, Ray, Vector3 } from "@babylonjs/core";
import type { Sight } from "../../space/eye";
import type { Place } from "../../space/matrix";
import type { Quaternion as Turn } from "../../space/quaternion";
import type { Spot } from "../../space/vector3";

/** What a scene reckons with, as the engine takes it. */
export const engineVector = ({ x, y, z }: Spot): Vector3 => new Vector3(x, y, z);
export const engineTurn = ({ x, y, z, w }: Turn): Quaternion => new Quaternion(x, y, z, w);
export const engineMatrix = ({ m }: Place): Matrix => Matrix.FromArray(m);
export const engineRay = ({ origin, direction, reach }: Sight): Ray => new Ray(engineVector(origin), engineVector(direction), reach);
