import type { InjuryMark } from "../../domain/model/look";
import type { FighterFigure } from "./fighterFigure";

/** Each figure's injured versions, by the injuries they show: made once, as what is worked out for a figure is kept by the figure. */
const versions = new WeakMap<FighterFigure, Map<string, FighterFigure>>();

/** The figure with these lasting injuries showing for good, those that its model has a mark for; itself where none does. */
export function injured<Drawn extends FighterFigure>(figure: Drawn, lastingInjuries: readonly string[] = []): Drawn {
  const { marks = {} } = figure;
  const showing = Object.keys(marks).filter((id) => lastingInjuries.includes(id));
  if (showing.length === 0) return figure;
  const known = versions.get(figure) ?? new Map<string, FighterFigure>();
  versions.set(figure, known);
  const key = showing.join(" ");
  const version = (known.get(key) as Drawn | undefined) ?? marked(figure, showing, showing.flatMap((id) => marks[id] ?? []));
  known.set(key, version);
  return version;
}

/** The meshes of a figure's model that are drawn only once it is injured. */
export const injuryMeshes = ({ marks = {} }: FighterFigure): ReadonlySet<string> => new Set(Object.values(marks).flatMap(({ adds }) => adds));

function marked<Drawn extends FighterFigure>(figure: Drawn, injuries: readonly string[], marks: readonly InjuryMark[]): Drawn {
  const dropped = new Set(marks.flatMap(({ drops = [] }) => drops));
  return {
    ...figure,
    injuries,
    show: [...figure.show.filter((mesh) => !dropped.has(mesh)), ...marks.flatMap(({ adds }) => adds)],
    lostEyes: marks.flatMap(({ lostEye }) => lostEye ?? []),
  };
}
