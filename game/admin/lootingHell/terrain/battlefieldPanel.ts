import type { EmptyBattlefield } from "../../../src/composition/composeBattlefield.ts";
import type { PropDefinition, TerrainType } from "../../../src/domain/model/battlefield.ts";
import type { EngineFactory } from "../../../src/presentation/battle/babylon/battleStage.ts";
import type { BoardLook } from "../../../src/presentation/battle/boardLook.ts";
import type { OpeningSight } from "../../../src/presentation/battle/boardSight.ts";
import type { ModelUrl } from "../../../src/presentation/battle/modelCatalogue.ts";
import { openingOnWhole } from "../../../src/presentation/battle/tactics/openingView.ts";
import { idOf } from "../../editor/json.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import { versionSwitch } from "../../stage/versions.ts";
import type { Version, VersionChoice } from "../../stage/versions.ts";
import { BattlefieldView } from "./battlefieldView.ts";
import { TERRAINS } from "./terrains.ts";

/** How long the panel waits after an edit before it makes the battlefield anew, so typing doesn't make one at every key. */
const SETTLE_MS = 150;
const FIRST = 1;

/** What the panel is given by the composition root. */
export interface BattlefieldSources {
  readonly makeEngine: EngineFactory;
  /** Makes a battlefield as the game does, or says what is wrong with its kind: the same number gives the same dice. */
  readonly make: (terrain: TerrainType, props: readonly PropDefinition[], number: number) => EmptyBattlefield | { readonly problems: readonly string[] };
  /** How battlefields are drawn in full quality and as pixel art, with the models found where the editor keeps them. */
  readonly looks: (modelUrl: ModelUrl, opening: OpeningSight) => Readonly<Record<Version, BoardLook>>;
  /** Which of the two is shown, chosen for every 3D view at once. */
  readonly versions: VersionChoice;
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
  const { versions } = sources;
  const looks = sources.looks((collection, id) => record.madeFileUrl(collection, id), openingOnWhole(() => view.aspect));
  const picker = versionSwitch(host.ownerDocument, versions);
  const view = new BattlefieldView(host, sources.makeEngine, looks[versions.current], { next: () => turnTo(number + 1), back: () => turnTo(number - 1) }, picker.element);
  const draw = () => {
    const content = record.content();
    // The editor's records are the theme's own data files, so they have the theme's shapes.
    const terrain = content.get(TERRAINS.id)?.find((candidate) => idOf(candidate) === record.recordId) as unknown as TerrainType | undefined;
    const props = (content.get("props") ?? []) as unknown as readonly PropDefinition[];
    if (!terrain) return;
    const used = props.filter((prop) => terrain.props.some((rule) => rule.prop === prop.id));
    // Every prop's model counts, as a look may draw another one in a prop's place, such as its grim one.
    const from = JSON.stringify([number, terrain, used, props.map((prop) => record.madeFileUrl("props", prop.id))]);
    if (from === made) return;
    const field = sources.make(terrain, props, number);
    // A kind with something wrong, which the editor says, keeps showing what it last could be.
    if ("problems" in field) return;
    made = from;
    view.show(field, number);
  };
  draw();
  const stopVersions = versions.onChange(() => view.wear(looks[versions.current]));
  const stopEdits = record.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, SETTLE_MS);
  });
  return () => {
    clearTimeout(timer);
    stopEdits();
    stopVersions();
    picker.stop();
    view.dispose();
  };
}
