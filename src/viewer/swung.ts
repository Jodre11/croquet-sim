/**
 * The shot a player's own swing plays (shot played design §2): the stroke as set up, at the strength, on the line and as
 * far off the ball's middle as the mallet came through, and what came of it in plain words.
 */
import type { ToldFault } from "../lab/among";
import type { FramedPlay } from "../lab/frames";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { COURT, aimedAt, aimedFrom, nameOf, type Laid } from "../lab/index";
import type { CourtBall } from "../lab/court";
import type { BallHit } from "../lab/hits";
import {
    armsStill,
    armsThrough,
    changeAim,
    ownShot,
    playOf,
    type OwnShot,
    type Played,
    type Stroke,
} from "../lab/setUp";
import { pushedBy, slowed, stoppedBy, strengthOf, styleOf, wentOn, type Hit, type Style } from "./cast";
import type { InWay } from "./inWay";
import { ruleOn, type Breach, type Code, type Rule } from "./rules";
import { shotOf, startOn } from "./shots";

const RADIUS = COURT.ball.radius;
const head = headShapeOf(defaultProfile.mallet.head);
const EDGE = head.kind === "box" ? head.edgeRadius : 0;
/** Numerical: kept inside the flat of the face, whose very edge the engine may round to be off it. */
const INSIDE = 1e-6;
/** How far (m) from the face's middle its flat goes, to the side and up: the engine plays no contact beyond it. */
const FLAT_ACROSS = (head.kind === "box" ? head.halfWidth : head.radius) - EDGE - INSIDE;
const FLAT_UP = (head.kind === "box" ? head.halfHeight : head.radius) - EDGE - INSIDE;

/** The least strength played: less would not move the ball to be seen. */
const LEAST = 0.03;
/** From how much of a stop a croquet stroke is played as a stop shot. */
const STOPS = 0.5;

/** How far (rad) from square the mallet's rounded edge meets a ball whose middle is `beyond` (m) past the flat. */
const glance = (beyond: number): number => Math.asin(Math.min(1, Math.max(0, beyond) / (RADIUS + EDGE)));
const within = (value: number, most: number): number => Math.min(most, Math.max(-most, value));

/**
 * How the mallet came through, to draw it: as the lab has it, but for a ball caught with the face's edge, which the lab
 * plays met on the flat, along the line it goes off on.
 */
export interface CameThrough {
    /** The aim as it was set up, and the line the mallet came through on (rad). */
    readonly aimed: number;
    readonly line: number;
    /** How much further to the right of the ball, and on, the mallet was than the lab has it (m). */
    readonly right: number;
    readonly on: number;
}

/** Whether `hit` left out the arms' swing through the ball that `stroke`'s feet are set back for. */
export const missedOut = (own: OwnShot, stroke: Stroke, hit: Pick<Hit, "free" | "follow">): boolean =>
    armsThrough(own, stroke) && (hit.free || !wentOn(hit));

/**
 * The push of a hand that speeds up through the balls: how soon (s) before the hit it has begun at its most, which is all
 * that tells, and the least hold and travel (m) that give it. Measured: swing capture design §12.
 */
const PUSH = { early: 0.01, drive: 0.1, handReach: 0.02 } as const;

/**
 * How much of a push (0 to 1) `hit` gives `stroke`: in any swung through, for a full or a pass roll has its own. One at
 * another ball has none, for the lab does not play that rightly (swing capture design §12).
 */
export const pushOf = ({ aim }: OwnShot, { swing }: Stroke, hit: Pick<Hit, "push" | "follow">, style: Style): number =>
    aim.rush !== undefined || style.away || style.pushed || swing.drive < 0 || swing.jab !== 0 ? 0 : pushedBy(hit);

/** `swing` with `share` (0 to 1) of a push, which takes nothing from any that it was set up with. */
const withPush = (swing: Stroke["swing"], share: number): Stroke["swing"] =>
    share <= 0
        ? swing
        : {
              ...swing,
              drive: Math.max(swing.drive, PUSH.drive),
              handReach: Math.max(swing.handReach, PUSH.handReach),
              onset: Math.min(swing.onset, -share * PUSH.early),
          };

