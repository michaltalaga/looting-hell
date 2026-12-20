import type { HomeDefinition, HomeState, ImprovementDefinition, ImprovementLevel, SourcedEffect } from "../../domain/model/home";
import type { Refusal } from "../../domain/model/refusal";
import type { HomeRules, RaiseCheck } from "../../domain/rules/homeRules";

/**
 * The default home rules: everything comes from the theme's home description,
 * so a theme whose home fits that description needs no code.
 */
export class DataDrivenHomeRules implements HomeRules {
  private readonly home: HomeDefinition;

  constructor(home: HomeDefinition) {
    this.home = home;
  }

  improvements(): readonly ImprovementDefinition[] {
    return this.home.improvements;
  }

  definition(improvementId: string): ImprovementDefinition | undefined {
    return this.home.improvements.find((improvement) => improvement.id === improvementId);
  }

  level(home: HomeState, improvementId: string): number {
    return home.levels[improvementId] ?? 0;
  }

  check(home: HomeState, improvementId: string): RaiseCheck {
    const definition = this.definition(improvementId);
    if (!definition) return { nextLevel: null, refusals: [{ code: "unknownImprovement", improvementId }] };
    const nextLevel = definition.levels[this.level(home, improvementId)] ?? null;
    if (!nextLevel) return { nextLevel: null, refusals: [{ code: "maxLevel" }] };
    const refusals = [
      ...this.stillBuilding(home, improvementId),
      ...this.missingPrerequisites(home, definition),
      ...this.exclusiveConflicts(home, definition),
      ...this.capacityShortfall(home, definition),
    ];
    return { nextLevel, refusals };
  }

  raise(home: HomeState, improvementId: string): HomeState {
    const check = this.check(home, improvementId);
    if (check.refusals.length > 0) {
      throw new Error(`Can't raise ${improvementId}: ${check.refusals.map((r) => r.code).join(", ")}`);
    }
    const raised = this.withLevel(home, improvementId, this.level(home, improvementId) + 1);
    return this.withWork(raised, improvementId, check.nextLevel?.buildMissions ?? 0);
  }

  lower(home: HomeState, improvementId: string): HomeState {
    return this.withWork(this.withLevel(home, improvementId, Math.max(0, this.level(home, improvementId) - 1)), improvementId, 0);
  }

  isDormant(home: HomeState, improvementId: string): boolean {
    const definition = this.definition(improvementId);
    if (!definition || this.level(home, improvementId) === 0) return false;
    return this.missingPrerequisites(home, definition).length > 0;
  }

  missionsToBuild(home: HomeState, improvementId: string): number {
    return home.building?.[improvementId] ?? 0;
  }

  afterMission(home: HomeState): HomeState {
    return Object.keys(home.building ?? {}).reduce((current, id) => this.withWork(current, id, this.missionsToBuild(current, id) - 1), home);
  }

  improvementUpkeep(home: HomeState, improvementId: string): number {
    return this.currentLevel(home, improvementId)?.upkeep ?? 0;
  }

  upkeep(home: HomeState): number {
    return this.home.improvements.reduce((total, improvement) => total + this.improvementUpkeep(home, improvement.id), 0);
  }

  activeEffects(home: HomeState): readonly SourcedEffect[] {
    return this.home.improvements.flatMap((improvement) =>
      (this.currentLevel(home, improvement.id)?.effects ?? []).map((effect) => ({
        effect,
        improvementId: improvement.id,
      }))
    );
  }

  capacity(home: HomeState): { readonly used: number; readonly budget: number } | null {
    if (!this.home.capacity) return null;
    return { used: this.capacityUsed(home), budget: this.home.capacity.budget };
  }

  /** The level an improvement is working at: the one below a level still being built; undefined if none or dormant. */
  private currentLevel(home: HomeState, improvementId: string): ImprovementLevel | undefined {
    const definition = this.definition(improvementId);
    const level = this.standingLevel(home, improvementId);
    if (!definition || level <= 0 || this.isDormant(home, improvementId)) return undefined;
    return definition.levels[level - 1];
  }

  /** The highest level that stands, leaving out one still being built. */
  private standingLevel(home: HomeState, improvementId: string): number {
    return this.level(home, improvementId) - (this.missionsToBuild(home, improvementId) > 0 ? 1 : 0);
  }

  private withLevel(home: HomeState, improvementId: string, level: number): HomeState {
    const levels = { ...home.levels };
    if (level === 0) delete levels[improvementId];
    else levels[improvementId] = level;
    return { ...home, levels };
  }

  /** The home with so many missions of work left on an improvement; none clears it. */
  private withWork(home: HomeState, improvementId: string, missions: number): HomeState {
    const { [improvementId]: _done, ...others } = home.building ?? {};
    const building = missions > 0 ? { ...others, [improvementId]: missions } : others;
    const { building: _old, ...rest } = home;
    return Object.keys(building).length > 0 ? { ...rest, building } : rest;
  }

  private stillBuilding(home: HomeState, improvementId: string): Refusal[] {
    const missionsLeft = this.missionsToBuild(home, improvementId);
    return missionsLeft > 0 ? [{ code: "underConstruction", improvementId, missionsLeft }] : [];
  }

  private missingPrerequisites(home: HomeState, definition: ImprovementDefinition): Refusal[] {
    return (definition.prerequisites ?? [])
      .filter((prerequisite) => this.standingLevel(home, prerequisite.improvementId) < prerequisite.level)
      .map((prerequisite) => ({
        code: "prerequisite",
        improvementId: prerequisite.improvementId,
        level: prerequisite.level,
      }));
  }

  private exclusiveConflicts(home: HomeState, definition: ImprovementDefinition): Refusal[] {
    const group = definition.exclusiveGroup;
    if (!group) return [];
    const rival = this.home.improvements.find((other) => other.id !== definition.id && other.exclusiveGroup === group && this.level(home, other.id) > 0);
    return rival ? [{ code: "exclusive", groupId: group, takenBy: rival.id }] : [];
  }

  private capacityShortfall(home: HomeState, definition: ImprovementDefinition): Refusal[] {
    if (!this.home.capacity) return [];
    const needed = definition.capacityCost ?? 0;
    const free = this.home.capacity.budget - this.capacityUsed(home);
    return needed > free ? [{ code: "capacity", needed, free }] : [];
  }

  private capacityUsed(home: HomeState): number {
    return this.home.improvements.reduce((used, improvement) => used + this.level(home, improvement.id) * (improvement.capacityCost ?? 0), 0);
  }
}
