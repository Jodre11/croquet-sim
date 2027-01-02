/**
 * The lab: the map's play, browser-safe, outside the engine (side-on viewer spec §3.1). The viewer's entry point; the
 * scripts re-export it from their old places.
 */
export {
    MAP_TYPES,
    canonicalPower,
    labelOf,
    mapSetup,
    playJudged,
    playSample,
    textBook,
    type MapClass,
    type MapHold,
    type MapPlan,
    type MapSample,
    type MapType,
    type RushTarget,
} from "./play";
export { PEG, leansOn } from "./among";
export { searchFirmness } from "./firmness";
export { hammerStart } from "./hammer";
export { flightOf, jumpStart, type Flight } from "./jump";
export { openWorld } from "./lawn";
export {
    AC_FIRST,
    COURT,
    EAST_SPAN,
    GC_FIRST,
    GC_START,
    MATCH_START,
    NORTH_SPAN,
    START,
    YARD,
    bearingOf,
    broughtInTo,
    fromAim,
    inCorner,
    keptOn,
    nameOf,
    onCourt,
    placeFor,
    targetAt,
    type Code,
    type CourtBall,
    type CourtPoint,
    type Place,
} from "./court";
export {
    BROUGHT,
    GC_WAITING,
    SPLIT_MOST,
    aimedAt,
    aimedFrom,
    ballOf,
    ballTo,
    ballsAt,
    broughtOn,
    croquetFrom,
    draggedTo,
    goneRound,
    guidesOf,
    joinedIn,
    liesOf,
    lineOf,
    mayLie,
    offCourt,
    parted,
    playedOn,
    putOn,
    relaid,
    roomMade,
    runningOf,
    struckBy,
    turnOf,
    turnedBySome,
    turns,
    waitsAt,
    type Guide,
    type Laid,
    type Partway,
    type Waiting,
} from "./laid";
export {
    CROWN,
    GOAL_LEAST,
    GOAL_MOST,
    OFF_MOST,
    TURN_MOST,
    clearing,
    nearWireGap,
    postsOf,
    turnedTo,
    type AtGoal,
    type Goal,
    type Post,
} from "./goal";
export type { BallHit } from "./hits";
export { angledHoopStart, glanceStart, hoopStart, peelStart, pegStart } from "./hoop";
export { bombardStart, cornerCannonPlace, cornerCannonStart, waferPlace, waferStart } from "./cannon";
export {
    BOMBARD_LEAST,
    BOMBARD_MOST,
    BOMBARD_TURN,
    NEAR_LEAST,
    TOUCHING,
    fourthPlace,
    fourthTo,
    fourthTurned,
    isCannon,
    leastGap,
    nearGap,
    thirdAt,
    thirdPlace,
    thirdTurned,
    turnFor,
    type FourthBall,
    type ThirdBall,
} from "./third";
export { topspinStart } from "./topspin";
export { CUT_MOST, RUSH_LEAST, roquetStart, rushStart, type RushRead } from "./rush";
