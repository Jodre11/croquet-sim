/** The lawn kept between visits (rehearsal design §7): read back whole, and dropped where it is not one to go on with. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    AC_FIRST,
    COURT,
    GC_FIRST,
    GC_WAITING,
    MATCH_START,
    aimedAt,
    aimedFrom,
    croquetFrom,
    draggedTo,
    liesOf,
    offCourt,
    relaid,
    struckBy,
    type Laid,
} from "../../src/lab/index";
import { uprightsOf } from "../../src/engine/world";
import { keepLawn, savedLawn, textOf } from "../../src/viewer/keptLawn";
import { withBalls } from "../../src/viewer/balls";

const start: Laid = {
    place: AC_FIRST,
    aim: { type: "single-ball", split: 0 },
    others: MATCH_START.slice(1),
    order: [0, 1, 2, 3],
    partway: [],
};
const open: Laid = {
    ...start,
    place: { x: 10, y: 10, bearing: 1 },
    others: [
        { x: 10, y: 14 },
        { x: 15, y: 20 },
        { x: 20, y: 25 },
    ],
};
const pair = { ...(croquetFrom(open, 1) as Laid), partway: [] };
const [hoop] = COURT.hoops as [(typeof COURT.hoops)[number], ...unknown[]];

let store: Map<string, string>;
beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
    });
});
afterEach(() => vi.unstubAllGlobals());

const backAs = (laid: Laid, lawn = 10) => {
    keepLawn(textOf({ laid, lawn }));
    return savedLawn();
};
/** The text of `open`, with what is in `damage` in place of its own. */
const damaged = (damage: Record<string, unknown>): string =>
    JSON.stringify({ ...JSON.parse(textOf({ laid: open, lawn: 10 })), ...damage });
const read = (text: string) => {
    store.set("lawn", text);
    return savedLawn();
};

describe("a lawn kept and read back", () => {
    it("has the balls just where they were, the aim and the speed", () => {
        for (const laid of [start, open, struckBy(open, 2), pair, aimedAt(pair, pair.place.bearing + 1)]) {
            const back = backAs({ partway: [], ...laid }, 14);
            expect(back?.lawn).toBe(14);
            expect(liesOf(back?.laid as Laid)).toEqual(liesOf(laid));
            expect(back?.laid.place).toEqual(laid.place);
            expect(back?.laid.order).toEqual(laid.order);
            expect(back?.laid.aim.split).toBe(laid.aim.split);
        }
    });

    it("has a cannon of three and of four, a bombard and a ball aimed at", () => {
        const drag = (laid: Laid, i: number): Laid => ({
            ...draggedTo(laid, laid, i, liesOf(laid)[1] as { x: number; y: number }, 0.15),
            partway: [],
        });
        const three = drag(pair, 2);
        const four = drag(three, 3);
        expect(four.aim.third?.fourth).toBeDefined();
        const bombard = { partway: [], ...relaid(pair, withBalls(pair.aim, "bombard")) };
        const rush = { partway: [], ...relaid(open, withBalls(open.aim, "rush")) };
        expect(rush.aim.rush).toBeDefined();
        for (const laid of [three, four, bombard, rush]) {
            expect(liesOf(backAs(laid)?.laid as Laid)).toEqual(liesOf(laid));
        }
    });

    it("has a ball in the jaws still partway through its hoop", () => {
        const at = { x: hoop.centre.x, y: hoop.centre.y };
        const jaws: Laid = {
            ...open,
            place: { ...at, bearing: 0 },
            partway: [{ id: hoop.id, way: 1, ...at }],
        };
        expect(backAs(jaws)?.laid.partway).toEqual(jaws.partway);
    });

    it("has golf croquet's balls still off the lawn, and one from before they could be", () => {
        const { aim, partway } = start;
        const gc: Laid = { place: GC_FIRST, aim, others: [], order: [0], partway: partway ?? [], waiting: GC_WAITING };
        for (const laid of [gc, struckBy(gc, 2, "golf")]) {
            expect(offCourt(backAs(laid)?.laid as Laid)).toEqual(offCourt(laid));
        }
        expect(read(damaged({ waiting: undefined }))?.laid.waiting).toEqual([]);
        const off = { x: 20, y: 9, ball: 1, yard: null };
        for (const waiting of [
            [off],
            [{ ...off, ball: 0 }, off],
            [
                { ...off, ball: 0 },
                { ...off, ball: 0 },
            ],
            [{ ...off, ball: 0, x: -3 }],
            [{ ...off, ball: 0, yard: "north" }],
            [{ ...off, ball: 0, yard: undefined, corner: "IV" }],
        ]) {
            expect(read(damaged({ waiting }))).toBeNull();
        }
        // Kept before a ball could be sent to a side of the lawn.
        for (const [corner, yard] of [
            [true, "corner"],
            [false, null],
        ]) {
            const waiting = [{ x: 20, y: 9, ball: 0, corner }];
            expect(read(damaged({ waiting }))?.laid.waiting).toEqual([{ x: 20, y: 9, ball: 0, yard }]);
        }
    });

    it("leaves the hoop ahead and the shot's own ways to be worked out again", () => {
        const aim = { ...aimedFrom(start.aim, start.place), away: true };
        expect(aim.goal).toBeDefined();
        expect(backAs({ ...start, aim })?.laid.aim).toEqual(start.aim);
    });
});