/** A stroke as a swing played it: what the lab plays, and the balls with the line the striker's is played along. */
export interface Swung {
    readonly play: Played;
    readonly laid: Laid;
    readonly came: CameThrough;
}

/**
 * `stroke` of `own` on `laid`'s balls as `hit` played it, on a lawn of speed `lawn` (s). The balls lie where they were:
 * only the mallet's line turns, so a croquet stroke's split changes with it. Off the flat of the face the ball leaves
 * square to the mallet's edge, with only as much of its speed as goes that way: an assumption, for the engine refuses it.
 */
export function swungBy(
    own: OwnShot,
    stroke: Stroke,
    laid: Laid,
    hit: Hit,
    lawn: number,
    style: Style = styleOf(own, stroke),
): Swung {
    const aside = Math.sign(hit.across) * glance(Math.abs(hit.across) - FLAT_ACROSS);
    const up = stroke.setUp.up - hit.high;
    const down = glance(-up - FLAT_UP);
    // A mallet to the right of the ball's middle sends it to the left.
    const turned = aimedAt(laid, laid.place.bearing + hit.line - aside);
    const aim = aimedFrom(turned.aim, turned.place);
    const stop = stoppedBy(hit, style);
    const { play, met } = ((): { play: Played; met: number } => {
        const stopping = ownShot("stop-ac", startOn(shotOf("stop-ac"), aim, lawn));
        // One set up as a stop, or more of one, is left as it is.
        if (aim.type !== "single-ball" && stop >= STOPS && stroke.swing.drive > stopping.swing.drive) {
            return { play: playOf(stopping, stopping), met: stopping.setUp.up - hit.high };
        }
        const next = changeAim(own, stroke, aim);
        // The feet are set back for hands that go on through the ball: let go or stopped, they give it no top.
        const still = missedOut(own, stroke, hit) ? armsStill(next.own, next.stroke) : next.stroke;
        const swing = withPush(still.swing, pushOf(own, stroke, hit, style));
        const drive = stop > 0 && aim.type === "single-ball" ? Math.min(swing.drive, -stop) : swing.drive;
        // Hands that stop at the ball push it no further: how hard they push else hardly tells (swing capture design §10).
        const handReach = style.pushed && !wentOn(hit) ? 0 : swing.handReach;
        return { play: playOf(next.own, { ...next.stroke, swing: { ...swing, drive, handReach } }), met: up };
    })();
    return {
        play: {
            ...play,
            power: Math.max(LEAST, slowed(strengthOf(hit, style), Math.cos(aside) * Math.cos(down), style)),
            extras: { ...play.extras, up: within(met, FLAT_UP), side: within(hit.across, FLAT_ACROSS) },
        },
        laid: { ...turned, aim: { ...aim, type: play.type } },
        came: {
            aimed: laid.place.bearing,
            line: laid.place.bearing + hit.line,
            right: hit.across - within(hit.across, FLAT_ACROSS),
            on: (RADIUS + EDGE) * (1 - Math.cos(aside)),
        },
    };
}

/** The least (m) a ball goes that is told of. */
const TOLD = 0.05;

/** What a ball meets at the hoop or the peg `id`. */
const postOf = (id: string | null): string =>
    id === null ? "a wire" : id === "peg" ? nameOf(id) : `a wire of ${nameOf(id)}`;

/** Something a ball did, in plain words, and when (s from the end of the strike). */
interface Said {
    readonly at: number;
    readonly says: string;
}

/**
 * What a ball did at each hoop and the peg, in order: only the last of it at each, and whether off the wire. `inHand`: it
 * was put where it lay for a croquet stroke, which starts no hoop (Law 20.4.2).
 */
