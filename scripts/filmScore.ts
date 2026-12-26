/**
 * The model against the film (gap register, 'Measured friction', 2026-12-26): Gugan's nine filmed rolls played at the
 * head speed the film shows (Gugan's U for C10H and C25P, whose heads are out of view), each ball's speed, spin and
 * height read as the film's were, and one cost, the rms of the misses over their scales (lower is better, 1 is a
 * typical miss of one scale). A quick screen for a trial value, some 30 s, before the scorecard. Not part of the engine. Run with
 * `npx --no-install tsx scripts/filmScore.ts [--set name=value …] [--rolls C3H,C10F]`.
 */
import { applyOverrides, type Overrides } from "./scorecard/params";

declare const process: { readonly argv: readonly string[] };

/** The film's readings. */
const FILM = "docs/superpowers/probes/compare/2026-12-26-film-readings.json";

type Row = Readonly<Record<"t" | "x1" | "z1" | "s1" | "x2" | "s2", number>>;
type Readings = Readonly<Record<string, number | null>>;

/** Degrees a ms as the ball's surface speed (m/s): a croquet ball's radius is 46 mm. */
const SPIN = (Math.PI / 180) * 46;

/** Each reading: the series fitted, from and to (ms), its unit, its scale, and whether a miss is a share (%). */
const READ = {
    croqueted1to4: { of: "x2", from: 1, to: 4, unit: 1, scale: 5, share: true },
    croqueted3to9: { of: "x2", from: 3, to: 9, unit: 1, scale: 4, share: true },
    croquetedSpin1to4: { of: "s2", from: 1, to: 4, unit: SPIN, scale: 0.4, share: false },
    croquetedSpin3to9: { of: "s2", from: 3, to: 9, unit: SPIN, scale: 0.3, share: false },
    striker2to6: { of: "x1", from: 2.5, to: 6, unit: 1, scale: 8, share: true },
    striker10to20: { of: "x1", from: 10, to: 20, unit: 1, scale: 5, share: true },
    striker25to40: { of: "x1", from: 25, to: 40, unit: 1, scale: 6, share: true },
    strikerSpin10to20: { of: "s1", from: 10, to: 20, unit: SPIN, scale: 0.2, share: false },
    strikerHeight20: { of: "z1", from: 18, to: 22, unit: 0, scale: 2, share: false },
} as const;

const median = (values: readonly number[]): number => {
    const v = [...values].sort((a, b) => a - b);
    const m = v.length >> 1;
    return v.length % 2 === 1 ? (v[m] as number) : ((v[m - 1] as number) + (v[m] as number)) / 2;
};

/** The least-squares line through `points`: its slope and its value at 0. */
function line(points: readonly (readonly [number, number])[]): readonly [number, number] {
    const n = points.length;
    const mt = points.reduce((a, [t]) => a + t, 0) / n;
    const mv = points.reduce((a, [, v]) => a + v, 0) / n;
    const slope =
        points.reduce((a, [t, v]) => a + (t - mt) * (v - mv), 0) / points.reduce((a, [t]) => a + (t - mt) ** 2, 0);
    return [slope, mv - slope * mt];
}

/** One reading of a play: a line's slope, fitted again without the points beyond three times the median miss. */
function reading(rows: readonly Row[], r: (typeof READ)[keyof typeof READ]): number {
    const points = rows.filter((a) => a.t >= r.from && a.t <= r.to).map((a) => [a.t, a[r.of]] as const);
    if (r.unit === 0) return median(points.map(([, v]) => v));
    if (points.length < 6) return NaN;
    const [slope, at] = line(points);
    const miss = points.map(([t, v]) => Math.abs(v - at - slope * t));
    const limit = 3 * median(miss) + 1e-9;
    return line(points.filter((_, i) => (miss[i] as number) <= limit))[0] * r.unit;
}

const args = process.argv.slice(2);
const overrides: Record<string, number> = {};
args.forEach((a, i) => {
    if (a !== "--set") return;
    const [name, value] = (args[i + 1] ?? "").split("=");
    overrides[name as string] = Number(value);
});
// Before the engine loads: its modules read their constants at import.
applyOverrides(overrides as Overrides);
const { filmPlay } = await import("./filmPlay");
const load = async (name: string): Promise<unknown> => import(/* @vite-ignore */ name);
const fs = (await load("node:fs")) as { readFileSync(path: string, encoding: "utf8"): string };
const film = (JSON.parse(fs.readFileSync(FILM, "utf8")) as { readonly rolls: Readonly<Record<string, Readings>> })
    .rolls;
const only = args.indexOf("--rolls");
const names = only < 0 ? Object.keys(film) : (args[only + 1] ?? "").split(",");

const misses: Record<string, (number | null)[]> = {};
for (const name of names) {
    const filmed = film[name];
    if (filmed === undefined) throw new Error(`no filmed roll ${name}`);
    const play = filmPlay(name, -3, 42, filmed.U ?? undefined);
    if (play.rejected !== null) console.log(`${name} not clean: ${JSON.stringify(play.rejected)}`);
    for (const [key, r] of Object.entries(READ)) {
        const f = filmed[key] ?? null;
        const m = f === null ? NaN : reading(play.rows, r);
        const miss = f === null || Number.isNaN(m) ? null : r.share ? 100 * (m / f - 1) : m - f;
        (misses[key] ??= []).push(miss);
    }
}

console.log(`${"model less film".padEnd(20)}${names.map((n) => n.padStart(8)).join("")}     rms    mean`);
let cost = 0;
let scored = 0;
for (const [key, r] of Object.entries(READ)) {
    const row = misses[key] ?? [];
    const seen = row.filter((v) => v !== null);
    if (seen.length === 0) continue;
    const rms = Math.sqrt(seen.reduce((a, v) => a + v * v, 0) / seen.length);
    const mean = seen.reduce((a, v) => a + v, 0) / seen.length;
    cost += (rms / r.scale) ** 2;
    scored += 1;
    const show = (v: number | null): string => (v === null ? "–" : v.toFixed(r.share ? 0 : 2)).padStart(8);
    const unit = r.share ? "%" : r.unit === 0 ? "mm" : "m/s";
    console.log(
        `${key.padEnd(20)}${row.map(show).join("")}${rms.toFixed(2).padStart(8)}${mean.toFixed(2).padStart(8)} ${unit}`,
    );
}
console.log(`cost ${Math.sqrt(cost / scored).toFixed(2)}`);
