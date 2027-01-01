import { Speech } from "../../speech/speech";
import type { CampEngine, CampPlace, Ringed } from "../campEngine";
import { campPlaceOf } from "../campEngine";
import type { CampListener } from "../campMoments";
import { buildingOf } from "../campScene";
import type { CampSceneModel, CampTarget, SceneBuilding } from "../campScene";
import { CampBearers } from "../components/bearers";
import { WhileTheySpeak } from "../components/whileTheySpeak";
import { borneAs } from "../onFoot/bearing";
import { Goings } from "../onFoot/goings";
import type { BroughtHome } from "../onFoot/home/broughtHome";
import { broughtHome } from "../onFoot/home/broughtHome";
import { theStream } from "../onFoot/inTheWay";
import { Rounds } from "../onFoot/rounds";
import { CampBand } from "../people/campBand";
import { BuildingSites } from "../raising/buildingSites";
import { OpenGraves } from "../raising/openGraves";
import type { Strike } from "../raising/strike";
import { raisesDust } from "../raising/strike";
import { arrangeBand } from "../road/arrangeBand";
import { arrangeOthers } from "../road/arrangeVillagers";
import type { CampLook } from "../road/campLook";
import type { Doing } from "../road/gathering";
import type { GroundPoint } from "../road/ground";
import type { TallThing } from "../road/headroom";
import { headroomOver } from "../road/headroom";
import { lookIn } from "../road/lookIn";
import { groundBy, groundUnderfoot } from "../road/roadLand";
import type { RoadPlan } from "../road/roadPlan";
import { missionBoardOf } from "../road/sceneryNow";
import type { Whereabouts } from "../road/whereabouts";
import type { Curtained } from "../view/curtain";
import { Onlooker } from "../view/onlooker";
import { RoadCamera } from "../view/roadCamera";
import { Buildings } from "./buildings";
import { CampFigures } from "./campFigures";
import { CampModels } from "./campModels";
import { CampPaths } from "./campPaths";
import type { GravePlace } from "./cemetery";
import { Cemetery } from "./cemetery";
import { Furnishings } from "./furnishings";
import { glowingAlongTheRoad } from "./glowing";
import { GoodsHome } from "./goodsHome";
import { HelpersThere } from "./helpersThere";
import { Newcomers } from "./newcomers";
import { Outlines } from "./outlines";
import type { PersonsPlace } from "./people";
import { People } from "./people";
import { PlacesToVisit, planksOf, visitedAs } from "./placesToVisit";
import { Relics } from "./relics";
import { Residents } from "./residents";
import { Returns } from "./returns";
import { Shovels } from "./shovels";
import type { StageListener } from "./stageListener";
import { ThingRooms } from "./thingRooms";
import { ThingsInUse } from "./thingsInUse";
import { WrittenBoards } from "./writtenBoards";

/** Where everybody is bound, by their ids: where they belong, whether or not they are there yet. */
export type Bound = ReadonlyMap<string, GroundPoint>;

/**
 * A camp laid out one way, put together from what each knows one thing about it: what stands there whatever happens
 * (`Furnishings`), the `Buildings` and the `Relics` in them, the `Cemetery`, who comes home from a battle (`Returns`), how everybody is at this
 * moment (`People`), and the viewer. How all that looks is up to what draws it.
 */
