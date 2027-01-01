/**
 * The player's own swing, captured (swing capture design): a mallet hung from the hands, which goes where the hand on it
 * goes, and by gravity once let go. Cast above the ball it hits nothing; lowered, a swing forward through the ball is a
 * hit. Told of touches and time (ms), it has nothing of the screen in it but the pixels of a touch.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf, plannedSpeed } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { COURT, mapSetup, openWorld, textBook } from "../lab/index";
import { AWAY_BODY, HARDEST } from "../lab/play";
import { playOf, type OwnShot, type Stroke } from "../lab/setUp";

const { mallet, body, stance } = defaultProfile;
const RADIUS = COURT.ball.radius;
const HALF_HEIGHT = faceHalfHeight(headShapeOf(mallet.head));

/** From the hands to the middle of the head (m), as a single ball is hit. */
export const LEVER = HALF_HEIGHT + stance["single-ball"].top;

/** The shaft's angle (rad) with the head `rise` (m) up. */
const angleAt = (rise: number): number => Math.acos(1 - rise / LEVER);
/** How far back it goes (rad) for strength 1, let go, and at the hardest (play.ts's HIGHEST). */
export const KNEE = angleAt(body.headRiseLimit);
export const HIGHEST = angleAt(1);
/** How far back it is at strength 2: no higher in the engine, but the hand needs somewhere to find it. */
export const TWO = KNEE + 0.7 * (HIGHEST - KNEE);

/**
 * The hand's travel (rad, as if the mallet kept up with it): to strength 1, on to 2, and on to the hardest. As far to 2 as
 * to 1, for a strength to be found as easily in either; past 2 it can be squashed up (the user, 2026-12-31).
 */
export interface Travel {
    readonly one: number;
    readonly two: number;
    readonly hardest: number;
}
const ROOMY: Travel = { one: KNEE, two: KNEE, hardest: 0.4 };
/** All of it. */
const all = ({ one, two, hardest }: Travel): number => one + two + hardest;
export const ROOM = all(ROOMY);
/** A hammer's: as far to 1 and on to its hardest as any other's to 1 and 2, and no further. */
const HAMMERING: Travel = { ...ROOMY, hardest: 0 };
/** The least of it the travel is cut to where there is not the room. */
const TIGHTEST = 0.5;

/**
 * The travel with `room` (rad) of screen below the hand, which it all fits on if it can, every part cut alike. A mouse and
 * a finger have the same (the user, 2026-12-31), though only a finger runs out of glass.
 */
export function travelIn(room: number, { travel, pushed }: Style = DRIVE): Travel {
    // A roll is as hard as the hand is fast, wherever it takes hold.
    if (pushed) {
        return travel;
    }
    const fits = within(room / all(travel), TIGHTEST, 1);
    return { one: fits * travel.one, two: fits * travel.two, hardest: fits * travel.hardest };
}

/**
 * How the mallet is swung: a pendulum hung from the hands, by a player who faces the aim or, for a hammer, away from it.
 * All but `lean` are for the turn (rad) back from where it meets the ball.
 */
export interface Style {
    readonly away: boolean;
    /** Whether the mallet is on the lawn from the start: a leant one is not cast, nor is a hammer (the user, 2026-12-31). */
    readonly planted: boolean;
    /** Whether the hands push it all the way, as in a full or a pass roll: how hard is their pace at the ball. */
    readonly pushed: boolean;
    /** How much of the way back (0 to 1) the hands carry it, the lean as it was: the rest is the mallet turning. */
    readonly carry: number;
    /** Which side of the mallet the player watches the balls from, 1 its left; 0 where they look along the aim. */
    readonly beside: -1 | 0 | 1;
    /** How far forward (rad) the shaft leans as it meets the ball. */
    readonly lean: number;
    /** Where the hands are (m): along the aim from the ball's middle, and up. */
    readonly hands: { readonly along: number; readonly up: number };
    /** How far back it goes for strength 1, let go, for `second`, which is 2 or a hammer's hardest, and at the hardest. */
    readonly knee: number;
    readonly two: number;
    readonly second: number;
    readonly highest: number;
    readonly travel: Travel;
    /** The head speeds (m/s) of its strengths, from the least. */
    readonly speeds: () => readonly { readonly strength: number; readonly speed: number }[];
}

/** From the ball's middle to the head's, along the head (m). */
const TO_HEAD = RADIUS + mallet.headLength / 2;
/** Where the hands are with the shaft `lean` (rad) forward, the ball at the face's middle. */
function handsAt(lean: number): Style["hands"] {
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    return { along: LEVER * sin - TO_HEAD * cos, up: RADIUS + TO_HEAD * sin + LEVER * cos };
}

/** The head speeds of the strengths up to `most`, a fifth apart, worked out once when first asked for. */
function speedsTo(most: number, speedOf: (strength: number) => number): Style["speeds"] {
    let known: ReturnType<Style["speeds"]> | null = null;
    return () =>
        (known ??= Array.from({ length: Math.round(5 * most) }, (_, i) => {
            const strength = (i + 1) / 5;
            return { strength, speed: speedOf(strength) };
        }));
}

/** Any stroke struck facing the aim with the mallet all but upright: as it hangs. */
export const DRIVE: Style = {
    away: false,
    planted: false,
    pushed: false,
    carry: 0,
    beside: 0,
    lean: 0,
    hands: handsAt(0),
    knee: KNEE,
    two: TWO,
    second: 2,
    highest: HIGHEST,
    travel: ROOMY,
    speeds: speedsTo(HARDEST, (strength) =>
        plannedSpeed(mapSetup("single-ball", textBook("single-ball"), strength, {}, 0, {}), openWorld(10)),
    ),
};

/**
 * The hardest a hammer is swung: about the hardest of the six filmed, a head at 7.7 m/s where the others' were at 3.9 to
 * 6.4 (docs/superpowers/probes/compare/2026-12-26-hammers.md). The user too would have it less than a drive's (2026-12-31).
 */
