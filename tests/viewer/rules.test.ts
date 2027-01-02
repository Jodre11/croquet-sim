/** The Laws and Rules a shot is told by (faults by playing design). */
import { describe, expect, it } from "vitest";
import type { FramedPlay } from "../../src/lab/frames";
import { textBook } from "../../src/lab/index";
import type { Played } from "../../src/lab/setUp";
import { codeOf, ruleOn, type Breach } from "../../src/viewer/rules";
import { inGround, tellMiss, tellPlay, type Touched } from "../../src/viewer/swung";

const FAULTS: readonly Breach[] = [
    ...([
        "edge",
        "twice",
        "twiceJoined",
        "held",
        "pushed",
        "crushed",
        "pinned",
        "shaken",
        "other",
        "unmoved",
        "turf",
    ] as const),
];
const played = (type: Played["type"], extras: Played["extras"] = {}): Played => ({
    ...{ type, plan: textBook(type), power: 0.5, firmness: 0.6, extras },
});
const framed = (over: Partial<FramedPlay> = {}, klass: string | null = null): FramedPlay =>
    ({
        ...{ faults: [], hits: [], ballReturns: false, hampered: false, rejected: null, court: null },
        ...{ malletMeets: [], malletEarly: [] },
        ...{ frames: [{ low: -0.004 }], sample: { reason: null, klass } },
        ...over,
    }) as unknown as FramedPlay;
const RED: Touched = { name: "the red ball", ball: 1, leaning: [] };
const HOOP: Touched = { name: "hoop 2", ball: null, leaning: [] };
const twice = framed({ faults: [{ law: "29.1.6", id: null, ifSeen: false }] });

describe("a Law or a Rule to read", () => {
    it("has the wording of every fault in association croquet, and where to find it", () => {
        for (const breach of FAULTS) {
            const rule = ruleOn(breach, "association");
            expect(rule?.quotes[0]?.of).toBe(rule?.name);
            expect(rule?.quotes[0]?.words.length).toBeGreaterThan(40);
            expect(rule?.href).toBe(
                `https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf#page=${rule?.page}`,
            );
        }
    });

    it("has golf croquet's own for each, but for a croqueted ball, which it has none of", () => {
        for (const breach of FAULTS) {
            expect(ruleOn(breach, "golf")?.name ?? null).toEqual(
                breach === "unmoved" ? null : expect.stringMatching(/^Rule 11\.2\.\d+$/),
            );
        }
    });

    it("opens each of golf croquet's at the page it gives, the file having three before its first", () => {
        for (const [breach, page] of [
            ["missed", 25],
            ["twice", 49],
            ["shaken", 50],
            ["after", 51],
        ] as const) {
            const rule = ruleOn(breach, "golf");
            expect(rule?.page, breach).toBe(page);
            expect(rule?.href, breach).toMatch(new RegExp(`#page=${page + 3}$`));
        }
    });

    it("comes with the Laws that limit it", () => {
        const of = (breach: Breach) => ruleOn(breach, "association")?.quotes.map((quote) => quote.of.slice(4));
        expect(of("held")).toEqual(["29.1.6.3", "29.2.6", "29.2.4"]);
        expect(of("pushed")).toEqual(["29.1.7", "29.2.7", "29.2.4"]);
    });

    it("goes by association croquet unless the lawn is set for golf croquet alone", () => {
        expect([codeOf("both"), codeOf("association"), codeOf("golf")]).toEqual(["association", "association", "golf"]);
    });
});