export class CampStage implements Curtained {
  readonly plan: RoadPlan;
  /** What the camp is made of where it stands now. */
  readonly look: CampLook;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly sites: BuildingSites;
  readonly band: CampBand;
  /** What there is to read where the band gathers. */
  readonly boards: WrittenBoards;
  /** What the pointer meets here. */
  readonly outlines: Outlines;
  /** What people here say. */
  readonly speech = new Speech();
  private readonly engine: CampEngine;
  private readonly whereabouts: Whereabouts;
  private readonly hear: CampListener;
  private readonly rested: () => void;
  private readonly still: () => boolean;
  /** Takes the viewer up to a building or the missions' board, and back. */
  readonly onlooker: Onlooker;
  /** Who and what has components here, for the systems that look for them. */
  readonly bearers = new CampBearers();
  private readonly furnishings: Furnishings;
  private readonly buildings: Buildings;
  readonly relics: Relics;
  private readonly shovels: Shovels;
  private readonly cemetery: Cemetery;
  readonly residents: Residents;
  private readonly dug: OpenGraves;
  private readonly figures: CampFigures;
  private readonly helpers: HelpersThere;
  private readonly goings: Goings;
  private readonly homecoming: BroughtHome["homecoming"];
  private readonly sickbeds: BroughtHome["sickbeds"];
  /** Those who walk home from a battle, with what it brought. */
  readonly goodsHome: GoodsHome;
  private readonly rounds: Rounds;
  private readonly newcomers: Newcomers;
  private readonly returns: Returns;
  private readonly people: People;
  private readonly inUse: ThingsInUse;
  private readonly paths: CampPaths;
  /** The villager the player is talking to. */
  private spokenTo: string | null = null;
  private isPeopled = false;
  /** The drolleries to be seen now, by id. */
  private drolleries: readonly string[] = [];
  private readonly hasDrollery = (id: string): boolean => this.drolleries.includes(id);
  /** Whether what stands still has changed since it was last looked at. */
  private stale = true;
  /** What the viewer goes over, not through. */
  private tall: readonly TallThing[] = [];

  /** `drawn`: sets up what draws a camp in a place. `warbands`: what this warband's camp is made of once all of it is there. */
  constructor(drawn: (place: CampPlace) => CampEngine, plan: RoadPlan, warbands: CampLook, whereabouts: Whereabouts, { changed, rested, hear, clear, still }: StageListener) {
    this.plan = plan;
    const look = this.look = lookIn(warbands, plan);
    this.whereabouts = whereabouts;
    this.hear = hear;
    this.rested = rested;
    this.still = still;
    this.camera = new RoadCamera(plan, whereabouts, (at) => headroomOver(this.tall, at));
    const engine = this.engine = drawn(campPlaceOf(plan, look.gathering.lamp, () => this.camera.eye));
    const restood = () => {
      this.stale = true;
      changed();
    };
    const models = this.models = new CampModels(engine.things, restood, (at) => groundBy(plan, at));
    this.sites = this.sitesFor(rested);
    const board = missionBoardOf(look);
    this.onlooker = new Onlooker(this.camera, new PlacesToVisit(this.sites, board ? planksOf(board, groundUnderfoot(plan, board)) : []), whereabouts, clear);
    this.band = new CampBand(engine.figures, borneAs(look));
    this.figures = new CampFigures(look);
    this.helpers = new HelpersThere(look, this.figures);
    this.paths = this.pathsHere();
    this.goings = new Goings(this.paths.onFoot(() => this.homecoming.rooms));
    const { homecoming, burials, sickbeds } = broughtHome(this.paths.withStretchers(this.goings, this.helpers, () => this.goodsHome.walkHome.isAtTheGate));
    this.homecoming = homecoming;
    this.sickbeds = sickbeds;
    this.rounds = new Rounds(this.goings, whereabouts.rounds, whereabouts.chance, (id) => burials.isBurying && this.helpers.isNeededAtFunerals(id), () => this.goodsHome.walkHome.isExpected);
    const buyers = () => this.bearers.with("buys");
    this.goodsHome = new GoodsHome({ engine: engine.loose, plan, look, band: this.band, figures: this.figures, hear, buyers, onFoot: (rest) => this.paths.homeOnFoot(this.goings, homecoming, burials, rest), relics: () => this.relics, shovels: () => this.shovels, stowed: () => this.residents.stowed });
    this.newcomers = new Newcomers({ plan, goings: this.goings, bearers: this.bearers, speech: this.speech, isBandAtTheGate: () => this.goodsHome.walkHome.isAtTheGate });
    this.returns = new Returns({ plan, look, newcomers: this.newcomers, buyers, hasPlaceFor: (building) => this.residents.stowed.placeOf(building) !== null, bearers: this.bearers, hasDrollery: this.hasDrollery, speech: this.speech, hear, figures: this.figures, goings: this.goings, homecoming, whereabouts, still, goods: this.goodsHome.goods, walkHome: this.goodsHome.walkHome });
    this.people = new People(plan, this.figures, this.goings, homecoming, burials, this.goodsHome.walkHome, new WhileTheySpeak(this.bearers, this.speech, (id, clips) => this.paths.hasReady(id, clips, false)));
    this.dug = new OpenGraves(models, look.cemetery, { strike: (strike) => this.strike(strike), stir: () => engine.stir(), filled: rested });
    this.furnishings = new Furnishings(models, plan, look);
    this.buildings = new Buildings(models, plan, look, this.sites);
    this.relics = new Relics(models, plan, look, this.buildings);
    this.shovels = new Shovels({ models, plan, look, buildings: this.buildings, relics: this.relics });
    this.cemetery = new Cemetery(models, plan, look, this.dug, burials);
    this.residents = new Residents({ models, plan, look, whereabouts, bearers: this.bearers, sites: this.sites, cemetery: this.cemetery, stanceOf: (id) => this.people.stanceOf(id) });
    this.inUse = new ThingsInUse(models, plan, look, whereabouts.chance);
    this.boards = new WrittenBoards(engine.things, look, (at) => groundUnderfoot(plan, at), restood);
    this.outlines = new Outlines({ things: engine.things, camera: this.camera, models, sites: this.sites, band: this.band, furnishings: this.furnishings, notices: this.furnishings.notices, cemetery: this.cemetery });
    this.furnishings.putDown(look);
    this.cemetery.putMarkersReady(look.cemeteryLife);
  }

