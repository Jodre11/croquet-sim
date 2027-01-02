/** The players kept from one match to the next (golf croquet design §8). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Holding } from "../../src/viewer/grips";
import {
    NAME_MOST,
    keepPlayers,
    named,
    savedPlayers,
    withPlayer,
    withoutPlayer,
    type Player,
} from "../../src/viewer/match/players";

const HELD: Holding = { grip: "standard", topHand: "left", style: "centre" };
const ANN: Player = { name: "Ann", holding: HELD };
const BOB: Player = { name: "Bob", holding: { grip: "irish", topHand: "right", style: "side" } };

let store: Map<string, string>;
beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
    });
});
afterEach(() => vi.unstubAllGlobals());

describe("the saved players", () => {
    it("are kept with how each holds the mallet, by name, and none to begin with", () => {
        expect(savedPlayers()).toEqual([]);
        keepPlayers(withPlayer(withPlayer([], BOB), ANN));
        expect(savedPlayers()).toEqual([ANN, BOB]);
        keepPlayers([{ ...ANN, handicap: -2 }]);
        expect(savedPlayers()).toEqual([{ ...ANN, handicap: -2 }]);
    });

    it("have one of each name, however it is typed, the last saved", () => {
        const changed: Player = { name: "ann", holding: { ...HELD, grip: "solomon" } };
        expect(withPlayer([ANN, BOB], changed)).toEqual([changed, BOB]);
        expect(named([ANN, BOB], " BOB ")).toBe(BOB);
        expect(named([ANN, BOB], "Cat")).toBeUndefined();
    });

    it("are forgotten one at a time", () => {
        expect(withoutPlayer([ANN, BOB], "ann")).toEqual([BOB]);
    });

    it("are none where what was kept is damaged", () => {
        const read = (kept: unknown): readonly Player[] => {
            store.set("croquet-sim.players", typeof kept === "string" ? kept : JSON.stringify(kept));
            return savedPlayers();
        };
        for (const kept of [
            "{",
            { version: 2, players: [ANN] },
            { version: 1, players: ANN },
            { version: 1, players: [{ ...ANN, name: "" }] },
            { version: 1, players: [{ ...ANN, handicap: 21 }] },
            { version: 1, players: [{ ...ANN, holding: { ...HELD, grip: "none" } }] },
        ]) {
            expect(read(kept)).toEqual([]);
        }
        const long = { ...ANN, name: "A".repeat(NAME_MOST + 1) };
        expect(read({ version: 1, players: [long] })[0]?.name).toHaveLength(NAME_MOST);
    });
});
