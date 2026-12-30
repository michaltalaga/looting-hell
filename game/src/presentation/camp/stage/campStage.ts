import { Speech } from "../../speech/speech";
import type { CampEngine, CampPlace, Ringed } from "../campEngine";
import { campPlaceOf } from "../campEngine";
import type { CampListener } from "../campMoments";
import { buildingOf } from "../campScene";
import type { CampSceneModel, CampTarget, SceneBuilding } from "../campScene";
import { CampBearers } from "../components/bearers";
import { thingsWithComponents, villagersWithComponents } from "../components/bearersInCamp";
import { borneAs } from "../onFoot/bearing";
import { Goings } from "../onFoot/goings";
import type { BroughtHome } from "../onFoot/home/broughtHome";
import { broughtHome } from "../onFoot/home/broughtHome";
import { WalkHome } from "../onFoot/home/walkHome";
import { theStream } from "../onFoot/inTheWay";
import { Rounds } from "../onFoot/rounds";
import { CampBand } from "../people/campBand";
import { BuildingSites } from "../raising/buildingSites";
import { OpenGraves } from "../raising/openGraves";
import type { Strike } from "../raising/strike";
import { arrangeBand } from "../road/arrangeBand";
import { arrangeOthers, arrangeVillagers } from "../road/arrangeVillagers";
import type { CampLook } from "../road/campLook";
import { layCemetery } from "../road/cemetery";
import type { Doing } from "../road/gathering";
import { missionBoardOf } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import type { TallThing } from "../road/headroom";
import { headroomOver } from "../road/headroom";
import { groundBy, groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import type { Curtained } from "../view/curtain";
import { Onlooker } from "../view/onlooker";
import type { PicturePart } from "../view/roadCamera";
import { RoadCamera } from "../view/roadCamera";
import { Buildings } from "./buildings";
import { CampFigures } from "./campFigures";
import { CampModels } from "./campModels";
import { CampPaths } from "./campPaths";
import type { GravePlace } from "./cemetery";
import { Cemetery } from "./cemetery";
import { Furnishings } from "./furnishings";
import { HelpersThere } from "./helpersThere";
import { MissionSheets } from "./missionSheets";
import { Notices } from "./notices";
import { Outlines } from "./outlines";
import type { PersonsPlace } from "./people";
import { People } from "./people";
import { PlacesToVisit, planksOf, visitedAs } from "./placesToVisit";
import { Relics } from "./relics";
import { Returns } from "./returns";
import { shovelFor, Shovels } from "./shovels";
import { ThingRooms } from "./thingRooms";
import { ThingsInUse } from "./thingsInUse";

/** Where everybody is bound, by their ids: where they belong, whether or not they are there yet. */
export type Bound = ReadonlyMap<string, GroundPoint>;

/** Told what goes on in a camp. */
export interface StageListener {
  /** Something else stands there now. */
  readonly changed: () => void;
  /** Work on a building has come to its end: people take up their places at it. */
  readonly rested: () => void;
  readonly hear: CampListener;
  /** The part of the picture that nothing is laid over now. */
  readonly clear: () => PicturePart;
  /** Whether the player would rather see nothing move that needn't. */
  readonly still: () => boolean;
}

/** What is set down by hand, hung up or lit raises no dust; whatever falls does. */
const DUSTY: ReadonlySet<Strike["way"]> = new Set(["rise", "stand", "lower"]);
const raisesDust = ({ way, direction }: Strike) => (direction === "up" ? DUSTY.has(way) : way !== "kindle");

/**
 * A camp laid out one way, put together from what each knows one thing about it: what stands there whatever happens
 * (`Furnishings`), the `Buildings` and the `Relics` in them, the `Cemetery`, who comes home from a battle (`Returns`), how everybody is at this
 * moment (`People`), and the viewer. How all that looks is up to what draws it.
 */
export class CampStage implements Curtained {
  readonly plan: RoadPlan;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly sites: BuildingSites;
  readonly band: CampBand;
  /** The missions' sheets, on the board where the band gathers; null where there is none. */
  readonly sheets: MissionSheets | null;
  /** What the pointer meets here. */
  readonly outlines: Outlines;
  /** What people here say. */
  readonly speech = new Speech();
  private readonly engine: CampEngine;
  private readonly look: CampLook;
  private readonly whereabouts: Whereabouts;
  private readonly hear: CampListener;
  private readonly still: () => boolean;
  /** Takes the viewer up to a building or the missions' board, and back. */
  readonly onlooker: Onlooker;
  /** Who and what has components here, for the systems that look for them. */
  readonly bearers = new CampBearers();
  private readonly furnishings: Furnishings;
  private readonly notices: Notices;
  private readonly buildings: Buildings;
  readonly relics: Relics;
  private readonly shovels: Shovels;
  private readonly cemetery: Cemetery;
  private readonly dug: OpenGraves;
  private readonly figures: CampFigures;
  private readonly helpers: HelpersThere;
  private readonly goings: Goings;
  private readonly homecoming: BroughtHome["homecoming"];
  private readonly sickbeds: BroughtHome["sickbeds"];
  private readonly walkHome: WalkHome;
  private readonly rounds: Rounds;
  private readonly returns: Returns;
  private readonly people: People;
  private readonly inUse: ThingsInUse;
  private readonly paths: CampPaths;
  /** The villager the player is talking to. */
  private spokenTo: string | null = null;
  private isPeopled = false;
  /** The drolleries to be seen now, by id. */
  private drolleries: readonly string[] = [];
  /** Whether what stands still has changed since it was last looked at. */
  private stale = true;
  /** What the viewer goes over, not through. */
  private tall: readonly TallThing[] = [];

  /** `drawn`: sets up what draws a camp in a place. */
  constructor(drawn: (place: CampPlace) => CampEngine, plan: RoadPlan, look: CampLook, whereabouts: Whereabouts, { changed, rested, hear, clear, still }: StageListener) {
    this.plan = plan;
    this.look = look;
    this.whereabouts = whereabouts;
    this.hear = hear;
    this.still = still;
    this.camera = new RoadCamera(plan, whereabouts, (at) => headroomOver(this.tall, at));
    const engine = this.engine = drawn(campPlaceOf(plan, look.gathering.lamp, () => this.camera.eye));
    const restood = () => {
      this.stale = true;
      changed();
    };
    const models = this.models = new CampModels(engine.things, restood, (at) => groundBy(plan, at));
    this.sites = this.sitesFor(rested);
    const board = missionBoardOf(look.gathering);
    this.onlooker = new Onlooker(this.camera, new PlacesToVisit(this.sites, board ? planksOf(board, groundUnderfoot(plan, board)) : []), whereabouts, clear);
    this.band = new CampBand(engine.figures, borneAs(look));
    this.figures = new CampFigures(look);
    this.helpers = new HelpersThere(look, this.figures);
    this.paths = this.pathsHere();
    this.goings = new Goings(this.paths.onFoot(() => this.homecoming.rooms));
    const { homecoming, burials, sickbeds } = broughtHome(this.paths.withStretchers(this.goings, this.helpers, () => this.walkHome.isGathering));
    this.homecoming = homecoming;
    this.sickbeds = sickbeds;
    this.rounds = new Rounds(this.goings, whereabouts.rounds, whereabouts.chance, (id) => burials.isBurying && this.helpers.isNeededAtFunerals(id));
    this.walkHome = new WalkHome(this.paths.homeOnFoot(this.goings, homecoming, burials, (lootId) => this.relics.windowOf(lootId)));
    this.returns = new Returns({ look, walkHome: this.walkHome, figures: this.figures, goings: this.goings, homecoming, whereabouts, still });
    this.people = new People(plan, this.figures, this.goings, homecoming, burials);
    this.dug = new OpenGraves(models, look.cemetery, { strike: (strike) => this.strike(strike), stir: () => engine.stir(), filled: rested });
    this.furnishings = new Furnishings(models, plan, look);
    this.notices = new Notices(models, plan, look);
    this.buildings = new Buildings(models, plan, look, this.sites);
    this.relics = new Relics(models, plan, look, this.buildings);
    this.shovels = new Shovels({ models, plan, look, buildings: this.buildings, relics: this.relics });
    this.cemetery = new Cemetery(models, plan, look, this.dug, burials);
    this.inUse = new ThingsInUse(models, plan, look, whereabouts.chance);
    this.sheets = board ? new MissionSheets(engine.things, board, groundUnderfoot(plan, board), restood) : null;
    this.outlines = new Outlines({ things: engine.things, camera: this.camera, models, sites: this.sites, band: this.band, furnishings: this.furnishings, notices: this.notices, cemetery: this.cemetery });
    this.furnishings.putDown(look);
    this.cemetery.putMarkersReady(look.cemeteryLife);
  }

  get loading(): boolean {
    return this.models.loading || this.band.loading;
  }

  isReady(): boolean {
    return this.engine.isReady();
  }

  /** Puts every building on its plot as it is now, those that changed built or torn down for the player to see. */
  build(buildings: readonly SceneBuilding[]): void {
    this.buildings.build(buildings);
  }

  /** Whether a thing lights up once it is picked or pointed at. Not a building while it is put up, as the light would lie on the air where the rest of it is to be, nor while the viewer takes in what has been. */
  lightsUp(target: CampTarget): boolean {
    const building = buildingOf(target);
    return building === null || (this.sites.isWhole(building) && !this.onlooker.isWatching);
  }

  /** Whether the viewer has come up to a thing that the player picked. */
  isVisited(target: CampTarget): boolean {
    const { visited } = this.onlooker;
    return visited !== null && visitedAs(target) === visited;
  }

  /**
   * Finds everyone something to do, those who have it already the same, and says where. They go there on foot if the
   * player looks on, and are there at once otherwise, as they are when the camp is first peopled. But whoever has been in
   * a battle since the player saw them last comes home from it.
   */
  settle(model: CampSceneModel, isLookedAt: boolean): Bound {
    const { look, whereabouts, goings, returns } = this;
    this.furnishings.settle(model.drolleries);
    this.drolleries = model.drolleries;
    this.relics.settle(model.buildings);
    this.notices.settle(model.notices.map(({ id }) => id));
    const lively = this.buildings.lively(model.buildings);
    const band = whereabouts.band = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively, whereabouts.band);
    const there = { buildings: lively, cemetery: layCemetery(model.dead.length), drolleries: model.drolleries };
    const residents = arrangeVillagers(look, { ...there, bedsides: band.bedsides });
    this.bearers.settle([...thingsWithComponents(look, there), ...villagersWithComponents(look, residents.map(({ id }) => id), (id) => this.people.stanceOf(id))]);
    this.helpers.settle([...band.fighters, ...residents]);
    this.figures.dress(model, residents);
    this.cemetery.settle(model.dead);
    this.spokenTo = model.selected?.kind === "villager" ? model.selected.id : null;
    const isInCamp = isLookedAt && this.isPeopled && !this.still();
    if (!isInCamp) { for (const home of [this.homecoming, this.walkHome]) home.end(); }
    const settled = { model, band, isInCamp };
    const were = isInCamp ? returns.lendingAHand : [];
    const others = returns.callOthers(settled, residents, were);
    const villagers = [...residents, ...arrangeOthers(others)];
    const places = this.rounds.settle({ ...band, villagers });
    goings.settle(places, isInCamp ? look.gathering.hire : null);
    for (const id of others) if (!were.includes(id)) goings.putInPlace(id);
    this.isPeopled = true;
    returns.bringHome(settled, villagers);
    this.handOverRelic();
    this.stand();
    return new Map([...places.fighters, ...places.villagers].map(({ id, x, z }) => [id, { x, z }]));
  }

  /** What a villager can be asked to do: nothing of whoever digs the graves, as those stay. */
  thingsToDo(id: string): readonly Doing[] {
    return id === this.helpers.gravedigger ? [] : this.rounds.thingsToDo(id);
  }

  /** Has a villager go and do that at once, or everything they do; says whether they are free to. */
  ask(id: string, what: Doing | "everything"): boolean {
    return this.rounds.ask(id, what);
  }

  /** Where everybody is now, and how much of the picture they take there. */
  get places(): readonly PersonsPlace[] {
    return this.people.places;
  }

  /** The same of those who moved in the last update. */
  get walkers(): readonly PersonsPlace[] {
    return this.people.walkers;
  }

  /** Buries the dead, and says where each lies. */
  bury(): readonly GravePlace[] {
    const graves = this.cemetery.bury();
    this.camera.reachLeft(this.cemetery.reachesLeft);
    return graves;
  }

  /** Whether somebody is on their way home, carried. */
  isCarried(id: string): boolean {
    return this.homecoming.isCarried(id);
  }

  /** Draws a ring round what is picked, and no other. */
  ring(picked: Ringed | null): void {
    this.engine.ring(picked);
  }

  /** Moves everything on by so many seconds; says whether the viewer moved. `seen`: whether the player sees it, as building waits for that. */
  update(seconds: number, aspect: number, seen: boolean): boolean {
    if (seen) this.returns.areSeen();
    this.speech.pass(seen ? seconds : 0);
    const moved = this.camera.update(seconds, aspect);
    this.sites.update(seen ? seconds : 0);
    this.onlooker.update(seconds);
    this.measure();
    this.goOnHome(seconds, seen);
    if (seen && !this.still()) this.rounds.pass(seconds, this.spokenTo);
    // On their way in only once the player sees it: how long a camp takes to load is no time to walk home by.
    this.goings.pass(seen ? seconds : 0);
    if (this.people.lookWhoMoves()) this.stand();
    this.band.update(seconds, !seen);
    this.moveEarth();
    // Once for everything that came since the last frame: while the camp loads, that is many things.
    if (this.stale) {
      this.relics.put();
      this.shovels.put();
      this.tall = [...this.furnishings.tall, ...this.notices.tall, ...this.buildings.tall];
      this.camera.stand();
    }
    this.stale = false;
    this.engine.update(seconds);
    return moved;
  }

  draw(): void {
    this.engine.draw(this.band.poses);
  }

  /** Measures one more of the things there. Those on their way go round whatever has come to stand there, such as a building that goes up. */
  private measure(): void {
    const newlyTaken = this.paths.measure();
    if (newlyTaken) this.goings.standsInTheWay(newlyTaken);
  }

  /** Has those who are brought home, and the graves dug for them, go on by so many seconds. The player isn't kept from the camp for them: what they take is made ready once it is seen. */
  private goOnHome(seconds: number, seen: boolean): void {
    const wasGoingOn = this.homecoming.isGoingOn;
    if (seen) { for (const home of [this.homecoming, this.walkHome]) home.pass(seconds); }
    if (wasGoingOn) this.cemetery.dig();
    this.handOverRelic();
  }

  /** A relic brought home is in the arms of whoever brings it, and from when they let go of it in its place. */
  private handOverRelic(): void {
    const { bringer, relicOut } = this.walkHome;
    const model = bringer && this.look.relicModel(bringer.lootId);
    this.figures.bring(bringer && model ? { id: bringer.bearerId, model } : null);
    this.relics.keepOut(relicOut);
    this.shovels.bear(bringer && shovelFor(this.relics.windowOf(bringer.lootId)) ? this.relics.buildingOf(bringer.lootId) : null);
  }

  /** Moves the earth of the graves along with the spade, once whoever holds it is where they are now. */
  private moveEarth(): void {
    const { gravedigger } = this.helpers;
    this.dug.update(gravedigger === null ? null : this.band.endOfHeld(gravedigger));
    const openings = this.dug.openings();
    if (openings) this.engine.openGround(openings);
  }

  /** Has everybody, the stretchers, the beds and what is beaten on the anvils where they are now. */
  private stand(): void {
    const { cast } = this.people;
    const { stretcher, rope } = this.look.models;
    this.band.show(cast, this.homecoming.litters.map((litter) => ({ ...litter, model: stretcher, rope, height: groundUnderfoot(this.plan, litter.at), ...(litter.tips?.rider.from && { fallenHeight: groundUnderfoot(this.plan, litter.tips.rider.from) }) })));
    this.inUse.put(this.goings.bedsOut.filter((bed) => !this.sickbeds.isBed(bed)), cast);
  }

  /** Something has come down where it is to stay: what is built, or the earth of a grave. */
  private strike(strike: Strike, isDusty = true): void {
    if (isDusty) this.engine.strike(strike.at, strike.wide);
    this.hear({ type: "pieceStrikes", way: strike.way, direction: strike.direction });
  }

  private sitesFor(rested: () => void): BuildingSites {
    return new BuildingSites(this.models, this.whereabouts.buildings, {
      begin: () => this.hear({ type: "workBegins" }),
      ready: (id) => this.onlooker.watch(id),
      // Nobody is left up in what falls apart under them.
      waits: (id) => this.onlooker.isComing || this.buildings.isClimbed(id, (by, reach) => this.goings.isAnybodyUp(by, reach)),
      strike: (strike) => this.strike(strike, raisesDust(strike)),
      stir: () => this.engine.stir(),
      rest: (id, raised) => {
        this.onlooker.done(id);
        rested();
        if (raised) this.hear({ type: "buildingRaised" });
      },
    }, this.still);
  }

  private pathsHere(): CampPaths {
    const { plan, look, band, figures, bearers } = this;
    const stream = theStream();
    return new CampPaths({
      plan,
      look,
      band,
      figures,
      things: new ThingRooms(this.models, () => [...this.furnishings.names, ...this.notices.names, ...this.cemetery.names, ...this.buildings.names, ...this.shovels.names]),
      fences: () => [...stream, ...this.cemetery.inTheWay],
      onLoft: (ladder) => this.buildings.onLoft(ladder),
      hasDrollery: (id) => this.drolleries.includes(id),
      speech: this.speech,
      bearers,
    });
  }
}
