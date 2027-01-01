import { describe, expect, it } from "vitest";
import type { FramedPlay } from "../../src/lab/frames";
import type { Played } from "../../src/lab/setUp";
import { FAULT_LAW_KEYS } from "../../src/reference/index";
import { lawAndLimits } from "../../src/viewer/laws";
import { lawsBehind, sayFaults } from "../../src/viewer/swung";

const SINGLE = { type: "single-ball", extras: {} } as unknown as Played;
const ROLL = { type: "half-roll", extras: {} } as unknown as Played;
const framed = (over: Partial<FramedPlay>): FramedPlay =>
    ({
        rejected: null,
        faults: [],
        ballReturns: false,
        hampered: false,
        sample: { reason: null, klass: null },
        ...over,
    }) as unknown as FramedPlay;

describe("the Law behind a fault", () => {
    it("is told by its words, without what was left out of them, and where it is published", () => {
        const [law] = lawAndLimits("29.1.10");
        expect(law?.lead).toBe("It is a fault if the striker");
        expect(law?.words).toMatch(/^moves or shakes a ball at rest/);
        for (const key of FAULT_LAW_KEYS) {
            for (const { words, source } of lawAndLimits(key)) {
                expect(words, key).not.toMatch(/\[|if the striker: |;$|^$/);
                expect(source, key).toMatch(/^https:\/\/worldcroquet\.org\/.*\.pdf$/);
            }
        }
    });

    it("comes with those that limit it", () => {
        expect(lawAndLimits("29.1.5").map(({ key }) => key)).toEqual(["29.1.5", "29.2.3"]);
    });

    it("is the one for the kind of stroke, each once", () => {
        const twice = framed({ faults: [{ law: "29.1.6", id: null, ifSeen: false }], ballReturns: true });
        expect(lawsBehind(SINGLE, twice)).toEqual(["29.1.6.2"]);
        expect(lawsBehind(ROLL, twice)).toEqual(["29.1.6.1"]);
        expect(lawsBehind(SINGLE, framed({}))).toEqual([]);
    });

    it("is there for a mark on the lawn only where that may be a fault", () => {
        const dug = { sample: { reason: null, klass: "turf" } } as unknown as Partial<FramedPlay>;
        expect(lawsBehind(SINGLE, framed(dug))).toEqual([]);
        expect(lawsBehind(SINGLE, framed({ ...dug, hampered: true }))).toEqual(["29.1.14"]);
    });

    it("is numbered in what is said of the fault", () => {
        expect(sayFaults(framed({ faults: [{ law: "29.1.10", id: "2", ifSeen: false }] }))).toEqual([
            "A fault: the mallet hit hoop 2, which moved or shook a ball lying by it (Law 29.1.10).",
        ]);
    });
});
