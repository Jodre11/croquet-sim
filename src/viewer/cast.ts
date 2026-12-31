/**
 * The player's own swing, captured (swing capture design): a mallet hung from the hands, which goes where the hand on it
 * goes, and by gravity once let go. Cast above the ball it hits nothing; lowered, a swing forward through the ball is a
 * hit. Told of touches and time (ms), it has nothing of the screen in it but the pixels of a touch.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf, plannedSpeed } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { COURT, mapSetup, openWorld, textBook } from "../lab/index";
import { HARDEST } from "../lab/play";

const { mallet, body, stance } = defaultProfile;
const RADIUS = COURT.ball.radius;
const HALF_HEIGHT = faceHalfHeight(headShapeOf(mallet.head));

/** From the hands to the middle of the head (m), as a single ball is hit. */
export const LEVER = HALF_HEIGHT + stance["single-ball"].top;

/** The shaft's angle (rad) with the head `rise` (m) up. */
const angleAt = (rise: number): number => Math.acos(1 - rise / LEVER);
/** How far back it goes (rad) up to strength 2, and at the hardest (play.ts's HIGHEST). */
export const KNEE = angleAt(body.headRiseLimit);
export const HIGHEST = angleAt(1);
/** How far forward (rad) an arm lets it follow through. */
const FURTHEST = (120 * Math.PI) / 180;

/** How high (m) over a lowered mallet a cast one is. */
export const CLEAR = 0.12;
/** How far (m) too high it may be and still touch the ball, and to one side; and the flat of the face, above its middle. */
const OVER = RADIUS + HALF_HEIGHT;
const WIDE = RADIUS + (mallet.head.kind === "box" ? mallet.head.faceWidth : mallet.head.diameter) / 2;
const FLAT = 0.025;

/** How far back (rad) it must be drawn for a swing forward to hit. */
const DRAWN = 0.05;
/** By how far back (rad) the mallet has taken the hand's new way back as its line. */
const LINED = 0.3;
/** How many times as much of a wander counts at the hardest as up to strength 2. */
const HARDER = 2.5;
/** Over how long (ms) a hand's speed is read, and how much of the way to the ball (rad) its line is. */
const PACE = 40;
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
/** How much of its speed at the ball a mallet let go loses from the very back: the arms give, where a hand would push. */
const LOST = 0.1;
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
    /** How far (m) the head went on past the ball, and how much faster the hand was then (a share); null until known. */
    readonly follow: number | null;
    readonly push: number | null;
}

/** How the hand itself (px) came back to the ball on one swing, before any help: what the tuning is set by. */
export interface Stray {
    /** How far to the right of where it went back past the ball it came through. */
    readonly aside: number;
    /** How far back it went, and how far to the right it was there. */
    readonly back: number;
    readonly lean: number;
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
    #passes: (readonly Turn[])[] = [];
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
    /** How far down the screen (px, as a touch's) the hand has the mallet back as far as strength 2 needs. */
    get area(): number | null {
        return this.#hold === null ? null : this.#hold.y + (this.#hold.along + KNEE) * this.#scale;
    }
    /** The last swings forward past the ball, the latest last. */
    get passes(): readonly (readonly Turn[])[] {
        return this.#passes;
    }
    /** How the hand came through on the last swing it held on to. */
    get stray(): Stray | null {
        return this.#stray;
    }
    set scale(scale: number) {
        this.#scale = scale;
    }

