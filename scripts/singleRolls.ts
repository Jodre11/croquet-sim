/**
 * Gugan 4's single-ball rolls A2R, A3R and A4R (Table 4) played in full: the check for any change to the turf bed (gap
 * register, 'The turf left as it is', 2026-12-26). The bed's own fit (scripts/turfFit.ts) stands in for A4R with a free
 * ball dropped at 5 m/s; here the mallet drives the ball down at his U and face angle. His descent has no preset, so the
 * feet go forward until the head comes down within about a degree of it, at a pendulum share of 0.3 (both chosen, not
 * sourced). Not part of the engine. Run with
 * `npx --no-install tsx scripts/singleRolls.ts [the bed's modulus, N/m³] [its recovery time, s]`.
 */
import { contactReference, swingReference } from "../src/reference/index";

declare const process: { readonly argv: readonly string[] };

const DEG = Math.PI / 180;

/** Table 4: U (m/s), the face's angle and the descent (°), the depth (mm), then up, along and surface spin (m/s). */
const ROLLS = [
    { name: "A2R", U: 3.8, lean: 24, feet: 0.65, descent: 13, depth: 4, up: 1.52, along: 3.12, spin: 3.6 },
    { name: "A3R", U: 5.92, lean: 29, feet: 0.56, descent: 12, depth: 5, up: 1.76, along: 4.64, spin: 5.2 },
    { name: "A4R", U: 9.12, lean: 30, feet: 0.4, descent: 8, depth: 7.2, up: 2.48, along: 7.2, spin: 7.26 },
] as const;

/** The slope of the least-squares line through `points`. */
function slope(points: readonly (readonly [number, number])[]): number {
    const mt = points.reduce((a, [t]) => a + t, 0) / points.length;
    const mv = points.reduce((a, [, v]) => a + v, 0) / points.length;
    return points.reduce((a, [t, v]) => a + (t - mt) * (v - mv), 0) / points.reduce((a, [t]) => a + (t - mt) ** 2, 0);
}

// Before the engine loads: its modules read their constants at import.
const set = (entry: { readonly value: number }, value: number): void => {
    (entry as { value: number }).value = value;
};
set(swingReference["single-ball"].pendulumShare, 0.3);
set(contactReference.bedModulus, Number(process.argv[2] ?? contactReference.bedModulus.value));
set(contactReference.bedRecovery, Number(process.argv[3] ?? contactReference.bedRecovery.value));
const { defaultProfile } = await import("../src/engine/swing/profile");
const { textBook } = await import("../src/lab/play");
const { runPlay } = await import("../src/viewer/runner");
const { contactTime } = await import("../src/viewer/compare/figures");

console.log("model (Gugan)   descent °      depth mm       up m/s         along m/s      spin m/s");
for (const roll of ROLLS) {
    const book = textBook("single-ball");
    const { framed } = runPlay({
        type: "single-ball",
        plan: { ...book, lean: roll.lean * DEG, feet: book.feet + roll.feet },
        power: 1,
        lawn: 13,
        extras: {},
        grip: { source: "player", firmness: defaultProfile.shape["single-ball"].holdFirmness },
        target: roll.U,
    });
    if (framed.rejected !== null) console.log(`${roll.name} not clean: ${JSON.stringify(framed.rejected)}`);
    const contact = contactTime(framed);
    const rows = framed.frames.map((f) => ({
        t: (f.t - contact) * 1000,
        x: (f.balls[0]?.x ?? 0) * 1000,
        z: ((f.balls[0]?.z ?? 0) - framed.radius) * 1000,
        spin: (f.spin[0] ?? 0) * framed.radius * 1000,
        // The face's centre, half a head's length ahead of the head's.
        faceX: (f.head.x + (framed.head.length / 2) * Math.cos(f.head.pitch)) * 1000,
        faceZ: (f.head.z + (framed.head.length / 2) * Math.sin(f.head.pitch)) * 1000,
    }));
    const speed = (of: "x" | "z" | "spin" | "faceX" | "faceZ", from: number, to: number): number =>
        slope(rows.filter((r) => r.t >= from && r.t <= to).map((r) => [r.t, r[of]] as const));
    const deepest = rows.filter((r) => r.t > 0 && r.t < 15).reduce((a, r) => (r.z < a.z ? r : a));
    // Read over the 4 ms after the ball comes back up through the lawn's level.
    const off = rows.find((r) => r.t > deepest.t && r.z >= 0)?.t ?? NaN;
    const show = (value: number, filmed: number, digits: number): string =>
        `${value.toFixed(digits)} (${filmed})`.padEnd(15);
    console.log(
        roll.name.padEnd(16) +
            show(Math.atan2(-speed("faceZ", -10, -0.2), speed("faceX", -10, -0.2)) / DEG, roll.descent, 1) +
            show(-deepest.z, roll.depth, 1) +
            show(speed("z", off, off + 4), roll.up, 2) +
            show(speed("x", off, off + 4), roll.along, 2) +
            show(speed("spin", off, off + 4), roll.spin, 2),
    );
}