const HARDEST_HAMMER = 1.6;

/** From how much of the way carried by the hands a roll is pushed: a half roll's tenth is a drive's swing. */
const CARRIED = 0.5;
/** How far back (rad) the hands take a mallet they carry: half a metre, for a roll wants no more. */
const CARRIED_BACK = 0.6;
/** The travel of a hand that carries the mallet, which keeps up with it all the way. */
const CARRYING: Travel = { one: CARRIED_BACK, two: 0, hardest: 0 };
/** The hardest a roll is pushed: looking along the aim, for accuracy, and from beside it, for power. */
const [HARDEST_FACING, HARDEST_BESIDE] = [1.5, 2];

/** The furthest (rad) a mallet leans and may still be cast, forward or back: an assumption. */
export const CASTS = (10 * Math.PI) / 180;

/** Whether `stroke` of `own` is a roll pushed all the way, which may be played from beside the balls. */
export const isPushed = ({ aim }: OwnShot, { swing }: Stroke): boolean =>
    aim.type !== "single-ball" && swing.carry >= CARRIED;

/** How a stroke with the mallet leant is swung: as a drive is, but planted, or pushed where the hands carry it. */
function leantStyle(own: OwnShot, stroke: Stroke, beside: Style["beside"]): Style {
    const { lean } = stroke.setUp;
    const { type, plan, extras } = playOf(own, stroke);
    const speedOf = (strength: number): number =>
        plannedSpeed(mapSetup(type, plan, strength, {}, 0, extras), openWorld(10));
    const all = { away: false, planted: true, carry: stroke.swing.carry, lean, hands: handsAt(lean) };
    const speeds = speedsTo(2, speedOf);
    if (isPushed(own, stroke)) {
        const [knee, second] = [CARRIED_BACK, beside === 0 ? HARDEST_FACING : HARDEST_BESIDE];
        return { ...all, pushed: true, beside, knee, two: knee, highest: knee, second, travel: CARRYING, speeds };
    }
    // From as far back as it must fall from for the engine's strength of 1.
    const knee = Math.acos(Math.max(-1, Math.cos(lean) - speedOf(1) ** 2 / (2 * 9.81 * LEVER))) - lean;
    const two = knee + TWO - KNEE;
    return { ...all, pushed: false, beside: 0, knee, two, highest: two, second: 2, travel: HAMMERING, speeds };
}

/**
 * How `stroke` of `own` is swung, by a player `beside` the balls if it may be. It goes by the set-up and not the shot's
 * name, which is only where the set-up started from (the user, 2026-12-31).
 */
export function styleOf(own: OwnShot, stroke: Stroke, beside: Style["beside"] = 0): Style {
    if (own.aim.away !== true) {
        const cast = Math.abs(stroke.setUp.lean) <= CASTS && !isPushed(own, stroke);
        return cast ? DRIVE : leantStyle(own, stroke, beside);
    }
    const { lean } = stroke.setUp;
    const { type, plan, extras } = playOf(own, stroke);
    // The engine's goes back to level, and falls from there for strength 1; harder is a pull, for which the hand needs
    // somewhere to be.
    const knee = AWAY_BODY.backswingLimit - lean;
    const two = knee + TWO - KNEE;
    return {
        away: true,
        planted: true,
        pushed: false,
        carry: 0,
        beside: 0,
        lean,
        hands: handsAt(lean),
        knee,
        two,
        second: HARDEST_HAMMER,
        highest: two,
        travel: HAMMERING,
        speeds: speedsTo(HARDEST_HAMMER, (strength) =>
            plannedSpeed(mapSetup(type, plan, strength, {}, 0, extras), openWorld(10)),
        ),
    };
}

/** How far (a share of the lever) the head falls from `reach` (rad) back to the ball. */
const drop = ({ lean }: Style, reach: number): number => Math.cos(lean) - Math.cos(lean + reach);

/** How far a swing from `reach` (rad) back is from strength 2 to the hardest (0 to 1). */
const pastTwo = (reach: number, { two, highest }: Style): number =>
    highest > two ? within((reach - two) / (highest - two), 0, 1) : 0;

/** Where the mallet is (rad forward) with the hand at `hand`, and the other way about. */
function malletAt(hand: number, { one, two, hardest }: Travel, style: Style): number {
    const back = -hand;
    return back <= one
        ? (hand / one) * style.knee
        : back <= one + two
          ? -style.knee - ((back - one) / two) * (style.two - style.knee)
          : hardest <= 0
            ? -style.two
            : -style.two - ((back - one - two) / hardest) * (style.highest - style.two);
}
function handAt(along: number, { one, two, hardest }: Travel, style: Style): number {
    const back = -along;
    return back <= style.knee
        ? (along / style.knee) * one
        : back <= style.two
          ? -one - ((back - style.knee) / (style.two - style.knee)) * two
          : -one - two - pastTwo(back, style) * hardest;
}

/** How far forward (rad) an arm lets it follow through, and lets the hands go on over the lawn with it in a roll. */
const FURTHEST = (120 * Math.PI) / 180;
const ROLLS_ON = 0.7;

/** How high (m) over a lowered mallet a cast one is. */
export const CLEAR = 0.12;
/** How far (m) too high it may be and still touch the ball, and to one side; and the flat of the face, above its middle. */
const OVER = RADIUS + HALF_HEIGHT;
const WIDE = RADIUS + (mallet.head.kind === "box" ? mallet.head.faceWidth : mallet.head.diameter) / 2;
const FLAT = 0.025;

