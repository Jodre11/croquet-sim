/**
 * The hammer shot: a striker facing away from the aim, against the Croquet Association's filmed hammers (Series E,
 * docs/superpowers/probes/compare/2026-12-26-hammers.md).
 */
import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { hammerStart } from "../../src/lab/hammer";
import { flightOf } from "../../src/lab/jump";
import { AWAY_BODY, AWAY_HOLD, mapSetup, textBook, type StrokeExtras } from "../../src/lab/play";

const DEG = Math.PI / 180;

function hammer(lean: number, power: number, extras: StrokeExtras = {}, drive = -0.5): FramedPlay {
    const { plan, extras: own } = hammerStart();
    return playFrames("single-ball", { ...plan, lean: lean * DEG, drive }, power, 1, 10, { ...own, ...extras });
}

const launch = (f: FramedPlay): { readonly speed: number; readonly angle: number } => {
    const d = f.departures[0] as { along: number; up: number };
    return { speed: Math.hypot(d.along, d.up), angle: Math.atan2(d.up, d.along) / DEG };
};

/** How often the face struck the ball: contacts parted by half a millisecond or more. */
function strikes(framed: FramedPlay): number {
    const on = framed.frames.filter((f) => f.face > 0).map((f) => f.t);
    return on.filter((t, i) => i === 0 || t - (on[i - 1] as number) >= 5e-4).length;
}

describe("the hammer shot", () => {
    it("is clean from its start values: struck once, the ball thrown up off the lawn", () => {
        const { plan, extras, power } = hammerStart();
        const framed = playFrames("single-ball", plan, power, 1, 10, extras);
        expect(framed.sample.klass).toBeNull();
        expect(strikes(framed)).toBe(1);
        expect(flightOf(framed)?.rise).toBeGreaterThan(0.05);
        expect(framed.sample.byLawn[10]?.range).toBeGreaterThan(7);
        expect(framed.sample.byLawn[10]?.range).toBeLessThan(10);
    });

    it("strikes the ball twice when brought down more steeply (Law 29.1.6.2)", () => {
        const { sample } = hammer(37, 1);
        expect(sample.klass).toBe("unlawful");
        expect(sample.reason).toBe("29.1.6.2");
    });

    it("squirts the ball out flat past 45°, as the referees' guidance warns", () => {
        const clean = launch(hammer(31, 1)).angle;
        const steep = launch(hammer(45, 1)).angle;
        expect(clean).toBeGreaterThan(20);
        expect(steep).toBeLessThan(6);
    });

    // Filmed: E4 (39°) and E5 (49°) are struck twice, E5's ball leaving at 15° and 3.4 m/s; E1 (67°) creeps off at 0.8 m/s.
    it("strikes twice at E4's and E5's leans and speeds, E5's ball leaving as filmed", () => {
        expect(strikes(hammer(39, 1.55, { up: -0.018 }, 0))).toBeGreaterThan(1);
        const e5 = hammer(49, 1.45, { up: -0.002 }, 0);
        expect(strikes(e5)).toBeGreaterThan(1);
        expect(Math.abs(launch(e5).angle - 15)).toBeLessThan(3);
    });

    it("pins the ball under E1's 67° mallet, struck again and again and hardly sent on", () => {
        const e1 = hammer(67, 1.4, { up: -0.009 }, 0);
        expect(strikes(e1)).toBeGreaterThan(2);
        expect(launch(e1).speed).toBeLessThan(1.1);
    });

    it("judges a steep hammer by the Laws, not as an ordinary stroke leaned too far", () => {
        for (const lean of [49, 62]) {
            const { sample } = hammer(lean, 1);
            expect(sample.klass, `${lean}°`).toBe("unlawful");
            // The effort is of the hardest stroke in the same stance, whose lean an ordinary stroke cannot have.
            expect(sample.strokeEffort).toBeGreaterThan(0);
            expect(sample.strokeEffort).toBeLessThan(100);
        }
    });
});

describe("a striker facing away from the aim", () => {
    const plan = { ...textBook("single-ball"), lean: 60 * DEG };

    it("holds the shaft as filmed, may lean it past 45° and plays a hampered stroke", () => {
        const setup = mapSetup("single-ball", plan, 1, {}, 0, { away: true });
        expect(setup.stroke.grip).toMatchObject(AWAY_HOLD);
        expect(setup.profile.body).toMatchObject(AWAY_BODY);
        expect(setup.hampered).toBe(true);
        expect(playFrames("single-ball", plan, 0.5, 1, 10, { away: true }).rejected).toBeNull();
    });

    it("leaves every other stroke its 45° limit, hold and body", () => {
        const book = textBook("single-ball");
        const setup = mapSetup("single-ball", book, 1);
        expect(mapSetup("single-ball", book, 1, {}, 0, { away: false })).toEqual(setup);
        expect(setup.profile.body.leanLimit).toBeUndefined();
        expect(playFrames("single-ball", plan, 0.5, 1).rejected).toMatch(/on-point limit/);
    });

    it("keeps the hold when only a grip's tension moves", () => {
        const setup = mapSetup("single-ball", plan, 1, {}, 0, { away: true, bottomGrip: 0.3 });
        expect(setup.stroke.grip).toMatchObject({ ...AWAY_HOLD, bottomGrip: 0.3 });
    });
});
