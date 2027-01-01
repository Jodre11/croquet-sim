/**
 * What the Laws of Association Croquet and the Rules of Golf Croquet say of what can go wrong in a shot, for the player
 * to read once it has (docs/superpowers/specs/2027-01-01-faults-by-playing-design.md).
 */
import { lawsReference, type FaultLawKey } from "../reference/index";
import type { SetFor } from "./markers";

/** Which of the two a shot is told by. */
export type Code = "association" | "golf";

/** The code of a lawn set for `setFor`: for both games, association croquet's, whose strokes the app has all of. */
export const codeOf = (setFor: SetFor): Code => (setFor === "golf" ? "golf" : "association");

/** What can go wrong: each fault the app tells of, a ball that was not reached, and what follows a fault. */
export type Breach =
    | "edge"
    | "twice"
    | "twiceJoined"
    | "held"
    | "pushed"
    | "crushed"
    | "pinned"
    | "shaken"
    | "other"
    | "unmoved"
    | "turf"
    | "missed"
    | "after";

/** A Law or a Rule, for the player to read. */
export interface Rule {
    /** As it is referred to: "Law 29.1.6.2". */
    readonly name: string;
    /** What it comes to, in the app's own words. */
    readonly says: string;
    /** Its wording, and that of any that limit it, where the app has it. */
    readonly quotes: readonly { readonly of: string; readonly words: string }[];
    readonly book: string;
    /** The page it is on, as printed, and the published text opened there. */
    readonly page: number;
    readonly href: string;
}

interface Entry {
    readonly number: string;
    /** As printed. */
    readonly page: number;
    readonly says: string;
    readonly quoted?: readonly FaultLawKey[];
}

/** `before`: how many pages the file has before the one printed as 1. */
const BOOKS = {
    association: {
        kind: "Law",
        book: "The Laws of Association Croquet, 7th edition",
        url: "https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf",
        before: 0,
    },
    golf: {
        kind: "Rule",
        book: "The Rules of Golf Croquet, 6th edition",
        url: "https://croquet.org.nz/wp-content/uploads/2022/09/CNZ-2022-GC-Rules-web-high-res.pdf",
        before: 3,
    },
} as const;

const LAWS: Readonly<Record<Breach, Entry>> = {
    edge: {
        number: "29.1.5",
        page: 33,
        says: "Where the shot is hampered, meant to jump, or played with three or more balls touching, only the end face may hit it.",
        quoted: ["29.1.5", "29.2.3"],
    },
    twice: {
        number: "29.1.6.2",
        page: 34,
        says: "The mallet may hit your ball only once. After a roquet a second touch is let off.",
        quoted: ["29.1.6.2", "29.2.4"],
    },
    twiceJoined: {
        number: "29.1.6.1",
        page: 34,
        says: "The mallet may hit your ball only once. With balls touching it is a fault only if somebody sees the two hits.",
        quoted: ["29.1.6.1", "29.2.5", "29.2.4"],
    },
    held: {
        number: "29.1.6.3",
        page: 34,
        says: "The mallet must hit the ball and not go on pushing it for long enough to be seen or heard.",
        quoted: ["29.1.6.3", "29.2.6", "29.2.4"],
    },
    pushed: {
        number: "29.1.7",
        page: 34,
        says: "The mallet must have left your ball by the time your ball hits another.",
        quoted: ["29.1.7", "29.2.7", "29.2.4"],
    },
    crushed: {
        number: "29.1.8",
        page: 34,
        says: "Your ball must not be squeezed between the mallet and a wire or the peg.",
        quoted: ["29.1.8"],
    },
    pinned: {
        number: "29.1.9",
        page: 34,
        says: "A ball that lies touching a wire or the peg has to be hit away from it.",
        quoted: ["29.1.9"],
    },
    shaken: {
        number: "29.1.10",
        page: 34,
        says:
            "You may not move or shake a ball that lies still by hitting a hoop or the peg with the mallet. Hitting " +
            "one is no fault if it moves no ball.",
        quoted: ["29.1.10"],
    },
    other: {
        number: "29.1.11",
        page: 34,
        says: "The mallet may touch no ball but your own, on its way back as well as on its way through.",
        quoted: ["29.1.11"],
    },
    unmoved: {
        number: "29.1.13",
        page: 34,
        says: "In a croquet stroke the other ball has to move, or at least shake.",
        quoted: ["29.1.13"],
    },
    turf: {
        number: "29.1.14",
        page: 34,
        says: "Where the shot is hampered, meant to jump, or has three or more balls touching, the mallet must not harm the lawn.",
        quoted: ["29.1.14", "29.2.3"],
    },
    missed: {
        number: "8.3.3",
        page: 16,
        says:
            "A try at the ball that misses it, or does not get to it, has been played: it is your shot. Only a swing that " +
            "you stop or turn aside on purpose, touching nothing, may be started again (Law 8.4).",
    },
    after: {
        number: "29.3",
        page: 35,
        says:
            "After a fault your turn ends and points made by it do not count. Your opponent chooses whether the balls go " +
            "back to where they were or stay where they are.",
    },
};