/** How far back (rad) it must be drawn for a swing forward to hit. */
export const DRAWN = 0.05;
/** How much further back (rad) than there is room for a hand goes before its mallet has touched what is there. */
const TOUCHES = 0.05;
/** By how far back (rad) the mallet has taken the hand's new way back as its line. */
const LINED = 0.3;
/** How many times as much of a wander counts at the hardest as up to strength 2. */
const HARDER = 1.5;
/** How many times as much counts from beside the balls, where the line cannot be sighted along: an assumption. */
const UNSIGHTED = 1.5;
/** Over how long (ms) a hand's speed is read, and how much of the way to the ball (rad) its line is. */
const PACE = 40;
/** Over how long (ms) each side of the ball a hand is read for speeding up, how often, and per how long it is told. */
const [NEAR, READ, PER] = [60, 10, 100];
const APPROACH = 0.35;
/** A tap this near (ms) to the ball is a whole stop, and past the second none; and how late the screen shows things. */
const [STOPS, MISSES] = [50, 100];
export const SHOWN_LATE = 25;
/** A hand still for so long (ms) past the ball has finished, as it has after so long in all. */
const STILL = 150;
const FINISH = 700;
/** A hand that goes no further (m) past the ball than this has stopped at it. */
const STOPPED = 0.15;

const GRAVITY = 9.81 / LEVER;
const STEP = 1;
/** The longest (ms) it is moved on at once. */
const LONGEST = 5000;
/** How many of the last swings show the path they came through on, and how long (ms) one takes to fade away. */
const SHOWS = 2;
const FADES = 10_000;
/**
 * How much of a backswing's most speed a hand must bring it through at to get all of it: up to strength 2, and at the
 * hardest, which so takes about the push that 2 does. Its price is the wander (the user, 2026-12-31).
 */
const [ENOUGH, HARDEST_ENOUGH] = [0.8, 0.65];
/** How much of its speed at the ball a mallet let go loses from the very back: the arms give, where a hand would push. */
const LOST = 0.1;
/** How soon (1/s) a player catches a planted mallet that has come past the ball, and brings it back to it. */
const CATCHING = 20;
/** How soon a mallet that hits nothing comes to hang still (1/s). */
const SETTLING = 6;

/** What is tuned by trying. */
export interface Tuning {
    /** How much (0 to 1) of the hand's wander to the side the mallet takes, up to strength 2. */
    readonly wander: number;
    /** How long (ms) lowering and lifting take. */
    readonly lowering: number;
    readonly lifting: number;
}
export const USUAL: Tuning = { wander: 0.2, lowering: 200, lifting: 350 };

/** Two angles of the shaft (rad) from hanging down: to the right, and forward. */
export interface Turn {
    readonly across: number;
    readonly along: number;
}

export interface Touch {
    readonly x: number;
    readonly y: number;
    readonly at: number;
}

/** One swing through the ball. */
export interface Hit {
    readonly at: number;
    /** The head's speed (m/s). */
    readonly speed: number;
    /** The line it came through on (rad) and how far off the ball's middle (m), to the right positive; how high (m). */
    readonly line: number;
    readonly across: number;
    readonly high: number;
    /** Whether the button was still down. */
    readonly down: boolean;
    /** Whether the mallet had been let go, and how far back (rad) it was drawn. */
    readonly free: boolean;
    readonly reach: number;
    /** How much of a stop (0 to 1) a tap made it. */
    readonly stop: number;
    /** How early (ms, negative) or late that tap was; null where there was none. */
    readonly tapped: number | null;
    /**
     * How far (m) the head went on past the ball, and by how much of its speed the hand was speeding up there, in 0.1 s
     * (negative slowing); null until known.
     */
    readonly follow: number | null;
    readonly push: number | null;
    /** Where the backswing came against something: whether it left a short swing, or none that reaches the ball. */
    readonly against?: "short" | "blocked";
}

/** How the hand itself (px) came back to the ball on one swing, before any help: what the tuning is set by. */
export interface Stray {
    /** How far to the right of where it went back past the ball it came through. */
    readonly aside: number;
    /** How far back it went, and how far to the right it was there. */
    readonly back: number;
    readonly lean: number;
}

/** The path a swing came through on, and how much of it is left to see (0 to 1). */
export interface Pass {
    readonly turns: readonly Turn[];
    readonly left: number;
}

interface Sample extends Turn {
    readonly at: number;
}

const smooth = (u: number): number => u * u * (3 - 2 * u);
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** Where `samples` have it at `at`: between two, straight from one to the other, and after the last still there. */
function turnAt(samples: readonly Sample[], at: number): Turn {
    const next = samples.findIndex((s) => s.at >= at);
    const [a, b] = [samples[Math.max(0, next - 1)] as Sample, samples[next] as Sample];
    if (next < 0) {
        return samples[samples.length - 1] as Sample;
    }
    const u = b.at > a.at ? within((at - a.at) / (b.at - a.at), 0, 1) : 1;
    return { across: a.across + u * (b.across - a.across), along: a.along + u * (b.along - a.along) };
}

/** How much of a stop a tap `off` (ms) from the ball makes. */
export const stopOf = (off: number): number => within((MISSES - Math.abs(off)) / (MISSES - STOPS), 0, 1);

export class Cast {
    tuning: Tuning;
    /** How far (px) the hand moves for each radian the mallet turns. */
    #scale: number;
    #turn: Turn = { across: 0, along: 0 };
    #speed: Turn = { across: 0, along: 0 };
    #now = 0;
    /** Where the hand took hold, and how far forward the mallet was there; null while it is let go. */
    #hold: { readonly x: number; readonly y: number; readonly along: number } | null = null;
    #travel: Travel = ROOMY;
    #style: Style = DRIVE;
    /** How far back (rad) it goes before something is in its way, or the arms go no further. */
    #room = HIGHEST;
    /** Where the hand would have it with nothing in its way, and whether it has come against something on its way back. */
    #wanted = 0;
    #against = false;
    /** The hand's own turn since then, and what of it across is on line: it goes from one to the other in a backswing. */
    #hand: Turn = { across: 0, along: 0 };
    #line = { from: 0, to: 0 };
    /** The hand's own turn across at the farthest back. */
    #far = 0;
    /** The farthest back (rad) the mallet has been since it was let go. */
    #top = 0;
    #stray: Stray | null = null;
    /** Whether the mallet was stopped, by a tap, and stays where it is. */
    #stopped = false;
    #samples: Sample[] = [];
    #down = { on: false, from: 0, at: 0 };
    #armed = false;
    #reach = 0;
    #tap: number | null = null;
    #hit: Hit | null = null;
    #most = 0;
    #mostAt = 0;
    #over = false;
    #passes: { readonly turns: readonly Turn[]; readonly at: number }[] = [];
    #pass: Turn[] = [];

