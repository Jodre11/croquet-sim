/**
 * Who plays, and the players kept on this device from one match to the next, each with how they hold the mallet; any other
 * is a guest for the match (golf croquet design §8).
 */
import { GRIPS, STYLES, TOP_HANDS, type Grip, type Holding, type Style, type TopHand } from "../grips";
import { keep, read } from "../kept";
import { HANDICAPS } from "../../match/extras";
import { list, number, oneOf, readBack, refuse, thing } from "../readBack";

export interface Player {
    readonly name: string;
    /** How they hold the mallet. */
    readonly holding: Holding;
    /** Their golf croquet handicap, where they have been given one. */
    readonly handicap?: number;
}

/** The longest name kept. */
export const NAME_MOST = 24;

const KEY = "croquet-sim.players";
const VERSION = 1;

const keys = <T extends string>(choices: Readonly<Record<T, unknown>>): readonly T[] => Object.keys(choices) as T[];

/** The player that `value` was written as, each part checked. */
export function playerFrom(value: unknown): Player {
    const { name, holding, handicap } = thing(value);
    const { grip, topHand, style } = thing(holding);
    return {
        name: typeof name === "string" && name !== "" ? name.slice(0, NAME_MOST) : refuse("no name"),
        holding: {
            grip: oneOf<Grip>(grip, keys(GRIPS)),
            topHand: oneOf<TopHand>(topHand, keys(TOP_HANDS)),
            style: oneOf<Style>(style, keys(STYLES)),
        },
        ...(handicap === undefined ? {} : { handicap: number(handicap, HANDICAPS.least, HANDICAPS.most) }),
    };
}

/** `name` as it is told from others: however it is typed. */
const plain = (name: string): string => name.trim().toLocaleLowerCase();

/** The one of `players` called `name`, if any. */
export const named = (players: readonly Player[], name: string): Player | undefined =>
    players.find((player) => plain(player.name) === plain(name));

/** `players` with `player` among them, in the place of any of that name, by name. */
export const withPlayer = (players: readonly Player[], player: Player): readonly Player[] =>
    [...withoutPlayer(players, player.name), player].sort((a, b) => a.name.localeCompare(b.name));

/** `players` with none called `name`. */
export const withoutPlayer = (players: readonly Player[], name: string): readonly Player[] =>
    players.filter((player) => plain(player.name) !== plain(name));

/** Keeps `players` on this device, and no others. */
export const keepPlayers = (players: readonly Player[]): void =>
    keep(KEY, JSON.stringify({ version: VERSION, players }));

/** The players kept on this device; none where what was kept cannot be read. */
export function savedPlayers(): readonly Player[] {
    const text = read(KEY);
    const found =
        text === null
            ? null
            : readBack(text, ({ version, players }) =>
                  version === VERSION ? list(players).map(playerFrom) : refuse("another version"),
              );
    return (found ?? []).reduce(withPlayer, [] as readonly Player[]);
}