const RULES: Readonly<Record<Exclude<Breach, "unmoved">, Entry>> = {
    edge: {
        number: "11.2.3",
        page: 49,
        says: "Near a hoop, the peg or another ball you have to take care that only the end face hits the ball.",
    },
    twice: { number: "11.2.4", page: 49, says: "The mallet may hit the ball once only, and not touch it again." },
    twiceJoined: {
        number: "11.2.4",
        page: 49,
        says: "The mallet may hit the ball once only. With balls touching it is a fault only if somebody sees the two hits.",
    },
    held: { number: "11.2.5", page: 49, says: "The mallet must hit the ball, and not stay on it." },
    pushed: {
        number: "11.2.6",
        page: 49,
        says: "The mallet must have left the ball by the time it touches another, unless the two were touching already.",
    },
    crushed: {
        number: "11.2.6",
        page: 49,
        says: "The mallet must have left the ball by the time it touches a hoop or the peg.",
    },
    pinned: {
        number: "11.2.7",
        page: 50,
        says: "A ball that lies touching a wire or the peg has to be hit away from it.",
    },
    shaken: {
        number: "11.2.9",
        page: 50,
        says:
            "You may not move or shake a ball that lies still by hitting a hoop or the peg with the mallet. Hitting " +
            "one is no fault if it moves no ball.",
    },
    other: {
        number: "11.2.8",
        page: 50,
        says: "The mallet may touch no ball but the one you mean to hit, on its way back as well as on its way through.",
    },
    turf: {
        number: "11.2.10",
        page: 50,
        says: "The mallet must not harm the lawn in a way that could put a later shot off, whatever the shot.",
    },
    missed: {
        number: "6.3.2",
        page: 25,
        says: "A swing that misses the ball, or does not get to it, is no stroke, so long as it was not a fault: swing again.",
    },
    after: {
        number: "11.4",
        page: 51,
        says:
            "After a fault the other side chooses whether the balls go back or stay, and then plays its next ball. You " +
            "do not play the shot again.",
    },
};

/** What `code` has on `breach`; null where it has nothing. */
export function ruleOn(breach: Breach, code: Code): Rule | null {
    const entry = code === "association" ? LAWS[breach] : breach === "unmoved" ? null : RULES[breach];
    if (entry === null) {
        return null;
    }
    const { kind, book, url, before } = BOOKS[code];
    const { number, page, says, quoted = [] } = entry;
    return {
        name: `${kind} ${number}`,
        says,
        quotes: quoted.map((key) => ({ of: `${kind} ${key}`, words: lawsReference.faults[key].quote })),
        book,
        page,
        href: `${url}#page=${page + before}`,
    };
}