describe("a lawn not to be gone on with", () => {
    it("is none, where nothing was kept or nothing can be", () => {
        expect(savedLawn()).toBeNull();
        const refused = (): never => {
            throw new Error("refused");
        };
        vi.stubGlobal("localStorage", { getItem: refused, setItem: refused });
        expect(() => keepLawn(textOf({ laid: open, lawn: 10 }))).not.toThrow();
        expect(savedLawn()).toBeNull();
    });

    it("is dropped where it is damaged", () => {
        expect(read(damaged({}))).not.toBeNull();
        const whole = textOf({ laid: open, lawn: 10 });
        for (const text of [
            ...["", "null", "[]", "7", "{}", whole.slice(0, -9)],
            ...[
                { version: 2 },
                { lawn: 11 },
                { lawn: "10" },
                { place: { x: 10, y: 10 } },
                { place: { x: null, y: 10, bearing: 0 } },
                { order: [0, 1, 2] },
                { order: [0, 1, 1, 3] },
                { order: [0, 1, 2, 4] },
                { others: null },
                { others: open.others?.slice(1) },
                { others: [...(open.others ?? []), { x: 3, y: 3 }] },
                { partway: [{ id: "9", way: 1, x: 10, y: 10 }] },
                { partway: [{ id: hoop.id, way: 0, x: 10, y: 10 }] },
            ].map(damaged),
        ]) {
            expect(read(text), text).toBeNull();
        }
    });

    it("is dropped where the balls cannot lie so", () => {
        const first = (x: number, y: number) => ({ others: [{ x, y }, ...(open.others ?? []).slice(1)] });
        const wire = uprightsOf(hoop, COURT.ballUpright)[0].centre;
        const { x, y } = COURT.peg.centre;
        for (const [why, damage] of Object.entries({
            "off the lawn": first(-1, 14),
            "past its far end": first(10, 40),
            "in another ball": first(10.05, 10),
            "in the peg": first(x, y),
            "in a wire": first(wire.x, wire.y),
            "the striker's off it": { place: { x: 10, y: -0.2, bearing: 0 } },
        })) {
            expect(read(damaged(damage)), why).toBeNull();
        }
    });

    it("is dropped where they are joined as the app does not join them", () => {
        const text = JSON.parse(textOf({ laid: pair, lawn: 10 })) as Record<string, unknown>;
        const others = open.others?.slice(2);
        for (const damage of [
            { split: 2 },
            { others, third: { apart: 0.05, turn: 0 } },
            { others, third: { apart: 3, turn: 3 } },
            { others, third: { apart: 0, turn: 3 } },
            { others: [], third: { apart: 3, turn: 0, fourth: { on: "striker", turn: 0 } } },
        ]) {
            expect(read(JSON.stringify({ ...text, ...damage })), JSON.stringify(damage)).toBeNull();
        }
        expect(read(damaged({ rush: { ahead: 0.1, cut: 0 }, others }))).toBeNull();
    });

    it("leaves the last that could be, where one that could not is to be kept", () => {
        backAs(open);
        keepLawn(textOf({ laid: { ...open, place: { ...COURT.peg.centre, bearing: 0 } }, lawn: 10 }));
        expect(savedLawn()?.laid.place).toEqual(open.place);
    });
});
