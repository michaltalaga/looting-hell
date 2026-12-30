import type { EmptyBattlefield } from "../../../src/composition/composeBattlefield.ts";
import type { FieldSize, PropDefinition, TerrainType } from "../../../src/domain/model/battlefield.ts";
import { propsNamedBy } from "../../../src/domain/model/battlefield.ts";
import type { BoardLook } from "../../../src/presentation/battle/boardLook.ts";
import type { OpeningSight } from "../../../src/presentation/battle/boardSight.ts";
import type { ModelUrl } from "../../../src/presentation/battle/modelCatalogue.ts";
import { openingOnWhole } from "../../../src/presentation/battle/tactics/openingView.ts";
import type { EngineCanvasMaker } from "../../../src/presentation/engine/engineCanvas.ts";
import { idOf } from "../../editor/json.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import { PickOne } from "../../stage/pickOne.ts";
import type { Version, Versions } from "../../stage/versions.ts";
import { VersionSwitch } from "../../stage/versions.ts";
import { BattlefieldView } from "./battlefieldView.ts";
import { TERRAINS } from "./terrains.ts";

/** How long the panel waits after an edit before it makes the battlefield anew, so typing doesn't make one at every key. */
const SETTLE_MS = 150;
const FIRST = 1;
/** A battlefield in its kind's own size: what a mission that names no size is fought on. */
const OWN_SIZE = { label: "Small", size: undefined };

/** What the panel is given by the composition root. */
export interface BattlefieldSources {
  readonly drawOn: EngineCanvasMaker;
  /** The sizes a mission may ask for besides a kind's own. */
  readonly sizes: readonly FieldSize[];
  /** Makes a battlefield as the game does, in this size or its kind's own, or says what is wrong with its kind: the same number gives the same dice. */
  readonly make: (terrain: TerrainType, props: readonly PropDefinition[], number: number, size?: FieldSize) => EmptyBattlefield | { readonly problems: readonly string[] };
  /** How battlefields are drawn in each version, with the models found where the editor keeps them. */
  readonly looks: (modelUrl: ModelUrl, opening: OpeningSight) => (version: Version) => BoardLook;
  /** The versions a battlefield is shown in. */
  readonly versions: Versions;
}

/**
 * A battlefield of the kind being edited, made and drawn as the game does it, big beside the fields. Battlefields are
 * numbered, and each number is one roll of the dice: an edit shows the same battlefield changed, and the next number another one.
 */
export function battlefieldPanel(sources: BattlefieldSources): RecordPanel {
  return { collection: TERRAINS.id, large: true, mount: (host, view) => mountBattlefield(host, view, sources) };
}

function mountBattlefield(host: HTMLElement, record: PanelView, sources: BattlefieldSources): () => void {
  let number = FIRST;
  let made = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const turnTo = (next: number) => {
    number = next;
    draw();
  };
  const lookOf = sources.looks((collection, id) => record.madeFileUrl(collection, id), openingOnWhole(() => view.aspect));
  const picker = new VersionSwitch(host.ownerDocument, sources.versions, () => view.wear(lookOf(picker.current)));
  const sizes = new PickOne<{ readonly label: string; readonly size: FieldSize | undefined }>(host.ownerDocument, [OWN_SIZE, ...sources.sizes.map((size) => ({ label: size.name, size }))], () => draw());
  const view = new BattlefieldView(host, sources.drawOn, lookOf(picker.current), { next: () => turnTo(number + 1), back: () => turnTo(number - 1) }, { sizes: sizes.element, versions: picker.element });
  const draw = () => {
    const content = record.content();
    // The editor's records are the theme's own data files, so they have the theme's shapes.
    const terrain = content.get(TERRAINS.id)?.find((candidate) => idOf(candidate) === record.recordId) as unknown as TerrainType | undefined;
    const props = (content.get("props") ?? []) as unknown as readonly PropDefinition[];
    if (!terrain) return;
    const named = new Set(propsNamedBy(terrain));
    const laid = props.filter(({ id }) => named.has(id));
    const used = [...laid, ...props.filter((prop) => laid.some(({ lineStart }) => lineStart === prop.id))];
    // Every prop's model counts, as a look may draw another one in a prop's place, such as its grim one.
    const { size } = sizes.current;
    const from = JSON.stringify([number, size, terrain, used, props.map((prop) => record.madeFileUrl("props", prop.id))]);
    if (from === made) return;
    const field = sources.make(terrain, props, number, size);
    // A kind with something wrong, which the editor says, keeps showing what it last could be.
    if ("problems" in field) return;
    made = from;
    view.show(field, number);
  };
  draw();
  const stopEdits = record.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, SETTLE_MS);
  });
  return () => {
    clearTimeout(timer);
    stopEdits();
    view.dispose();
  };
}