    /** How far lowered it is (0 to 1) at `at`: the head's height and the view's tilt both. */
    lowered(at = this.#now): number {
        return smooth(this.#lowering(at));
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

    /** A hand put on the mallet: takes hold, or taps it as it comes to the ball. */
    press({ x, y, at }: Touch): void {
        this.advance(at);
        if (this.#over) {
            // A new swing starts from the ball, whatever is left of the last.
            this.#hit = null;
            this.#over = false;
            this.#armed = false;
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
        const due = this.#hold === null ? this.#timeToBall() : null;
        if (due !== null && due + SHOWN_LATE <= MISSES) {
            this.#tap = seen;
            return;
        }
        this.#stopped = false;
        const { across, along } = this.#turn;
        this.#hold = { x, y, along };
        this.#hand = { across: 0, along };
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
        let along = within(hold.along + (hold.y - y) / this.#scale, -HIGHEST, FURTHEST);
        // Not yet drawn back, a lowered mallet has the ball in its way.
        if (!this.#armed && this.#hit === null && this.#turn.along <= 0 && this.high() < OVER) {
            along = Math.min(0, along);
        }
        const was = this.#hand;
        const hand = { across: (x - hold.x) / this.#scale, along };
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
                back: this.#scale * this.#reach,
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
    }

    /** The hand taken off it, which leaves it the speed it has. */
    release({ at }: Pick<Touch, "at">): void {
        if (this.#hold !== null) {
            this.#speed = this.#pace(at);
            this.#hold = null;
            this.#top = -this.#turn.along;
        }
        this.advance(at);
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
            const size = Math.hypot(across, along);
            const pull = this.#gravity() * (size < 1e-9 ? 1 : Math.sin(size) / size);
            const drag = this.#over || this.high() >= CLEAR ? SETTLING : 0;
            const speed = {
                across: this.#speed.across - s * (pull * across + drag * this.#speed.across),
                along: this.#speed.along - s * (pull * along + drag * this.#speed.along),
            };
            this.#speed = speed;
            this.#now += STEP;
            const to = { across: across + s * speed.across, along: along + s * speed.along };
            // The arms go no further, however fast it was let go.
            const far = Math.hypot(to.across, to.along) / (to.along < 0 ? HIGHEST : FURTHEST);
            if (far > 1) {
                this.#speed = { across: 0, along: 0 };
            }
            const kept = Math.max(1, far);
            this.#go({ across: to.across / kept, along: to.along / kept }, this.#now, true);
            this.#top = Math.max(this.#top, -this.#turn.along);
        }
        this.#follow();
    }

    /**
     * What gravity does to a mallet let go. Dropped from past where strength 2 needs it gains nothing by the height, and
     * loses a little: only a hand that brings it through makes use of that (the user, 2026-12-31).
     */
    #gravity(): number {
        if (this.#top <= KNEE) {
            return GRAVITY;
        }
        const kept = 1 - (LOST * (this.#top - KNEE)) / (HIGHEST - KNEE);
        return (GRAVITY * kept ** 2 * (1 - Math.cos(KNEE))) / (1 - Math.cos(this.#top));
    }

    /** How much of the hand's wander the mallet takes on a swing from `reach` (rad) back: more past strength 2. */
    #share(reach: number): number {
        const far = within((reach - KNEE) / (HIGHEST - KNEE), 0, 1);
        return Math.min(1, this.tuning.wander * (1 + far * (HARDER - 1)));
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
            speed -= (STEP / 1000) * gravity * Math.sin(along);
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
            this.#pass = [];
        }
        this.#reach = Math.max(this.#reach, -to.along);
        this.#armed ||= to.along <= -DRAWN;
        // A swing starts from as far back as it goes: a hand's tremor on the way through does not start another.
        if (to.along < (this.#pass[0]?.along ?? 0)) {
            this.#pass = [];
        }
        this.#pass.push(to);
        if (from.along < 0 && to.along >= 0 && this.#armed) {
            this.#passes = [...this.#passes.slice(-3), this.#pass];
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
    }

    /** When the hand that is past the ball at `at` came to it. */
    #crossed(at: number): number {
        const [a, b] = this.#samples.slice(-2) as [Sample, Sample | undefined];
        return b === undefined ? at : a.at + ((at - a.at) * -a.along) / (b.along - a.along);
    }

    #strike(turn: Turn, at: number, free: boolean): void {
        const pace = free ? this.#speed : this.#pace(at);
        const start = this.#pass.filter((p) => p.along <= -APPROACH).at(-1) ?? (this.#pass[0] as Turn);
        const line = Math.atan2(turn.across - start.across, turn.along - start.along);
        const off = this.#tap === null ? null : this.#tap - at;
        const stop = off === null ? 0 : stopOf(off);
        this.#hit = {
            at,
            speed: LEVER * Math.hypot(pace.across, pace.along),
            line: free ? Math.atan2(pace.across, pace.along) : line,
            across: LEVER * turn.across,
            high: this.high(at),
            down: this.#down.on,
            free,
            reach: this.#reach,
            stop,
            tapped: off,
            follow: null,
            push: null,
        };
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
        const still = this.#now - this.#mostAt > (this.#hold === null ? 2 * STEP : STILL);
        if (still || this.#now - hit.at > FINISH) {
            this.#finish();
        }
    }

    #finish(): void {
        const hit = this.#hit as Hit;
        this.#over = true;
        let push: number | null = null;
        const known = this.#hold !== null || (this.#samples[this.#samples.length - 1] as Sample).at >= hit.at + PACE;
        if (!hit.free && hit.tapped === null && known) {
            const [before, at, after] = [hit.at - PACE, hit.at, hit.at + PACE].map(
                (t) => turnAt(this.#samples, t).along,
            );
            const was = (at as number) - (before as number);
            push = was > 0 ? ((after as number) - (at as number)) / was - 1 : 0;
        }
        this.#hit = { ...hit, follow: LEVER * this.#most, push };
    }
}

/** What the edge of the view says of a mallet drawn back: how brightly (0 to 1), and how far past strength 2 (0 to 1). */
export interface Glow {
    readonly bright: number;
    readonly past: number;
}

/** The strength, let go, from which it starts to glow, and at which it is at its brightest: nearly 1, to be met early. */
const [GLOWS, BRIGHTEST] = [0.6, 0.95];
/** How far (rad) past where the hardest shots start it is wholly of their colour. */
const TURNED = 0.1;

/**
 * How the view glows with the mallet `along` (rad) forward, for a player who cannot see it behind them. Up to strength 1
 * a backswing is as high as it is strong; strength 2 is the same backswing pushed harder; only past 2 is it higher.
 */
export function glowOf(along: number): Glow {
    const back = Math.max(0, -along);
    const strength = (1 - Math.cos(back)) / (1 - Math.cos(KNEE));
    return {
        bright: smooth(within((strength - GLOWS) / (BRIGHTEST - GLOWS), 0, 1)),
        past: smooth(within((back - KNEE) / TURNED, 0, 1)),
    };
}

/** The head speeds (m/s) of a single ball's strengths, from the least. */
const SPEEDS: { readonly strength: number; readonly speed: number }[] = [];
function speeds(): typeof SPEEDS {
    if (SPEEDS.length === 0) {
        const world = openWorld(10);
        for (let i = 1; i <= 5 * HARDEST; i++) {
            const setup = mapSetup("single-ball", textBook("single-ball"), i / 5, {}, 0, {});
            SPEEDS.push({ strength: i / 5, speed: plannedSpeed(setup, world) });
        }
    }
    return SPEEDS;
}

/** The strength whose head speed `hit` has: past 2 only where it was drawn back past where strength 2 needs. */
export function strengthOf({ speed, reach }: Pick<Hit, "speed" | "reach">): number {
    const table = speeds();
    const next = table.findIndex((s) => s.speed >= speed);
    const b = table[next < 0 ? table.length - 1 : next] as (typeof table)[number];
    const a = next > 0 ? (table[next - 1] as typeof b) : { strength: 0, speed: 0 };
    const strength =
        next < 0 ? b.strength : a.strength + ((speed - a.speed) / (b.speed - a.speed)) * (b.strength - a.strength);
    return Math.min(strength, reach > KNEE ? HARDEST : 2);
}

/** What came of a hit. */
export type Outcome = "over" | "wide" | "thin" | "edge" | "clean";

export function outcomeOf({ high, across }: Pick<Hit, "high" | "across">): Outcome {
    if (high >= OVER) {
        return "over";
    }
    if (Math.abs(across) >= WIDE) {
        return "wide";
    }
    return high > FLAT ? "thin" : Math.abs(across) > WIDE - RADIUS ? "edge" : "clean";
}

const DEG = 180 / Math.PI;
const side = (value: number): string => (value > 0 ? "right" : "left");

/** What `strays` say of the hand, in plain words, and how far off the ball's middle they are at `wander` and `scale`. */
export function sayStrays(strays: readonly Stray[], wander: number, scale: number): string {
    const middle = (values: readonly number[]): number =>
        [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    const aside = middle(strays.map((s) => Math.abs(s.aside)));
    const back = middle(strays.map((s) => s.back));
    const lean = middle(strays.map((s) => Math.atan2(s.lean, s.back) * DEG));
    const off = (1000 * LEVER * wander * aside) / scale;
    return (
        `last ${strays.length}: swung back ${back.toFixed(0)} pixels and came through ${aside.toFixed(0)} to one side, ` +
        `which is ${off.toFixed(0)} mm of mallet. Drawn back ${Math.abs(lean).toFixed(0)}° to the ${side(lean)}.`
    );
}

/** `hit` in plain words, a sentence for each thing about it. */
export function sayHit(hit: Hit): string[] {
    const advice = hit.down ? "Lower the mallet a little sooner." : "Stay down until the ball has gone.";
    const outcome = outcomeOf(hit);
    const missed = outcome === "over" || outcome === "wide";
    const said = [
        {
            over: `Missed: the mallet went over the ball. ${advice}`,
            wide: `Missed: the mallet passed to the ${side(hit.across)} of the ball.`,
            thin: `Hit thin: the mallet was too high. ${advice}`,
            edge: `Caught with the edge of the mallet, to the ${side(hit.across)}.`,
            clean: "A clean hit.",
        }[outcome],
    ];
    if (missed) {
        return said;
    }
    const line = Math.abs(hit.line * DEG);
    said.push(`Strength ${strengthOf(hit).toFixed(1)}, ${hit.free ? "let go" : "pushed through"}.`);
    if (hit.free && hit.reach > 1.02 * KNEE && strengthOf(hit) < 1) {
        said.push("Let go from too far back, which loses a little: push it through from there.");
    }
    said.push(line < 0.25 ? "Dead straight." : `Came through ${line.toFixed(1)}° to the ${side(hit.line)}.`);
    const off = Math.abs(hit.across * 1000);
    said.push(
        off < 2
            ? "In the middle of the mallet."
            : `${off.toFixed(0)} mm to the ${side(hit.across)} of the ball's middle.`,
    );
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
                : push === null || Math.abs(push) < 0.15
                  ? `${far}.`
                  : `${far}, ${push > 0 ? "speeding up" : "slowing"}.`,
        );
    }
    return said;
}