describe("a fault, as each code has it", () => {
    it("is told with its number, and what it leads to once", () => {
        const law = tellPlay(played("single-ball"), twice, [], "association");
        expect(law.said).toEqual([
            "A fault (Law 29.1.6.2): the mallet hit the ball twice.",
            "In a game your turn ends, and your opponent chooses whether the balls go back (Law 29.3).",
        ]);
        expect(law.rules.map(({ name }) => name)).toEqual(["Law 29.1.6.2", "Law 29.3"]);
        expect(tellPlay(played("drive"), twice, [], "association").said[0]).toMatch(/Law 29\.1\.6\.1/);
        expect(tellPlay(played("single-ball"), twice, [], "golf").said).toEqual([
            "A fault (Rule 11.2.4): the mallet hit the ball twice.",
            "In a game the other side chooses whether the balls go back, and then plays (Rule 11.4).",
        ]);
    });

    it("is a ball moved by the mallet's hitting a hoop, but not the hitting of it", () => {
        const fault = { law: "29.1.10", id: "2", ifSeen: false } as const;
        const shook = framed({ malletMeets: ["2"], faults: [fault] });
        const first = (code: "association" | "golf") => tellPlay(played("single-ball"), shook, [], code);
        const what = "the mallet hit hoop 2, which moved or shook a ball lying by it.";
        expect(first("association").said[0]).toBe(`A fault (Law 29.1.10): ${what}`);
        expect(first("golf").said[0]).toBe(`A fault (Rule 11.2.9): ${what}`);
        expect(first("golf").said).toHaveLength(2);
        expect(tellPlay(played("single-ball"), framed({ malletMeets: ["2"] }), [], "association")).toEqual({
            said: ["The mallet hit hoop 2, which is no fault by itself."],
            rules: [],
            fault: false,
        });
        const early = framed({ malletMeets: ["2"], malletEarly: ["2"] });
        expect(tellPlay(played("single-ball"), early, [], "golf").said).toEqual([
            "The mallet met hoop 2 on its way to the ball: the shot is played as if it had not.",
        ]);
    });

    it("is a ball shaken on the way back, told once though the same hoop is hit on the way through", () => {
        const leaning = { ...HOOP, leaning: ["the blue ball", "the red ball"] };
        const faults = (id: string) => {
            const shaken = framed({ malletMeets: [id], faults: [{ law: "29.1.10", id, ifSeen: false }] });
            const { said } = tellPlay(played("single-ball"), shaken, [], "association", leaning);
            return said.filter((says) => says.startsWith("A fault"));
        };
        expect(faults("2")).toEqual([
            "A fault (Law 29.1.10): the mallet hit hoop 2 on its way back, which shook the blue ball and the red ball " +
                "leaning on it.",
        ]);
        expect(faults("3")).toHaveLength(2);
        const early = framed({ malletMeets: ["2"], malletEarly: ["2"] });
        expect(tellPlay(played("single-ball"), early, [], "association", HOOP).said).toEqual([]);
        expect(tellPlay(played("single-ball"), framed(), [], "association", HOOP)).toEqual({
            said: [],
            rules: [],
            fault: false,
        });
    });

    it("leads to nothing where there is none, or only one that may be seen", () => {
        expect(tellPlay(played("single-ball"), framed(), [], "association")).toEqual({
            said: [],
            rules: [],
            fault: false,
        });
        const push = framed({ faults: [{ law: "29.1.7", id: null, ifSeen: true }] });
        expect(tellPlay(played("single-ball"), push, [], "association").said).toHaveLength(1);
    });

    it("is a mark on the lawn in golf croquet always, and in association croquet not with two balls touching", () => {
        const dug = framed({}, "turf");
        const said = (play: Played, code: "association" | "golf") => tellPlay(play, dug, [], code).said.join();
        expect(said(played("single-ball"), "association")).toBe("The mallet dug 4 mm into the lawn.");
        expect(said(played("drive"), "association")).toBe("The mallet dug 4 mm into the lawn.");
        expect(said(played("single-ball", { jump: true }), "association")).toMatch(/a fault, if .*Law 29\.1\.14/);
        expect(said(played("single-ball"), "golf")).toMatch(/a fault, if .*Rule 11\.2\.10/);
    });
});

describe("a swing that did not get to the ball", () => {
    it("is the player's shot in association croquet, and no stroke in golf croquet", () => {
        expect(tellMiss(["Missed."], "association")).toMatchObject({
            said: ["Missed.", "It counts as your shot (Law 8.3.3)."],
            counts: true,
        });
        expect(tellMiss(["Missed."], "golf")).toMatchObject({
            said: ["Missed.", "It is not a stroke (Rule 6.3.2): swing again."],
            counts: false,
        });
    });

    it("is the player's shot in both where the mallet touched another ball", () => {
        for (const code of ["association", "golf"] as const) {
            const told = tellMiss(["Blocked."], code, RED);
            expect(told.counts).toBe(true);
            expect(told.said[1]).toMatch(/^A fault \(.*\): the mallet touched the red ball on its way back\.$/);
            expect(told.said).toHaveLength(3);
        }
    });

    it("is a fault in both where the mallet shook a ball by the hoop it leans on, but not by hitting the hoop", () => {
        const leaning = { ...HOOP, leaning: ["the red ball"] };
        const what = "the mallet hit hoop 2 on its way back, which shook the red ball leaning on it.";
        expect(tellMiss(["Blocked."], "association", leaning).said[1]).toBe(`A fault (Law 29.1.10): ${what}`);
        const golf = tellMiss(["Blocked."], "golf", leaning);
        expect(golf.said[1]).toBe(`A fault (Rule 11.2.9): ${what}`);
        expect(golf.counts).toBe(true);
        expect(tellMiss(["Blocked."], "golf", HOOP).counts).toBe(false);
        expect(tellMiss(["Blocked."], "association", HOOP).said.join()).not.toMatch(/fault/);
    });

    it("is one that the ground stopped, but not one that the app cannot play", () => {
        expect(inGround("the head is in the turf at contact: its lowest point is 0.01 m below it")).toBe(true);
        expect(inGround("a ball lies off the court")).toBe(false);
    });
});