function sayDeeds({ deeds, partway }: Pick<CourtBall, "deeds" | "partway">, inHand: boolean): Said[] {
    const say = (id: string): string => {
        const did = new Set(deeds.filter((d) => d.id === id).map((d) => d.did));
        const name = nameOf(id);
        const off = did.has("hit") ? " off the wire" : "";
        if (did.has("ran")) {
            return `running ${name}${off}`;
        }
        if (did.has("finished")) {
            return `finishing its run of ${name}${off}`;
        }
        if (did.has("jaws")) {
            return `stopping in the jaws of ${name}${partway?.id === id ? ", partway through running it" : ""}`;
        }
        if (did.has("back")) {
            return `coming back out of ${name}${off}, which it has to run from the start again`;
        }
        if (did.has("through")) {
            const why = inHand
                ? "which it has not run, for it was placed there"
                : "which it has run only if it went in from the other side";
            return `coming out of ${name}${off}, ${why}`;
        }
        return did.has("crown") ? `into the top of ${name}, which is not played` : `hitting ${postOf(id)}`;
    };
    return deeds
        .filter(({ id }, k) => deeds.findIndex((d) => d.id === id) === k)
        .map(({ id, at }) => ({ at, says: say(id) }));
}

/** The balls that ball `i` of a frame hit. */
const sayHits = (hits: readonly BallHit[], i: number, names: readonly string[]): Said[] =>
    hits.flatMap(({ balls: [by, other], at }) =>
        by === i ? [{ at, says: `hitting ${names[other] ?? "another ball"}` }] : [],
    );

/** What a shot came to, in plain words, and the Laws or Rules it came up against. */
export interface Telling {
    readonly said: readonly string[];
    readonly rules: readonly Rule[];
    /** Whether any of it was a fault beyond doubt. */
    readonly fault: boolean;
    /** The one of `said` that is what a fault leads to in a game, if any: a match asks it instead. */
    readonly leads?: string;
}
export const NOTHING_SAID: Telling = { said: [], rules: [], fault: false };

/** One thing said of a shot, the rule it is said by, and whether it is a fault beyond doubt. */
interface Told {
    readonly says: string;
    readonly rule: Rule | null;
    readonly fault: boolean;
}

const tellingOf = (told: readonly Told[]): Telling => ({
    said: told.map(({ says }) => says),
    rules: told
        .flatMap(({ rule }) => (rule === null ? [] : [rule]))
        .filter(({ name }, i, all) => all.findIndex((r) => r.name === name) === i),
    fault: told.some(({ fault }) => fault),
});

/** A fault on `breach` in plain words; nothing where `code` has no such fault. */
function faultOn(breach: Breach, what: string, code: Code, ifSeen = false): Told[] {
    const rule = ruleOn(breach, code);
    const says = `A fault${ifSeen ? " if it is seen or heard" : ""} (${rule?.name}): ${what}.`;
    return rule === null ? [] : [{ says, rule, fault: !ifSeen }];
}

/** What a fault beyond doubt among `told` leads to in a game. */
function afterFault(told: readonly Told[], code: Code): Told[] {
    const rule = ruleOn("after", code);
    const says =
        code === "association"
            ? "In a game your turn ends, and your opponent chooses whether the balls go back"
            : "In a game the other side chooses whether the balls go back, and then plays";
    return told.some(({ fault }) => fault) ? [{ says: `${says} (${rule?.name}).`, rule, fault: false }] : [];
}

const leadsTo = ([after]: readonly Told[]): Pick<Telling, "leads"> =>
    after === undefined ? {} : { leads: after.says };

