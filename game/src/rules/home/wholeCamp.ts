import type { GrowthRules } from "../../domain/rules/growthRules";

/** A camp that stands whole from its first day, with everybody in it: all there is to it may be built at once. */
export const WHOLE_CAMP: GrowthRules = {
  arrivals: [],
  sites: 1,
  firstDay: (home) => home,
  growthOf: () => null,
  afterMission: () => ({ newcomer: null, site: null }),
  hasCemetery: () => true,
  newcomerFor: () => undefined,
  inNeed: () => [],
  barTo: () => null,
  isAbout: () => true,
};
