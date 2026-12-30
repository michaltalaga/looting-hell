import type { BattlefieldContent } from "../../domain/model/battlefield";

/**
 * Lists every broken reference in a battlefield's content: terrains naming props, layouts or ways
 * of placing that don't exist, props whose line begins with one that doesn't, houses with parts that don't, and counts that can't be. The composition root refuses to start with any.
 */
export function battlefieldProblems(content: BattlefieldContent, layouts: ReadonlySet<string>, placements: ReadonlySet<string>): string[] {
  const props = new Set(content.props.map((prop) => prop.id));
  const starts = content.props.flatMap(({ id, lineStart }) => (!lineStart || props.has(lineStart) ? [] : [`prop ${id}: its line begins with an unknown prop "${lineStart}"`]));
  const houses = content.props.flatMap(({ id, house }) => (house ? [house.top, house.door, ...(house.storeys ?? []).map(({ prop }) => prop)] : []).filter((part) => !props.has(part)).map((part) => `prop ${id}: a part of it is an unknown prop "${part}"`));
  const terrains = content.terrains.flatMap((terrain) => {
    const where = `terrain ${terrain.id}`;
    return [
      ...(layouts.has(terrain.layout) ? [] : [`${where}: unknown layout "${terrain.layout}"`]),
      ...(terrain.fixed?.landmarks ?? []).filter(({ prop }) => !props.has(prop)).map(({ prop }) => `${where}: unknown prop "${prop}" always stands there`),
      ...(terrain.fixed?.watches.length === 0 ? [`${where}: no way to set its guards out`] : []),
      ...[...(terrain.fixed?.patches ?? []).flatMap((patch) => patch.props), ...terrain.props].flatMap((rule) => [
        ...(props.has(rule.prop) ? [] : [`${where}: unknown prop "${rule.prop}"`]),
        ...(placements.has(rule.place) ? [] : [`${where}: unknown way of placing "${rule.place}"`]),
        ...(rule.count.min >= 0 && rule.count.max >= rule.count.min ? [] : [`${where}: prop "${rule.prop}" has a count from ${rule.count.min} to ${rule.count.max}`]),
      ]),
    ];
  });
  return [...starts, ...houses, ...terrains];
}