  get loading(): boolean {
    return this.models.loading || this.band.loading || this.goodsHome.seen.loading;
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
    this.furnishings.settle(model.drolleries, model.notices.map(({ id }) => id));
    this.drolleries = model.drolleries;
    this.engine.shine(glowingAlongTheRoad(look, model.drolleries, (at) => groundUnderfoot(this.plan, at)));
    this.relics.settle(model.buildings);
    const lively = this.buildings.lively(model.buildings);
    const band = whereabouts.band = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively, whereabouts.band);
    this.cemetery.settle(model.dead);
    const residents = this.residents.settle(model, lively, band);
    this.helpers.settle([...band.fighters, ...residents]);
    this.figures.dress(model, residents);
    this.spokenTo = model.selected?.kind === "villager" ? model.selected.id : null;
    const isInCamp = isLookedAt && this.isPeopled && !this.still();
    if (!isInCamp) { for (const home of [this.homecoming, this.goodsHome, this.newcomers]) home.end(); }
    const settled = { model, band, isInCamp };
    const were = isInCamp ? returns.lendingAHand : [];
    const others = returns.callOthers(settled, residents, were);
    const villagers = [...residents, ...arrangeOthers(others, this.plan.gathers)];
    const places = this.rounds.settle({ ...band, villagers });
    goings.settle(places, isInCamp ? look.gathering.hire : null);
    for (const id of others) if (!were.includes(id)) goings.putInPlace(id);
    this.isPeopled = true;
    returns.bringHome(settled, villagers);
    this.goodsHome.begin();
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

  /** Where one of them is; null for whoever isn't seen. */
  placeOf(id: string): PersonsPlace | null {
    return this.people.placeOf(id);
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
    // From when a thief has laid something down it is there to be looked at, and they are after something else.
    if (this.residents.thieving.hasLaidDown()) this.rested();
    this.band.update(seconds, !seen);
    this.moveEarth();
    this.goodsHome.seen.update();
    // Once for everything that came since the last frame: while the camp loads, that is many things.
    if (this.stale) {
      this.relics.put();
      this.shovels.put();
      this.tall = [...this.furnishings.tall, ...this.buildings.tall];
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
    if (seen) { for (const home of [this.homecoming, this.goodsHome.walkHome]) home.pass(seconds); }
    if (wasGoingOn) this.cemetery.dig();
    if (seen) this.newcomers.pass();
    this.goodsHome.handOver();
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
    const { plan, look, band, figures, bearers, speech, hasDrollery } = this;
    const stream = theStream();
    return new CampPaths({
      plan,
      look,
      band,
      figures,
      bearers,
      speech,
      hasDrollery,
      things: new ThingRooms(this.models, () => [...this.furnishings.names, ...this.cemetery.names, ...this.buildings.names, ...this.shovels.names, ...this.residents.stowed.names, ...this.residents.thieving.names]),
      fences: () => [...stream, ...this.cemetery.inTheWay],
      onLoft: (ladder) => this.buildings.onLoft(ladder),
    });
  }
}