    constructor(scale: number, tuning: Tuning = USUAL) {
        this.#scale = scale;
        this.tuning = tuning;
    }

    get turn(): Turn {
        return this.#turn;
    }
    get hit(): Hit | null {
        return this.#hit;
    }
    /** Whether the hit is over, its follow-through with it. */
    get over(): boolean {
        return this.#over;
    }
    get held(): boolean {
        return this.#hold !== null;
    }
    /** Whether, on this backswing, it has come against what is in its way. */
    get against(): boolean {
        return this.#against;
    }
    /** How far down the screen (px, as a touch's) the hand is with the mallet `back` (rad); null while it is let go. */
    downAt(back: number): number | null {
        const hold = this.#hold;
        return hold === null
            ? null
            : this.#facing *
                  (hold.y +
                      (handAt(hold.along, this.#travel, this.#style) - handAt(-back, this.#travel, this.#style)) *
                          this.#scale);
    }
    /** The last swings forward past the ball that are still to be seen, the latest last: none once one has hit it. */
    get passes(): readonly Pass[] {
        return this.#passes
            .map(({ turns, at }) => ({ turns, left: within(1 - (this.#now - at) / FADES, 0, 1) }))
            .filter(({ left }) => left > 0);
    }
    /** How the hand came through on the last swing it held on to. */
    get stray(): Stray | null {
        return this.#stray;
    }
    set scale(scale: number) {
        this.#scale = scale;
    }
    /** How it is swung, all the room there is for it, and the mallet at the ball. */
    set style(style: Style) {
        this.#style = style;
        this.#room = style.highest;
        this.#against = false;
        this.#turn = { across: 0, along: 0 };
        this.#speed = { across: 0, along: 0 };
    }
    /** How far back (rad) there is room for it: whatever the hand does, it goes no further. */
    set room(room: number) {
        this.#room = within(room, 0, this.#style.highest);
    }
    /** Which way up the screen is to the aim: a player facing away has the ball going down it, and right for left. */
    get #facing(): 1 | -1 {
        return this.#style.away ? -1 : 1;
    }
    /** Where a touch is as the aim has it (px): to its right, and back down it. From the left the aim goes to the left. */
    #seen({ x, y }: Pick<Touch, "x" | "y">): { readonly x: number; readonly y: number } {
        const { beside } = this.#style;
        return beside === 0 ? { x: this.#facing * x, y: this.#facing * y } : { x: -beside * y, y: beside * x };
    }

    /**
     * How far lowered it is (0 to 1) at `at`: the head's height and the view's tilt both. A planted one always is: it is
     * practised short of the ball, not over it (the user, 2026-12-31).
     */
    lowered(at = this.#now): number {
        return this.#style.planted ? 1 : smooth(this.#lowering(at));
    }
    #lowering(at: number): number {
        const { on, from, at: since } = this.#down;
        const { lowering, lifting } = this.tuning;
        const gone = Math.max(0, at - since);
        return within(on ? from + gone / lowering : from - gone / lifting, 0, 1);
    }
    /** How high (m) over a lowered mallet it is. */
    high(at = this.#now): number {
        return CLEAR * (1 - this.lowered(at));
    }

    /** The button pressed or let go. */
    lower(on: boolean, at: number): void {
        this.advance(at);
        if (on !== this.#down.on) {
            this.#down = { on, from: this.#lowering(at), at };
        }
    }

    /** A hand put on the mallet, with `travel` to swing it in: takes hold, or taps it as it comes to the ball. */
    press({ x, y, at }: Touch, travel = this.#style.travel): void {
        this.advance(at);
        if (this.#over) {
            // A new swing starts from the ball, whatever is left of the last.
            this.#hit = null;
            this.#over = false;
            this.#armed = false;
            this.#against = false;
            this.#reach = 0;
            this.#turn = { across: 0, along: 0 };
            this.#pass = [];
        }
        const seen = at - SHOWN_LATE;
        if (this.#hit !== null) {
            const off = seen - this.#hit.at;
            this.#hit = { ...this.#hit, stop: stopOf(off), tapped: off };
            this.#stopped = true;
            this.#speed = { across: 0, along: 0 };
            this.#finish();
            return;
        }
        // A tap makes a stop shot of a drive alone.
        const due = this.#hold === null && !this.#style.planted ? this.#timeToBall() : null;
        if (due !== null && due + SHOWN_LATE <= MISSES) {
            this.#tap = seen;
            return;
        }
        this.#stopped = false;
        const { across, along } = this.#turn;
        this.#hold = { ...this.#seen({ x, y }), along };
        this.#travel = travel;
        this.#hand = { across: 0, along };
        this.#wanted = along;
        this.#far = 0;
        const line = -across / this.#share(this.#reach);
        this.#line = { from: line, to: line };
        this.#samples = [{ ...this.#turn, at }];
    }

    move({ x, y, at }: Touch): void {
        const hold = this.#hold;
        if (hold === null) {
            return;
        }
        this.#now = Math.max(this.#now, at);
        const seen = this.#seen({ x, y });
        const wanted = malletAt(
            handAt(hold.along, this.#travel, this.#style) + (hold.y - seen.y) / this.#scale,
            this.#travel,
            this.#style,
        );
        const comesThrough = this.#wanted < 0 && wanted >= 0;
        if (this.#wanted >= 0 && wanted < 0) {
            this.#against = false;
        }
        this.#wanted = wanted;
        this.#against ||= this.#room < this.#style.highest && wanted < -this.#room - TOUCHES;
        let along = within(wanted, -this.#room, FURTHEST);
        // Not yet drawn back, a lowered mallet has the ball in its way.
        const unmet = this.#hit === null || this.#hit.against === "blocked";
        if (!this.#armed && unmet && this.#turn.along <= 0 && this.high() < OVER) {
            along = Math.min(0, along);
        }
        const was = this.#hand;
        const hand = { across: (seen.x - hold.x) / this.#scale, along };
        this.#hand = hand;
        const setsOut = along < 0 && this.#turn.along >= 0;
        if (setsOut) {
            // The way back is the line to come through on, however far the hand has drifted since the last.
            this.#line = { from: was.across - this.#turn.across / this.#share(0), to: was.across };
        }
        const reach = Math.max(setsOut ? 0 : this.#reach, -along);
        if (setsOut || along < -this.#reach) {
            this.#far = hand.across;
        }
        if (this.#armed && was.along < 0 && along >= 0) {
            const crossed = was.across + (-was.along / (along - was.along)) * (hand.across - was.across);
            const { to } = this.#line;
            this.#stray = {
                aside: this.#scale * (crossed - to),
                back: -this.#scale * handAt(-this.#reach, this.#travel, this.#style),
                lean: this.#scale * (this.#far - to),
            };
        }
        const { from, to } = this.#line;
        const across = (hand.across - from - smooth(Math.min(1, reach / LINED)) * (to - from)) * this.#share(reach);
        const last = this.#samples[this.#samples.length - 1];
        // One pixel's move split by the browser into two at one time says nothing of speed.
        if (last !== undefined && at <= last.at) {
            this.#samples.pop();
        }
        this.#samples.push({ across, along, at });
        this.#samples = this.#samples.filter((s) => at - s.at < 1000);
        this.#go({ across, along }, at, false);
        if (comesThrough) {
            this.#block(at);
        }
    }

    /** The hand taken off it, which leaves it the speed it has. */
    release({ at }: Pick<Touch, "at">): void {
        if (this.#hold !== null) {
            this.#speed = this.#pace(at);
            this.#hold = null;
            this.#top = -this.#turn.along;
            // The hands carry it: with none on it, it goes nowhere.
            if (this.#style.pushed) {
                this.#speed = { across: 0, along: 0 };
                this.#armed = false;
            } else {
                this.#block(at);
            }
        }
        this.advance(at);
    }

    /** A swing at the ball, as a hit would be, from where there is no room to draw back: it is tried, and gets nowhere. */
    #block(at: number): void {
        if (!this.#against || this.#room >= DRAWN || this.#hit !== null || this.high(at) >= CLEAR) {
            return;
        }
        this.#hit = {
            ...{ at, speed: 0, line: 0, across: 0, high: this.high(at), down: this.#down.on, free: false },
            ...{ reach: this.#room, stop: 0, tapped: null, follow: 0, push: null, against: "blocked" },
        };
        this.#over = true;
        this.#passes = [];
    }

    /** On to `at`. */
    advance(at: number): void {
        if (this.#hold !== null || this.#stopped) {
            this.#now = Math.max(this.#now, at);
        }
        // A page long hidden has nothing to catch up on: the mallet hangs still by then.
        this.#now = Math.max(this.#now, at - LONGEST);
        while (this.#now + STEP <= at) {
            const s = STEP / 1000;
            const { across, along } = this.#turn;
            const pull = this.#pull();
            const drag = this.#style.planted ? 0 : this.#over || this.high() >= CLEAR ? SETTLING : 0;
            const speed = {
                across: this.#speed.across + s * (pull.across - drag * this.#speed.across),
                along: this.#speed.along + s * (pull.along - drag * this.#speed.along),
            };
            this.#speed = speed;
            this.#now += STEP;
            const to = { across: across + s * speed.across, along: along + s * speed.along };
            // The arms go no further, however fast it was let go, nor does it go through what is in its way.
            const far = Math.hypot(to.across, to.along) / (to.along < 0 ? Math.max(DRAWN, this.#room) : FURTHEST);
            if (far > 1) {
                this.#speed = { across: 0, along: 0 };
            }
            const kept = Math.max(1, far);
            this.#go({ across: to.across / kept, along: to.along / kept }, this.#now, true);
            this.#top = Math.max(this.#top, -this.#turn.along);
        }
        this.#follow();
    }

    /** How a mallet let go speeds up (rad/s²). */
    #pull(): Turn {
        const { across, along } = this.#turn;
        const { planted, pushed, lean } = this.#style;
        const gravity = this.#gravity();
        if (!planted) {
            const size = Math.hypot(across, along);
            const pull = gravity * (size < 1e-9 ? 1 : Math.sin(size) / size);
            return { across: -pull * across, along: -pull * along };
        }
        const { across: aside, along: on } = this.#speed;
        if (along >= 0 || pushed) {
            const caught = (at: number, speed: number): number => -CATCHING * (CATCHING * at + 2 * speed);
            return { across: caught(across, aside), along: caught(along, on) };
        }
        // Leant, it falls towards under the hands: drawn back crooked, it comes back only part of the way to the middle.
        const from = lean - along;
        return { across: -(gravity * Math.cos(from) + on * on) * across, along: gravity * Math.sin(from) };
    }

    /** How far forward (rad) it goes: a hammer to the lawn, and a roll as far as the arms reach. */
    #furthest(): number {
        const { away, planted, lean } = this.#style;
        if (planted && !away) {
            return ROLLS_ON;
        }
        // How high the bottom of the face is over the lawn at the ball, and how fast the head comes down there.
        const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
        const gap = RADIUS * (1 + sin) - HALF_HEIGHT * cos;
        return away && sin > 0 ? Math.min(FURTHEST, gap / (LEVER * sin)) : FURTHEST;
    }

    /**
     * What gravity does to a mallet let go. Dropped from past strength 1's place it gains nothing by the height, and
     * loses a little: only a hand that brings it through makes use of that (the user, 2026-12-31).
     */
    #gravity(): number {
        const { knee, highest } = this.#style;
        if (this.#top <= knee) {
            return GRAVITY;
        }
        const kept = 1 - (LOST * (this.#top - knee)) / (highest - knee);
        return (GRAVITY * kept ** 2 * drop(this.#style, knee)) / drop(this.#style, this.#top);
    }

    /** How much of the hand's wander the mallet takes on a swing from `reach` (rad) back: more past strength 2. */
    #share(reach: number): number {
        const unsighted = this.#style.beside === 0 ? 1 : UNSIGHTED;
        return Math.min(1, this.tuning.wander * unsighted * (1 + pastTwo(reach, this.#style) * (HARDER - 1)));
    }

    /** The hand's speed (rad/s) over the last PACE before `at`. */
    #pace(at: number): Turn {
        const from = Math.max(at - PACE, this.#samples[0]?.at ?? at);
        if (at - from < 1) {
            return { across: 0, along: 0 };
        }
        const [a, b] = [turnAt(this.#samples, from), turnAt(this.#samples, at)];
        const s = (at - from) / 1000;
        return { across: (b.across - a.across) / s, along: (b.along - a.along) / s };
    }

    /** How long (ms) a mallet let go is from the ball it will hit; null where it is not coming to one. */
    #timeToBall(): number | null {
        let { along } = this.#turn;
        let speed = this.#speed.along;
        if (!this.#armed || along >= 0 || this.high() >= OVER) {
            return null;
        }
        const gravity = this.#gravity();
        for (let t = 0; t <= MISSES; t += STEP) {
            speed -= (STEP / 1000) * gravity * Math.sin(along - this.#style.lean);
            along += (STEP / 1000) * speed;
            if (along >= 0) {
                return t;
            }
        }
        return null;
    }

    /** Moves the mallet to `to` by `at`, and through the ball where that is on the way. */
    #go(to: Turn, at: number, free: boolean): void {
        const from = this.#turn;
        this.#turn = to;
        if (to.along < 0 && from.along >= 0) {
            this.#reach = 0;
            // One that swings back of itself stops short of what is there.
            this.#against &&= !free;
            this.#pass = [];
        }
        this.#reach = Math.max(this.#reach, -to.along);
        this.#armed ||= to.along <= -DRAWN && !(free && this.#style.pushed);
        // A swing starts from as far back as it goes: a hand's tremor on the way through does not start another.
        if (to.along < (this.#pass[0]?.along ?? 0)) {
            this.#pass = [];
        }
        this.#pass.push(to);
        if (from.along < 0 && to.along >= 0 && this.#armed) {
            this.#passes = [...this.#passes, { turns: this.#pass, at }].slice(-SHOWS);
            const u = -from.along / (to.along - from.along);
            const when = free ? at : this.#crossed(at);
            if (this.#hit === null && this.high(when) < CLEAR) {
                this.#strike({ across: from.across + u * (to.across - from.across), along: 0 }, when, free);
            }
            this.#armed = false;
            this.#tap = null;
        }
        if (this.#hit !== null && !this.#over && to.along > this.#most) {
            this.#most = to.along;
            this.#mostAt = at;
        }
        // Only now, for the hand's own speed through the ball to count.
        this.#turn = { ...this.#turn, along: Math.min(this.#turn.along, this.#furthest()) };
    }

    /** When the hand that is past the ball at `at` came to it. */
    #crossed(at: number): number {
        const [a, b] = this.#samples.slice(-2) as [Sample, Sample | undefined];
        return b === undefined ? at : a.at + ((at - a.at) * -a.along) / (b.along - a.along);
    }

    #strike(turn: Turn, at: number, free: boolean): void {
        const pace = free ? this.#speed : this.#pace(at);
        const start = this.#pass.filter((p) => p.along <= -APPROACH).at(-1) ?? (this.#pass[0] as Turn);
        // Seen from above: a leant mallet comes down as well as on, as far as it is not carried.
        const { carry, lean } = this.#style;
        const lineOf = (across: number, along: number): number =>
            Math.atan2(across, along * (carry + (1 - carry) * Math.cos(lean)));
        const line = lineOf(turn.across - start.across, turn.along - start.along);
        const off = this.#tap === null ? null : this.#tap - at;
        const stop = off === null ? 0 : stopOf(off);
        this.#hit = {
            at,
            speed: LEVER * Math.hypot(pace.across, pace.along),
            line: free ? lineOf(pace.across, pace.along) : line,
            across: LEVER * turn.across,
            high: this.high(at),
            down: this.#down.on,
            free,
            reach: this.#reach,
            stop,
            tapped: off,
            follow: null,
            push: null,
            ...(this.#against ? { against: "short" } : {}),
        };
        this.#passes = [];
        this.#most = 0;
        this.#mostAt = at;
        if (stop > 0) {
            this.#turn = turn;
            this.#stopped = true;
            this.#speed = { across: 0, along: 0 };
            this.#finish();
        }
    }

    /** Watches how far past the ball it goes, until it is done. */
    #follow(): void {
        const hit = this.#hit;
        if (hit === null || this.#over) {
            return;
        }
        // Nothing a hand does after a hammer has hit the lawn tells.
        const still = this.#style.away || this.#now - this.#mostAt > (this.#hold === null ? 2 * STEP : STILL);
        if (still || this.#now - hit.at > FINISH) {
            this.#finish();
        }
    }

    #finish(): void {
        const hit = this.#hit as Hit;
        this.#over = true;
        let push: number | null = null;
        const known = this.#hold !== null || (this.#samples[this.#samples.length - 1] as Sample).at >= hit.at + NEAR;
        if (!hit.free && hit.tapped === null && known) {
            push = quickening((t) => turnAt(this.#samples, hit.at + t).along);
        }
        this.#hit = { ...hit, follow: LEVER * this.#most, push };
    }
}

/**
 * By how much of its speed at the ball a hand at `along` (rad), by the time (ms) from the hit, speeds up in PER. By the
 * even speeding up that fits it best, for a smooth push gains little in the few hundredths of a second about the hit.
 */
function quickening(along: (t: number) => number): number {
    const times = Array.from({ length: (2 * NEAR) / READ + 1 }, (_, i) => i * READ - NEAR);
    const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
    const spread = mean(times.map((t) => t * t));
    const at = times.map(along);
    const fit = (shape: readonly number[]): number =>
        mean(shape.map((s, i) => s * (at[i] as number))) / mean(shape.map((s) => s * s));
    const [speed, gains] = [fit(times), 2 * fit(times.map((t) => t * t - spread))];
    return speed > 0 ? (PER * gains) / speed : 0;
}

/** What the edge of the view says of a mallet drawn back: how brightly (0 to 1), and how far from strength 1 to 2. */
export interface Glow {
    readonly bright: number;
    readonly past: number;
}

/** The strength, let go, from which it starts to glow, and at which it is at its brightest: nearly 1, to be met early. */
const [GLOWS, BRIGHTEST] = [0.6, 0.95];

/** How the view glows with the mallet `along` (rad) forward, for a player who cannot see it behind them. */
export function glowOf(along: number, style = DRIVE): Glow {
    if (style.pushed) {
        return { bright: 0, past: 0 };
    }
    const most = mostFrom(Math.max(0, -along), style);
    return {
        bright: smooth(within((most - GLOWS) / (BRIGHTEST - GLOWS), 0, 1)),
        past: within(most - 1, 0, 1),
    };
}

/** The strength whose head speed is `speed` (m/s), and the speed of `strength`. */
function strengthAt(speed: number, style: Style): number {
    const table = style.speeds();
    const next = table.findIndex((s) => s.speed >= speed);
    if (next < 0) {
        return (table.at(-1) as (typeof table)[number]).strength;
    }
    const b = table[next] as (typeof table)[number];
    const a = table[next - 1] ?? { strength: 0, speed: 0 };
    return a.strength + ((speed - a.speed) / (b.speed - a.speed)) * (b.strength - a.strength);
}
function speedAt(strength: number, style: Style): number {
    const table = style.speeds();
    const next = Math.max(
        0,
        table.findIndex((s) => s.strength >= strength - 1e-9),
    );
    const b = table[next] as (typeof table)[number];
    const a = table[next - 1] ?? { strength: 0, speed: 0 };
    return a.speed + ((strength - a.strength) / (b.strength - a.strength)) * (b.speed - a.speed);
}

/**
 * The most a swing from `reach` (rad) back can give. To strength 1 it is the height the head falls from; past there it is
 * even in the speed's square, which is about how far the ball goes, so that each part of the hand's way counts alike.
 */
export function mostFrom(reach: number, style = DRIVE): number {
    if (style.pushed) {
        return style.second;
    }
    const one = speedAt(1, style) ** 2;
    if (reach <= style.knee) {
        return strengthAt(Math.sqrt((one * drop(style, reach)) / drop(style, style.knee)), style);
    }
    const two = speedAt(style.second, style) ** 2;
    const hardest = (style.speeds().at(-1)?.speed ?? 0) ** 2;
    const square =
        reach <= style.two
            ? one + ((reach - style.knee) / (style.two - style.knee)) * (two - one)
            : two + pastTwo(reach, style) * (hardest - two);
    return strengthAt(Math.sqrt(square), style);
}

/** How far back (rad) `strength`, from 1 to the style's second, is. */
export function backFor(strength: number, style = DRIVE): number {
    const [one, two] = [speedAt(1, style) ** 2, speedAt(style.second, style) ** 2];
    return style.knee + ((speedAt(strength, style) ** 2 - one) / (two - one)) * (style.two - style.knee);
}

/** The strength `hit` was: by the head's speed, and never more than its backswing gives, but in a roll that is pushed. */
export function strengthOf({ speed, reach, free }: Pick<Hit, "speed" | "reach" | "free">, style = DRIVE): number {
    if (style.pushed) {
        return Math.min(style.second, strengthAt(speed, style));
    }
    const enough = ENOUGH + pastTwo(reach, style) * (HARDEST_ENOUGH - ENOUGH);
    return Math.min(strengthAt(free ? speed : speed / enough, style), mostFrom(reach, style));
}

/** The strength whose head speed is `share` of `strength`'s. */
export const slowed = (strength: number, share: number, style = DRIVE): number =>
    strengthAt(share * speedAt(strength, style), style);

/** What came of a hit. */
export type Outcome = "blocked" | "over" | "wide" | "thin" | "edge" | "clean";

/** Whether the mallet did not get to the ball. */
export const isMiss = (hit: Pick<Hit, "high" | "across" | "against">): boolean =>
    ["blocked", "over", "wide"].includes(outcomeOf(hit));

export function outcomeOf({ high, across, against }: Pick<Hit, "high" | "across" | "against">): Outcome {
    if (against === "blocked") {
        return "blocked";
    }
    if (high >= OVER) {
        return "over";
    }
    if (Math.abs(across) >= WIDE) {
        return "wide";
    }
    return high > FLAT ? "thin" : Math.abs(across) > WIDE - RADIUS ? "edge" : "clean";
}

const DEG = 180 / Math.PI;
/**
 * Which side `value` is to, as the player sees it: one facing away has the aim's right on their left, and one beside the
 * balls has it further from them or nearer.
 */
const side = (value: number, { away, beside }: Style): string =>
    beside !== 0 ? (value > 0 === beside > 0 ? "far side" : "near side") : value > 0 !== away ? "right" : "left";

/** What `strays` say of the hand, in plain words, and how far off the ball's middle they are at `wander` and `scale`. */
export function sayStrays(strays: readonly Stray[], wander: number, scale: number, style = DRIVE): string {
    const middle = (values: readonly number[]): number =>
        [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    const aside = middle(strays.map((s) => Math.abs(s.aside)));
    const back = middle(strays.map((s) => s.back));
    const lean = middle(strays.map((s) => Math.atan2(s.lean, s.back) * DEG));
    const off = (1000 * LEVER * wander * aside) / scale;
    return (
        `last ${strays.length}: swung back ${back.toFixed(0)} pixels and came through ${aside.toFixed(0)} to one side, ` +
        `which is ${off.toFixed(0)} mm of mallet. Drawn back ${Math.abs(lean).toFixed(0)}° to the ${side(lean, style)}.`
    );
}

/** Whether the hands went on through the ball with `hit`: all there is to a roll's push, however hard (design §10). */
export const wentOn = ({ follow }: Pick<Hit, "follow">): boolean => follow === null || follow >= STOPPED;

/** By how much (a share of its speed in 0.1 s) a hand speeds up or slows at the ball before it counts, and is a whole push. */
const [PUSHES, WHOLE] = [0.1, 0.3];

/**
 * How much of a push (0 to 1) `hit` was: by the hand still speeding up at the ball, and going on past it. One that only
 * follows through, or stops, is none (swing capture design §12).
 */
export const pushedBy = ({ push, follow }: Pick<Hit, "push" | "follow">): number =>
    push === null || !wentOn({ follow }) ? 0 : within((push - PUSHES) / (WHOLE - PUSHES), 0, 1);

/** How much of a stop (0 to 1) `hit` was: by a tap, or by the hand going no further than the ball. A planted one never is. */
export const stoppedBy = (
    { stop, free, follow }: Pick<Hit, "stop" | "free" | "follow">,
    { planted } = DRIVE,
): number => (planted ? 0 : !free && follow !== null && follow < STOPPED ? 1 : stop);

/** `hit` in plain words, a sentence for each thing about it, with `thing` in the way of its backswing. */
export function sayHit(hit: Hit, style = DRIVE, thing = "something"): string[] {
    const advice = hit.down ? "Lower the mallet a little sooner." : "Stay down until the ball has gone.";
    const outcome = outcomeOf(hit);
    const said = [
        {
            blocked: `Blocked: ${thing} left no room to swing the mallet back, so it did not get to the ball.`,
            over: `Missed: the mallet went over the ball. ${advice}`,
            wide: `Missed: the mallet passed to the ${side(hit.across, style)} of the ball.`,
            thin: `Hit thin: the mallet was too high. ${advice}`,
            edge: `Caught with the edge of the mallet, to the ${side(hit.across, style)}.`,
            clean: "A clean hit.",
        }[outcome],
    ];
    if (isMiss(hit)) {
        return said;
    }
    if (hit.against === "short") {
        said.push(`Your mallet came against ${thing} on its way back, so it was a short swing.`);
    }
    const line = Math.abs(hit.line * DEG);
    const [strength, most] = [strengthOf(hit, style), mostFrom(hit.reach, style)];
    const short =
        !style.pushed && !hit.free && most - strength > 0.1 ? `, from a backswing for ${most.toFixed(1)}` : "";
    said.push(
        style.pushed
            ? `Strength ${strength.toFixed(1)}.`
            : `Strength ${strength.toFixed(1)}, ${hit.free ? "let go" : style.away ? "pulled down" : "swung through"}${short}.`,
    );
    if (hit.free && hit.reach > 1.02 * style.knee && strength < 1) {
        said.push(
            `Let go from too far back, which loses a little: ${style.away ? "pull it down" : "push it through"} from there.`,
        );
    }
    // Only what is so is called straight: 0.1° is a wire hit rather than a hoop run from 5 m.
    said.push(
        line < 0.05
            ? "Dead straight."
            : `${line < 0.25 ? "Nearly straight," : "Came through"} ${line.toFixed(1)}° to the ${side(hit.line, style)}.`,
    );
    const off = Math.abs(hit.across * 1000);
    const aside = `${off.toFixed(0)} mm to the ${side(hit.across, style)} of the ball's middle.`;
    said.push(off < 0.5 ? "In the middle of the mallet." : off < 2 ? `Nearly in the middle, ${aside}` : aside);
    if (style.pushed && hit.follow !== null) {
        said.push(
            wentOn(hit)
                ? "Your hands went on through the ball."
                : "Your hands stopped at the ball, so there was no push, and your ball falls short.",
        );
    }
    if (style.planted) {
        return said;
    }
    if (hit.tapped !== null) {
        const when = `${Math.abs(hit.tapped).toFixed(0)} ms ${hit.tapped < 0 ? "early" : "late"}`;
        said.push(
            hit.stop === 1
                ? "Stopped at the ball."
                : hit.stop > 0
                  ? `Part stopped: tapped ${when}.`
                  : `Tapped ${when}: no stop.`,
        );
    } else if (hit.follow !== null) {
        const far = `Followed through ${(hit.follow * 100).toFixed(0)} cm`;
        const { push } = hit;
        said.push(
            !hit.free && hit.follow < STOPPED
                ? "Stopped at the ball."
                : push === null || Math.abs(push) < PUSHES
                  ? `${far}.`
                  : `${far}, ${push > 0 ? "speeding up" : "slowing"}.`,
        );
    }
    return said;
}
