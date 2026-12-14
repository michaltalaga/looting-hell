import type { Param, Params } from "../../domain/model/abilities";

type ParamType = "number" | "string";

/** Expected parameters: a trailing "?" marks an optional one, such as "string?". */
export type ParamSpec = Readonly<Record<string, ParamType | `${ParamType}?`>>;

/** Lists what is wrong with an effect's parameters, or nothing if they match the spec. */
export function paramProblems(params: Params, spec: ParamSpec): string[] {
  return Object.entries(spec).flatMap(([name, expected]) => {
    const optional = expected.endsWith("?");
    const type = expected.replace("?", "");
    const value: Param | undefined = params[name];
    if (value === undefined) return optional ? [] : [`missing "${name}"`];
    return typeof value === type ? [] : [`"${name}" should be a ${type}`];
  });
}

export function numberParam(params: Params, name: string): number {
  const value = params[name];
  if (typeof value !== "number") throw new Error(`Effect parameter "${name}" must be a number`);
  return value;
}

export function stringParam(params: Params, name: string): string {
  const value = params[name];
  if (typeof value !== "string") throw new Error(`Effect parameter "${name}" must be a string`);
  return value;
}

export function optionalStringParam(params: Params, name: string): string | undefined {
  const value = params[name];
  return typeof value === "string" ? value : undefined;
}
