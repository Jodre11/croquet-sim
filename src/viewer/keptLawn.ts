/**
 * The lawn as the player left it, kept on this device between visits: where the balls lie, the aim, which is the
 * striker's, and the lawn's speed. Design: docs/superpowers/specs/2027-01-01-rehearsal-design.md §7.
 */
import {
    BOMBARD_LEAST,
    BOMBARD_MOST,
    BOMBARD_TURN,
    COURT,
    GC_YARDS,
    CUT_MOST,
    RUSH_LEAST,
    SPLIT_MOST,
    TOUCHING,
    mayLie,
    type CourtPoint,
    type FourthBall,
    type From,
    type GcYard,
    type Laid,
    type Partway,
    type ThirdBall,
    type Waiting,
} from "../lab/index";
import type { Aim } from "../lab/setUp";
import { NAMES } from "./balls";
import { keep, read } from "./kept";
import { list, number, oneOf, readBack, refuse, thing, truth, type Found } from "./readBack";

/** The lawn's speeds to choose from (s). */
export const LAWNS = [6, 10, 14] as const;

/** A lawn as it is kept. */
export interface KeptLawn {
    readonly laid: Laid;
    /** Its speed (s). */
    readonly lawn: number;
}

const KEY = "lawn";
/** What the text is written as: one of another number is not read. */
const VERSION = 1;

/** `laid` as it is kept, without what the balls' places decide and what the shot does. */
export function writtenOf({ place, aim, others, order, partway, waiting }: Laid): Found {
    const { split, rush, third } = aim;
    return { place, joined: aim.type !== "single-ball", split, rush, third, others, order, partway, waiting };
}

/** `lawn` as text. */
export const textOf = ({ laid, lawn }: KeptLawn): string =>
    JSON.stringify({ version: VERSION, lawn, ...writtenOf(laid) });

/** Keeps `text`, a lawn's textOf, unless it is of one that could not be gone on with. */
export function keepLawn(text: string): void {
    if (lawnOf(text) !== null) {
        keep(KEY, text);
    }
}

/** The lawn kept on this device; null where there is none, or none that can be gone on with. */
export function savedLawn(): KeptLawn | null {
    const text = read(KEY);
    return text === null ? null : lawnOf(text);
}

const point = (value: unknown): CourtPoint => {
    const { x, y } = thing(value);
    return { x: number(x), y: number(y) };
};

function fourthOf(value: unknown): FourthBall {
    const { on, turn } = thing(value);
    return on === "croqueted" || on === "third"
        ? { on, turn: number(turn, -Math.PI, Math.PI) }
        : refuse("on no ball that it may be");
}

/** A cannon's third ball touches, with perhaps a fourth; one to bombard lies within its reach. */
function thirdOf(value: unknown): ThirdBall {
    const { apart, turn, fourth } = thing(value);
    return apart === TOUCHING
        ? {
              apart,
              turn: number(turn, -Math.PI, Math.PI),
              ...(fourth === undefined ? {} : { fourth: fourthOf(fourth) }),
          }
        : {
              apart: number(apart, BOMBARD_LEAST, BOMBARD_MOST),
              turn: number(turn, -BOMBARD_TURN, BOMBARD_TURN),
          };
}

function aimOf({ joined, split, rush, third }: Found): Aim {
    if (joined === true) {
        return {
            type: "drive",
            split: number(split, -SPLIT_MOST, SPLIT_MOST),
            ...(third === undefined ? {} : { third: thirdOf(third) }),
        };
    }
    if (rush === undefined) {
        return { type: "single-ball", split: 0 };
    }
    const { ahead, cut } = thing(rush);
    return {
        type: "single-ball",
        split: 0,
        rush: { ahead: number(ahead, RUSH_LEAST), cut: number(cut, -CUT_MOST, CUT_MOST) },
    };
}

function partwayOf(value: unknown): Partway {
    const { id, way } = thing(value);
    const hoop = COURT.hoops.find((h) => h.id === id) ?? refuse("no such hoop");
    return way === 1 || way === -1 ? { ...point(value), id: hoop.id, way } : refuse("no way through it");
}

function waitingOf(value: unknown): Waiting {
    const { ball, yard, corner } = thing(value);
    // Kept before a ball could be sent to a side of the lawn, it says only whether it waits for the corner.
    const from = yard === undefined ? (truth(corner) ? "corner" : null) : yard;
    return {
        ...point(value),
        ball: number(ball),
        yard: from === null ? null : oneOf<From>(from, [...(Object.keys(GC_YARDS) as GcYard[]), "baulk"]),
    };
}

/**
 * The balls that writtenOf wrote as `value`, each part checked; refused where the app could not have laid them so. Those
 * `out` have left the game.
 */
export function laidFrom(value: unknown, out: readonly number[] = []): Laid {
    const found = thing(value);
    const order = list(found["order"]).map((i) => number(i));
    // Kept before golf croquet's balls could wait off the lawn, it says nothing of them.
    const waiting = list(found["waiting"] ?? []).map(waitingOf);
    const off = waiting.map(({ ball }) => ball).filter((ball) => ball !== order[0]);
    const all = [...order, ...off, ...out];
    if (all.length !== NAMES.length || !NAMES.every((_, i) => all.includes(i)) || waiting.length > off.length + 1) {
        return refuse("not the four balls");
    }
    const laid: Laid = {
        place: { ...point(found["place"]), bearing: number(thing(found["place"])["bearing"]) },
        aim: aimOf(found),
        others: list(found["others"]).map(point),
        order,
        partway: list(found["partway"]).map(partwayOf),
        waiting,
    };
    return mayLie(laid, out.length) ? laid : refuse("not as balls may lie");
}

/** The speed `value` of a lawn, one of those to choose from. */
export const lawnSpeed = (value: unknown): number => LAWNS.find((speed) => speed === value) ?? refuse("no such speed");

/** The lawn that `text` has, each part of it checked; null where it is not one that the app could have laid. */
function lawnOf(text: string): KeptLawn | null {
    return readBack(text, (found) =>
        found["version"] === VERSION
            ? { laid: laidFrom(found), lawn: lawnSpeed(found["lawn"]) }
            : refuse("another version"),
    );
}
