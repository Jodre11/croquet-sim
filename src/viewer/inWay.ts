/**
 * What stands in the way of a backswing: a hoop, the peg or another ball (the user, 2026-12-31: a mallet is not to be
 * swung through one). The mallet goes back along the aim until its head or its shaft comes to it, and no further.
 */
import { COURT, CROWN, PEG, ballOf, fromAim, leansOn, liesOf, nameOf, type CourtPoint, type Laid } from "../lab/index";
import { NAMES } from "./balls";
import { DRIVE, LEVER, type Style } from "./cast";
import { EXTENSION, PEG_HEIGHT } from "./draw";
import { HALF_HEIGHT, HALF_LENGTH, HALF_WIDTH } from "./headScene";

const RADIUS = COURT.ball.radius;
/** Half the shaft's thickness (m), and how clear of a thing a player keeps the mallet: assumptions. */
const SHAFT = 0.0125;
const CLEARANCE = 0.005;
/** How finely it is looked for: along a wire (m), and as the mallet goes back (rad). */
const ALONG = 0.01;
const TURN = 0.005;

/** A round piece of something, from the ball's middle on the lawn: along the aim, to its left and up (m). */
interface Piece {
    readonly along: number;
    readonly across: number;
    readonly up: number;
    readonly radius: number;
}

interface Thing {
    readonly name: string;
    /** Which of the four balls it is; null for a hoop or the peg. */
    readonly ball: number | null;
    /** The balls that lean on a hoop or the peg, by name. */
    readonly leaning: readonly string[];
    readonly pieces: readonly Piece[];
}

/** The pieces of a round bar from `a` to `b`. */
function bar(a: Omit<Piece, "radius">, b: Omit<Piece, "radius">, radius: number): Piece[] {
    const count = Math.ceil(Math.hypot(b.along - a.along, b.across - a.across, b.up - a.up) / ALONG);
    return Array.from({ length: count + 1 }, (_, i) => {
        const part = (from: number, to: number): number => from + (i / count) * (to - from);
        return { along: part(a.along, b.along), across: part(a.across, b.across), up: part(a.up, b.up), radius };
    });
}

/** Everything on the court but the striker's ball, as the aim of `laid` has it. */
function thingsAbout(laid: Laid): Thing[] {
    const at = (p: CourtPoint, up: number): Omit<Piece, "radius"> => ({ ...fromAim(laid.place, p), up });
    const { peg } = COURT;
    const balls = liesOf(laid).map((lie, i) => {
        const ball = ballOf(laid, i);
        return { lie, ball, name: `the ${NAMES[ball] ?? "other"} ball` };
    });
    const leaning = (id: string) => balls.filter(({ lie }) => leansOn(COURT, id, lie)).map(({ name }) => name);
    return [
        ...COURT.hoops.map(({ id, centre, normal, innerWidth, uprightRadius: r }) => {
            const half = innerWidth / 2 + r;
            const [a, b] = [-half, half].map((out) => ({
                x: centre.x - out * normal.y,
                y: centre.y + out * normal.x,
            })) as [CourtPoint, CourtPoint];
            const top = CROWN + r;
            const pieces = [bar(at(a, 0), at(a, top), r), bar(at(b, 0), at(b, top), r), bar(at(a, top), at(b, top), r)];
            return { name: nameOf(id), ball: null, leaning: leaning(id), pieces: pieces.flat() };
        }),
        {
            name: nameOf(PEG),
            ball: null,
            leaning: leaning(PEG),
            pieces: bar(at(peg.centre, 0), at(peg.centre, PEG_HEIGHT + EXTENSION), peg.radius),
        },
        ...balls
            .slice(1)
            .map(({ lie, ...ball }) => ({ ...ball, leaning: [], pieces: [{ ...at(lie, RADIUS), radius: RADIUS }] })),
    ];
}

/** Whether a lowered mallet drawn `back` (rad) along the aim, swung in `style`, would be in `piece`. */
function meets(back: number, { along, across, up, radius }: Piece, { hands, lean, carry }: Style): boolean {
    // From the hands, which go back with it as far as they carry it, along the head and up the shaft from its middle.
    const [on, over] = [along - hands.along + carry * LEVER * back, up - hands.up];
    const turn = lean + (1 - carry) * back;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const [x, z] = [on * cos - over * sin, on * sin + over * cos + LEVER];
    const past = (value: number, half: number): number => Math.max(0, Math.abs(value) - half);
    const near = radius + CLEARANCE;
    const toHead = Math.hypot(past(x, HALF_LENGTH), past(across, HALF_WIDTH), past(z, HALF_HEIGHT));
    const toShaft = Math.hypot(x, across, past(z - LEVER / 2, LEVER / 2));
    return toHead < near || toShaft < near + SHAFT;
}

/** What stops a backswing, and how far back (rad) the mallet goes before it does. */
export interface InWay {
    readonly name: string;
    /** Which of the four balls it is, for the mallet may not touch one; null for a hoop or the peg. */
    readonly ball: number | null;
    /** The balls that lean on that hoop or the peg, by name, which hitting it shakes. */
    readonly leaning: readonly string[];
    readonly back: number;
}

/** What is in the way of a backswing in `style` at `laid`; null where the mallet goes as far back as arms take it. */
export function inWay(laid: Laid, style = DRIVE): InWay | null {
    // Nothing further from the hands than the mallet is long is ever met.
    const far = Math.abs(style.hands.along) + LEVER + 2 * HALF_LENGTH;
    const things = thingsAbout(laid).filter(({ pieces }) => pieces.some((p) => Math.hypot(p.along, p.across) < far));
    for (let back = 0; back <= style.highest; back += TURN) {
        const met = things.find(({ pieces }) => pieces.some((piece) => meets(back, piece, style)));
        if (met !== undefined) {
            const { name, ball, leaning } = met;
            return { name, ball, leaning, back: Math.max(0, back - TURN) };
        }
    }
    return null;
}
