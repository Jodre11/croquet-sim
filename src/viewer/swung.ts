/**
 * The shot a player's own swing plays (shot played design §2): the stroke as set up, at the strength, on the line and as
 * far off the ball's middle as the mallet came through, and what came of it in plain words.
 */
import type { ToldFault } from "../lab/among";
import type { FaultLawKey } from "../reference/index";
import type { FramedPlay } from "../lab/frames";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { COURT, aimedAt, aimedFrom, nameOf, type Laid } from "../lab/index";
import type { CourtBall } from "../lab/court";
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

/**
 * What a ball did at each hoop and the peg, in order: only the last of it at each, and whether off the wire. `inHand`: it
 * was put where it lay for a croquet stroke, which starts no hoop (Law 20.4.2).
 */
function sayDeeds({ deeds, partway }: Pick<CourtBall, "deeds" | "partway">, inHand: boolean): string {
    const said = [...new Set(deeds.map(({ id }) => id))].map((id) => {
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
    });
    return said.length === 0 ? "" : `, ${said.join(" and ")}`;
}

/** Whether damage to the lawn is a fault in `play`: hampered, meant to jump, or a croquet stroke (Laws 29.1.14, 29.2.3). */
const careful = ({ type, extras }: Played): boolean =>
    type !== "single-ball" || extras.away === true || extras.jump === true;

/** A fault as it is told, and the Law it is under. */
interface Told {
    readonly said: string;
    readonly law: FaultLawKey;
}

/** What `fault` was, in plain words, in a stroke that is a croquet stroke or not. */
function tellFault({ law, id, ifSeen }: ToldFault, croquet: boolean): Told {
    const said = {
        "29.1.5": "the mallet hit the ball with its edge",
        "29.1.6": "the mallet hit the ball twice",
        "29.1.7": "the mallet was still pushing the ball as it met another ball",
        "29.1.8": `the ball was crushed against ${postOf(id)}, the mallet still on it`,
        "29.1.9": `the ball lay touching ${postOf(id)} and was hit into it`,
        "29.1.10": `the mallet hit ${id === null ? "a hoop" : nameOf(id)}, which moved or shook a ball lying by it`,
        "29.1.11": "the mallet touched another ball",
    }[law];
    return told(ifSeen ? "A fault if it is seen or heard" : "A fault", said, law === "29.1.6" ? twice(croquet) : law);
}

const told = (fault: string, said: string, law: FaultLawKey): Told => ({
    said: `${fault}: ${said} (Law ${law}).`,
    law,
});

/** The Law against hitting the ball twice. */
const twice = (croquet: boolean): FaultLawKey => (croquet ? "29.1.6.1" : "29.1.6.2");

/** What the mallet did wrong in the stroke `framed`, a croquet stroke or not, each fault once. */
function tellFaults({ faults, ballReturns, sample }: FramedPlay, croquet: boolean): Told[] {
    const crushed = faults.some(({ law }) => law === "29.1.9");
    // A ball hit into the wire it lay touching is against it under the mallet as well: one crush, told once.
    const all = faults.filter(({ law }) => !(crushed && law === "29.1.8")).map((fault) => tellFault(fault, croquet));
    if (sample.reason === "impact-cap") {
        all.push(told("A fault", "the mallet stayed on the ball", "29.1.6.3"));
    }
    if (ballReturns && !faults.some(({ law }) => law === "29.1.6")) {
        all.push(told("A fault", "the ball came back on to the mallet, which would have hit it again", twice(croquet)));
    }
    return all;
}

/** What the mallet did wrong in the stroke `framed` in plain words, each fault once. */
export const sayFaults = (framed: FramedPlay, croquet = false): string[] =>
    tellFaults(framed, croquet).map(({ said }) => said);

/** Whether the mallet's mark on the lawn may be a fault in `play`. */
const marred = (play: Played, framed: FramedPlay): boolean =>
    framed.sample.klass === "turf" && (careful(play) || framed.hampered);

/** The Laws behind the faults told of in `play` as `framed`, each once. */
export function lawsBehind(play: Played, framed: FramedPlay): FaultLawKey[] {
    if (framed.rejected !== null) {
        return [];
    }
    const laws = tellFaults(framed, play.type !== "single-ball").map(({ law }) => law);
    return [...new Set([...laws, ...(marred(play, framed) ? (["29.1.14"] as const) : [])])];
}

/** What the mallet hit, where that moved no ball and so is no fault. */
function sayHits({ malletMeets, malletEarly, faults }: FramedPlay): string[] {
    const names = (ids: readonly string[]): string => ids.map(nameOf).join(" and ");
    const harmless = malletMeets.filter(
        (id) => !malletEarly.includes(id) && !faults.some((f) => f.law === "29.1.10" && f.id === id),
    );
    return [
        ...(harmless.length === 0 ? [] : [`The mallet hit ${names(harmless)}, which is no fault by itself.`]),
        ...(malletEarly.length === 0
            ? []
            : [`The mallet met ${names(malletEarly)} on its way to the ball: the shot is played as if it had not.`]),
    ];
}

/** What came of `play` as `framed` in plain words, its balls named as a frame lists them. */
export function sayPlay(play: Played, framed: FramedPlay, names: readonly string[]): string[] {
    if (framed.rejected !== null) {
        return [`The shot cannot be played like that: ${framed.rejected}.`];
    }
    const [first, last] = [framed.frames[0], framed.frames.at(-1)];
    const listed = (frame: typeof first) => [...(frame?.lawn ?? []), ...(frame?.others ?? [])];
    const from = listed(first);
    const said = listed(last).flatMap((to, i) => {
        const was = from[i] ?? to;
        const far = Math.hypot(to.along - was.along, to.across - was.across);
        const [name, did] = [names[i] ?? "A ball", framed.court?.[i]];
        const left = did?.left == null ? "" : ", and off the court";
        const named = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
        const deeds = did === undefined ? "" : sayDeeds(did, i === 0 && play.type !== "single-ball");
        return far < TOLD ? [] : [`${named} went ${far.toFixed(1)} m${deeds}${left}.`];
    });
    const { klass } = framed.sample;
    const deep = Math.max(1, Math.round(-1000 * Math.min(...framed.frames.map(({ low }) => low))));
    const fault = marred(play, framed) ? ": a fault, if the mark could affect a later shot (Law 29.1.14)" : "";
    return [
        ...said,
        ...sayFaults(framed, play.type !== "single-ball"),
        ...sayHits(framed),
        ...(klass === "turf" ? [`The mallet dug ${deep} mm into the lawn${fault}.`] : []),
    ];
}
