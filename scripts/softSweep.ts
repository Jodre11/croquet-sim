/**
 * The soft sweep (hands after the strike design): each type's text book at a ladder of powers, at its own drive and
 * braked (drive −0.5 and −1), at the preset hold, read on the 10 s lawn: the class, its reason, the striker's range
 * and the ratio. Prints a table; not part of the engine. Run with
 * `nice -n 10 npx --no-install tsx scripts/softSweep.ts [type ...]`.
 */
import { MAP_TYPES, playJudged, textBook, type MapType } from "../src/lab/play";

declare const process: { readonly argv: readonly string[] };

/** The powers: the soft end densely, then the text books' working range. */
const POWERS = [0.05, 0.1, 0.125, 0.15, 0.175, 0.2, 0.225, 0.25, 0.3, 0.4, 0.6, 0.9] as const;

/** The lawn (s) the play is read on. */
const LAWN = 10;

const asked = process.argv.slice(2).filter((a): a is MapType => (MAP_TYPES as readonly string[]).includes(a));
const types: readonly MapType[] =
    asked.length > 0 ? asked : ["drive", "stop-ac", "half-roll", "full-roll", "pass-roll"];

for (const type of types) {
    const book = textBook(type);
    for (const drive of [book.drive, -0.5, -1]) {
        for (const power of POWERS) {
            const { sample } = playJudged(type, { ...book, drive }, power, [LAWN], "preset");
            const read = sample.byLawn[LAWN];
            const range = read === undefined ? NaN : read.range;
            const ratio = read === undefined ? NaN : read.ratio;
            const reason = sample.reason === null ? "" : sample.reason.slice(0, 60);
            console.log(
                [
                    type.padEnd(10),
                    `drive ${drive.toFixed(2).padStart(5)}`,
                    `p ${power.toFixed(3)}`,
                    (sample.klass ?? "clean").padEnd(10),
                    `L1 ${range.toFixed(2).padStart(6)}`,
                    `ratio ${ratio.toFixed(3).padStart(7)}`,
                    reason,
                ].join("  "),
            );
        }
    }
}
