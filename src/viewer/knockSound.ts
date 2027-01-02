/**
 * What a shot sounds like (knock sounds design §3): which of its knocks an ear picks out, how loud each is from the view,
 * and the sound of each, made here to measure as recordings do. Playing them is sounds.svelte.ts's.
 */
import type { Knock } from "../lab/frames";
import { onCourt, type Place } from "../lab/index";
import type { KnockKind } from "../lab/knocks";
import type { Camera } from "./scene";

/** One note of a knock: its pitch (Hz), its strength, and how long it takes to fall 20 dB (ms). */
type Note = readonly [hz: number, strength: number, falls: number];

/** Each kind's notes, and how bright it is beside the mallet's, from the films (design §5). */
const VOICES: Readonly<Record<KnockKind, { readonly bright: number; readonly notes: readonly Note[] }>> = {
    mallet: {
        bright: 1,
        notes: [
            [575, 0.5, 14],
            [727, 1, 11],
            [860, 0.8, 9],
            [1090, 0.7, 8],
            [1240, 0.9, 7],
            [1840, 0.4, 5],
            [2650, 0.3, 4],
            [3500, 0.2, 3],
        ],
    },
    ball: {
        bright: 0.94,
        notes: [
            [505, 0.5, 13],
            [586, 0.6, 12],
            [975, 1, 11],
            [1110, 0.7, 8],
            [1900, 0.3, 5],
            [2800, 0.25, 3],
        ],
    },
    hoop: {
        bright: 1,
        notes: [
            [480, 0.4, 24],
            [645, 0.7, 20],
            [715, 1, 18],
            [855, 0.9, 15],
            [1172, 0.7, 10],
            [1900, 0.3, 5],
            [2700, 0.25, 4],
        ],
    },
    peg: {
        bright: 1.18,
        notes: [
            [820, 0.4, 13],
            [1030, 0.9, 12],
            [1150, 1, 11],
            [1270, 0.8, 9],
            [1530, 0.7, 7],
            [2300, 0.35, 5],
            [3300, 0.25, 3],
        ],
    },
};

/** The speeds (m/s) the strikes measured were made at, all but a little: beyond them the sound is as at the nearer. */
const [SLOWEST, FASTEST] = [1, 9];

/**
 * The mean pitch (Hz) asked of a strike at `speed` (m/s). Those measured fit 625 + 355·ln(speed / 1.25); the steeper
 * slope makes up for the notes' overlap, so that the sound made measures as they do.
 */
const brightness = (speed: number): number => 625 + 445 * Math.log(Math.min(FASTEST, Math.max(SLOWEST, speed)) / 1.25);

const tilted = ([hz, strength]: Note, tilt: number): number => strength * (hz / 1000) ** tilt;

/** The mean pitch (Hz) of `notes`, each weighed by its power, with the higher made stronger by `tilt`. */
function meanOf(notes: readonly Note[], tilt: number): number {
    const powers = notes.map((note) => tilted(note, tilt) ** 2 * note[2]);
    return notes.reduce((sum, [hz], i) => sum + hz * (powers[i] as number), 0) / powers.reduce((a, b) => a + b, 0);
}

/** The tilt that has a knock of `kind` as bright as one at `speed` (m/s) is. */
function tiltOf(kind: KnockKind, speed: number): number {
    const { bright, notes } = VOICES[kind];
    let [low, high] = [-8, 8];
    for (let i = 0; i < 30; i++) {
        const middle = (low + high) / 2;
        [low, high] = meanOf(notes, middle) < bright * brightness(speed) ? [middle, high] : [low, middle];
    }
    return low;
}

/** How long a knock's sound is (s): by then it has fallen to nothing. */
const LASTS = 0.09;

/** The sound of a knock of `kind` closing at `speed` (m/s), at full size, `rate` samples to the second. */
export function soundOf(kind: KnockKind, speed: number, rate: number): Float32Array<ArrayBuffer> {
    const tilt = tiltOf(kind, speed);
    const out = new Float32Array(Math.round(LASTS * rate));
    for (const note of VOICES[kind].notes) {
        const [hz, , falls] = note;
        const size = tilted(note, tilt);
        for (let i = 0; i < out.length; i++) {
            const t = i / rate;
            out[i] = (out[i] as number) + size * Math.sin(2 * Math.PI * hz * t) * 10 ** ((-1000 * t) / falls);
        }
    }
    const most = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return out.map((v) => v / most);
}

/** Knocks no further apart than this (s) are heard as one: the closest of three tried by ear (the user, 2027-01-02). */
const AS_ONE = 0.005;

/** `knocks` as an ear has them: each with those that follow close on it, as fast as the fastest of them. */
export function joined(knocks: readonly Knock[]): Knock[] {
    const out: Knock[] = [];
    let last = -Infinity;
    for (const knock of knocks) {
        const before = out.at(-1);
        if (before !== undefined && knock.t - last <= AS_ONE) {
            out[out.length - 1] = { ...before, speed: Math.max(before.speed, knock.speed) };
        } else {
            out.push(knock);
        }
        last = knock.t;
    }
    return out;
}

/** How far (m) a standing player's ear is from a ball at the feet: nothing is heard from nearer, however close the view. */
const EAR = 1.7;
/** How loud, of 1, a knock at FASTEST is at the ear, and the least that is played. */
const [LOUDEST, FAINTEST] = [0.9, 0.003];

/** How far (m) the eye of `camera` is from `knock`, of a stroke at `place`. */
export function farFrom(camera: Camera, place: Place, { at }: Knock): number {
    const spot = onCourt(place, at);
    const { x, y } = camera.at;
    const eye = { x: x - camera.back * Math.sin(camera.bearing), y: y - camera.back * Math.cos(camera.bearing) };
    return Math.hypot(spot.x - eye.x, spot.y - eye.y, camera.up);
}

/** How loud, of 1, a knock at `speed` (m/s) is from `far` (m) away; 0 where it is too faint to hear. */
export function loudness(speed: number, far: number): number {
    const size = LOUDEST * Math.min(1, speed / FASTEST) * (EAR / Math.max(EAR, far));
    return size < FAINTEST ? 0 : size;
}

/** How long before it is heard (s) a knock is made ready, and how close (s) those are that are made ready together. */
const READY = 0.25;
const TOGETHER = 0.1;

/**
 * How many of `knocks`, from the one at `next`, are to be made ready at `now` (s), `waits` saying how long (s) until a
 * time in the shot, which is never shown faster than it goes. A rattle's are made ready at once, for the time between two
 * of them to be exact.
 */
export function readyFrom(knocks: readonly Knock[], next: number, now: number, waits: (t: number) => number): number {
    const first = knocks[next];
    if (first === undefined || first.t - now > READY || waits(first.t) > READY) {
        return 0;
    }
    const apart = knocks.slice(next + 1).findIndex(({ t }, i) => t - (knocks[next + i] as Knock).t > TOGETHER);
    return apart < 0 ? knocks.length - next : apart + 1;
}