/** What `fault` was in a stroke, `joined` where it was played with balls touching. */
function tellFault({ law, id, ifSeen }: ToldFault, joined: boolean, code: Code): Told[] {
    const [breach, what] = (
        {
            "29.1.5": ["edge", "the mallet hit the ball with its edge"],
            "29.1.6": [joined ? "twiceJoined" : "twice", "the mallet hit the ball twice"],
            "29.1.7": ["pushed", "the mallet was still pushing the ball as it met another ball"],
            "29.1.8": ["crushed", `the ball was crushed against ${postOf(id)}, the mallet still on it`],
            "29.1.9": ["pinned", `the ball lay touching ${postOf(id)} and was hit into it`],
            "29.1.10": [
                "shaken",
                `the mallet hit ${id === null ? "a hoop" : nameOf(id)}, which moved or shook a ball lying by it`,
            ],
            "29.1.11": ["other", "the mallet touched another ball"],
            "29.1.13": ["unmoved", "the croqueted ball did not move"],
        } as const
    )[law];
    // Golf croquet goes by what is more likely than not (GC Rule 11.3.1).
    return faultOn(breach, what, code, ifSeen && code === "association");
}

/** What the mallet came against on its way back. */
export type Touched = Pick<InWay, "name" | "ball" | "leaning">;

/** The mallet having touched another ball on its way back, or shaken one by hitting what it leans on. */
function tellTouched(touched: Touched | null, code: Code): Told[] {
    if (touched === null) {
        return [];
    }
    const { name, ball, leaning } = touched;
    if (ball !== null) {
        return faultOn("other", `the mallet touched ${name} on its way back`, code);
    }
    const shook = `the mallet hit ${name} on its way back, which shook ${leaning.join(" and ")} leaning on it`;
    return leaning.length === 0 ? [] : faultOn("shaken", shook, code);
}

function tellFaults({ faults, ballReturns, sample }: FramedPlay, joined: boolean, code: Code): Told[] {
    const crushed = faults.some(({ law }) => law === "29.1.9");
    // A ball hit into the wire it lay touching is against it under the mallet as well: one crush, told once.
    const told = faults.filter(({ law }) => !(crushed && law === "29.1.8"));
    return [
        ...told.flatMap((fault) => tellFault(fault, joined, code)),
        ...(sample.reason === "impact-cap" ? faultOn("held", "the mallet stayed on the ball", code) : []),
        ...(ballReturns && !faults.some(({ law }) => law === "29.1.6")
            ? faultOn(
                  joined ? "twiceJoined" : "twice",
                  "the ball came back on to the mallet, which would have hit it again",
                  code,
              )
            : []),
    ];
}

/** What the mallet hit without moving a ball by it. */
function tellBars({ malletMeets, malletEarly, faults }: FramedPlay): Told[] {
    const names = (ids: readonly string[]): string => ids.map(nameOf).join(" and ");
    const harmless = malletMeets.filter(
        (id) => !malletEarly.includes(id) && !faults.some((f) => f.law === "29.1.10" && f.id === id),
    );
    const said = [
        ...(harmless.length === 0 ? [] : [`The mallet hit ${names(harmless)}, which is no fault by itself.`]),
        ...(malletEarly.length === 0
            ? []
            : [`The mallet met ${names(malletEarly)} on its way to the ball: the shot is played as if it had not.`]),
    ];
    return said.map((says) => ({ says, rule: null, fault: false }));
}

/** What the mallet did wrong in the stroke `framed`, each fault once. */
export const sayFaults = (framed: FramedPlay, joined = false, code: Code = "association"): readonly string[] =>
    tellingOf(tellFaults(framed, joined, code)).said;

/**
 * Whether damage to the lawn is a fault in `play`: in association croquet where it is hampered, meant to jump or among a
 * group of balls, which two alone are not (Laws 29.1.14 and 29.2.3), and in golf croquet always (GC Rule 11.2.10).
 */
const careful = ({ extras }: Played, { hampered }: FramedPlay, code: Code): boolean =>
    code === "golf" || hampered || extras.away === true || extras.jump === true || extras.third !== undefined;

/** Whether a shot was refused for the mallet going into the ground before the ball, and not for the app's own limits. */
export const inGround = (refused: string): boolean => refused.includes("the head is in the turf");

