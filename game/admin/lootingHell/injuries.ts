import type { InjuryDefinition } from "../../src/domain/rules/ruleset.ts";
import type { Collection } from "../editor/schema.ts";
import { givenModels } from "./givenModels.ts";

/** The id of the lasting injuries' pages. */
export const INJURIES_ID = "injuries";

/** The injuries of the rules that stay with a fighter for good, and so are to be seen on them: a page each, to look at what each leaves (`INJURY_MARKS` in the game). */
export const lastingInjuries = (injuries: readonly InjuryDefinition[]): Collection => givenModels({ id: INJURIES_ID, label: "Lasting injuries", itemLabel: "lasting injury", given: injuries.filter(({ outcome }) => outcome.kind === "lasting").map(({ id, name }) => ({ id, name })) });
