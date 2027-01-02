/**
 * How many extra strokes each player has in a handicap game of golf croquet, by the WCF Rules, 6th edition, Rules 20.2 and
 * 20.3 and Appendix 3. Design: docs/superpowers/specs/2027-01-02-extra-strokes-design.md.
 */
import type { Length, Side } from "./golf";

/** The handicaps there may be, from the strongest player to the weakest (Rule 20.1.2). */
export const HANDICAPS = { least: -6, most: 20 } as const;

/** One number for each of a side's players. */
export type ByPlayer = readonly number[];

/** Table 1: the strokes in a game for two, by the handicaps' difference from 1. In 13 points they are the difference. */
const SINGLES: Readonly<Record<Exclude<Length, 13>, readonly number[]>> = {
    7: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14],
    19: [1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 20, 22, 23, 25, 26, 28, 29, 31, 32, 34, 35, 37, 38],
};

/** Table 2: the strokes in a game for four, the same way. In 13 points they are half the difference, rounded up. */
const DOUBLES: Readonly<Record<Exclude<Length, 13>, readonly number[]>> = {
    7: [0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7],
    19: [1, 1, 2, 3, 4, 4, 5, 6, 7, 7, 8, 9, 10, 10, 11, 12, 12, 13, 14, 15, 15, 16, 17, 18, 18, 19],
};

const inSingles = (off: number, length: Length): number => (length === 13 ? off : (SINGLES[length][off - 1] ?? 0));
const inDoubles = (off: number, length: Length): number =>
    length === 13 ? Math.ceil(off / 2) : (DOUBLES[length][off - 1] ?? 0);

interface One {
    readonly side: Side;
    readonly part: number;
    readonly handicap: number;
}

/**
 * The extra strokes that each player of two sides with such `handicaps` has in a game of `length` points. One against two,
 * which the Rules do not have, counts as two of the same handicap, and has both players' strokes (design §1, assumed).
 */
export function extrasFor(
    [first, second]: readonly [ByPlayer, ByPlayer],
    length: Length,
): readonly [ByPlayer, ByPlayer] {
    if (first.length === 1 && second.length === 1) {
        const off = (first[0] ?? 0) - (second[0] ?? 0);
        const strokes = inSingles(Math.abs(off), length);
        return [[off > 0 ? strokes : 0], [off < 0 ? strokes : 0]];
    }
    const two = (handicaps: ByPlayer, side: Side): readonly [One, One] => {
        const [one = 0, other = one] = handicaps;
        return [
            { side, part: 0, handicap: one },
            { side, part: handicaps.length - 1, handicap: other },
        ];
    };
    const sides = [two(first, 0), two(second, 1)] as const;
    const byStrength = (a: One, b: One): number => a.handicap - b.handicap;
    const [lowest] = sides.flat().sort(byStrength) as [One];
    const [rest] = sides[lowest.side].filter((one) => one !== lowest) as [One];
    const [stronger, weaker] = [...sides[lowest.side === 0 ? 1 : 0]].sort(byStrength) as [One, One];
    const pairs = [
        [lowest, weaker],
        [rest, stronger],
    ] as const;
    const received = pairs.map(([a, b]) => ({
        to: a.handicap > b.handicap ? a : b,
        off: Math.abs(a.handicap - b.handicap),
    }));
    // Half is taken off one of two partners whose halves are both odd (Rule 20.3.6): the stronger of them (assumed).
    const [one, other] = received as [(typeof received)[number], (typeof received)[number]];
    const both =
        one.to.side === other.to.side && received.every(({ off }) => off % 2 === 1 && inDoubles(off, length) > 0);
    const less = both ? (one.to.handicap < other.to.handicap ? one : other) : null;
    const strokesOf = (side: Side, part: number): number =>
        received
            .filter(({ to }) => to.side === side && to.part === part)
            .reduce(
                (sum, each) => sum + (each.off === 0 ? 0 : inDoubles(each.off - (each === less ? 1 : 0), length)),
                0,
            );
    return [first.map((_, part) => strokesOf(0, part)), second.map((_, part) => strokesOf(1, part))];
}