/** What a swing that did not get to the ball comes to by `code`, and whether it is the player's shot all the same. */
export function tellMiss(
    said: readonly string[],
    code: Code,
    touched: Touched | null = null,
): Telling & { counts: boolean } {
    const faults = tellTouched(touched, code);
    const rule = ruleOn("missed", code);
    const counts = code === "association" || faults.length > 0;
    const says = counts
        ? `It counts as your shot (${rule?.name}).`
        : `It is not a stroke (${rule?.name}): swing again.`;
    const after = faults.length > 0 ? afterFault(faults, code) : [{ says, rule, fault: false }];
    const told = tellingOf([...faults, ...after]);
    return { ...told, ...(faults.length > 0 ? leadsTo(after) : {}), said: [...said, ...told.said], counts };
}

/**
 * What came of `play` as `framed` in plain words by `code`, its balls named as a frame lists them, the mallet having
 * come against `touched` on its way back.
 */
export function tellPlay(
    play: Played,
    framed: FramedPlay,
    names: readonly string[],
    code: Code,
    touched: Touched | null = null,
): Telling {
    if (framed.rejected !== null) {
        return { ...NOTHING_SAID, said: [`The app cannot play that shot: ${framed.rejected}.`] };
    }
    const [first, last] = [framed.frames[0], framed.frames.at(-1)];
    const listed = (frame: typeof first) => [...(frame?.lawn ?? []), ...(frame?.others ?? [])];
    const from = listed(first);
    const joined = play.type !== "single-ball";
    const said = listed(last).flatMap((to, i) => {
        const was = from[i] ?? to;
        const far = Math.hypot(to.along - was.along, to.across - was.across);
        const [name, did] = [names[i] ?? "A ball", framed.court?.[i]];
        const left = did?.left == null ? "" : ", and off the court";
        const named = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
        const deeds = did === undefined ? [] : sayDeeds(did, i === 0 && joined);
        const all = [...sayHits(framed.hits, i, names), ...deeds].sort((a, b) => a.at - b.at).map(({ says }) => says);
        const doing = all.length === 0 ? "" : `, ${all.join(" and ")}`;
        return far < TOLD ? [] : [`${named} went ${far.toFixed(1)} m${doing}${left}.`];
    });
    const before = tellTouched(touched, code);
    // What stopped the mallet on its way back is not told of again as met on the way through.
    const stoppedAt = (id: string | null): boolean => id !== null && nameOf(id) === touched?.name;
    const again = ({ law, id }: ToldFault): boolean => before.length > 0 && law === "29.1.10" && stoppedAt(id);
    const through = { ...framed, faults: framed.faults.filter((fault) => !again(fault)) };
    const known = framed.malletEarly.filter(stoppedAt);
    const unsaid = (id: string): boolean => !known.includes(id);
    const bars = {
        ...framed,
        malletMeets: framed.malletMeets.filter(unsaid),
        malletEarly: framed.malletEarly.filter(unsaid),
    };
    const faults = [...before, ...tellFaults(through, joined, code)];
    const after = afterFault(faults, code);
    const told = tellingOf([...faults, ...after, ...tellBars(bars), ...tellTurf(play, framed, code)]);
    return { ...told, ...leadsTo(after), said: [...said, ...told.said] };
}

/** A mallet that went into the lawn. */
function tellTurf(play: Played, framed: FramedPlay, code: Code): Told[] {
    if (framed.sample.klass !== "turf") {
        return [];
    }
    const deep = Math.max(1, Math.round(-1000 * Math.min(...framed.frames.map(({ low }) => low))));
    const rule = careful(play, framed, code) ? ruleOn("turf", code) : null;
    const fault = rule === null ? "" : `: a fault, if the mark could affect a later shot (${rule.name})`;
    return [{ says: `The mallet dug ${deep} mm into the lawn${fault}.`, rule, fault: false }];
}

/** What came of `play` as `framed`, as association croquet has it. */
export const sayPlay = (play: Played, framed: FramedPlay, names: readonly string[]): readonly string[] =>
    tellPlay(play, framed, names, "association").said;
