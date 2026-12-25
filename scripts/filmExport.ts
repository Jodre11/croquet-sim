/**
 * The model's play of one of Gugan's filmed strokes as a film-like series (Series C read, 2026-12-23): Compare's play
 * of the preset (its U, face angle, gap and the type's preset hold, on Gugan's 13 s lawn), each frame from 20 ms before
 * the face's first contact to 40 ms after it (or the times given, in ms), as JSON on stdout. Times in ms from contact,
 * lengths in mm, spin in degrees. Run with `npx --no-install tsx scripts/filmExport.ts <preset> [from] [to]`.
 */
import { defaultProfile } from "../src/engine/swing/profile";
import { PRESETS, presetPlan } from "../src/viewer/compare/presets";
import { contactTime, modelFigures } from "../src/viewer/compare/figures";
import { filmTimes } from "../src/viewer/compare/film";
import { runPlay } from "../src/viewer/runner";

declare const process: { readonly argv: readonly string[]; readonly stdout: { write(text: string): void } };

const LAWN = 13;
const preset = PRESETS.find((p) => p.name === process.argv[2]);
if (preset === undefined) throw new Error("usage: filmExport.ts <preset> [from] [to]");
const from = Number(process.argv[3] ?? -20);
const to = Number(process.argv[4] ?? 40);
const { plan, extras } = presetPlan(preset);
const { framed, power } = runPlay({
    type: preset.type,
    plan,
    power: 1,
    lawn: LAWN,
    extras,
    grip: { source: "player", firmness: defaultProfile.shape[preset.type].holdFirmness },
    target: preset.U,
});
const { impactEnd, radius } = framed;
const contact = contactTime(framed);
const ms = (t: number): number => (t - contact) * 1000;
const rows = framed.frames
    .filter((f) => ms(f.t) > from && ms(f.t) < to)
    .map((f) => {
        // The face's plane: its centre half a head's length ahead of the head's, its normal the head's axis.
        const [nx, nz] = [Math.cos(f.head.pitch), Math.sin(f.head.pitch)];
        const face = { x: f.head.x + (framed.head.length / 2) * nx, z: f.head.z + (framed.head.length / 2) * nz };
        const ball = f.balls[0] ?? { x: 0, z: radius };
        const gap = (ball.x - face.x) * nx + (ball.z - face.z) * nz - radius;
        const deg = (a: number | undefined): number => ((a ?? 0) * 180) / Math.PI;
        return {
            t: ms(f.t),
            x1: ball.x * 1000,
            z1: (ball.z - radius) * 1000,
            s1: deg(f.spin[0]),
            x2: (f.balls[1]?.x ?? 0) * 1000,
            z2: ((f.balls[1]?.z ?? radius) - radius) * 1000,
            s2: deg(f.spin[1]),
            gap: gap * 1000,
            pitch: deg(f.head.pitch),
            face: { x: face.x * 1000, z: face.z * 1000 },
            force: f.face,
            turf: f.turf,
            top: { x: f.top.x * 1000, z: f.top.z * 1000 },
        };
    });
process.stdout.write(
    `${JSON.stringify({
        name: preset.name,
        power,
        rejected: framed.rejected,
        impactEnd: ms(impactEnd),
        head: framed.head,
        recontacts: framed.recontacts.map((r) => ({ start: ms(r.start), end: ms(r.end), fault: r.fault })),
        figures: modelFigures(framed, filmTimes(preset.type, preset.name)),
        up: framed.departures.map((d) => d.up),
        rows,
    })}\n`,
);
