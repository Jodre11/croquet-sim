/**
 * A synthetic close-up for checking the comparison mode by hand (comparison mode plan, task 10): Gugan's 200 × 40 mm
 * window at 640 × 128 px, the striker's ball's upper half (its equator on the window's lower edge) with a turning
 * cross, and a face edge driving it. Film frames at 8,000 fps, each held 0.16 s at 60 fps, as a 25 fps video recorded at
 * 0.25× would hold them. Writes `<dir>/compare-test.mp4` with ffmpeg and prints the truth. Nothing it writes is
 * committed. Run with `npx --no-install tsx scripts/compareTestClip.ts <dir>`.
 */
export {};

declare const process: { readonly argv: readonly string[] };

interface Files {
    writeFileSync(path: string, data: Uint8Array): void;
}
interface Spawn {
    execFileSync(file: string, args: readonly string[], options: { stdio: string }): unknown;
}
const fsName = "node:fs";
const cpName = "node:child_process";
const fs = (await import(/* @vite-ignore */ fsName)) as Files;
const cp = (await import(/* @vite-ignore */ cpName)) as Spawn;

const dir = process.argv[2];
if (dir === undefined) throw new Error("usage: compareTestClip.ts <dir>");

const [W, H] = [640, 128];
const PX_PER_M = W / 0.2;
const CAPTURE = 8000;
const FRAMES = 320;
const CONTACT = 43;
const [U, V] = [2.5, 2.75];
const R = 0.046;
const SPIN = (0.3 * V) / R;
const BALL_X0 = 300;
const FACE_X0 = BALL_X0 - R * PX_PER_M - CONTACT * (U / CAPTURE) * PX_PER_M;

const frames = new Uint8Array(W * H * 3 * FRAMES);
for (let k = 0; k < FRAMES; k++) {
    const t = (k - CONTACT) / CAPTURE;
    const face = FACE_X0 + (k <= CONTACT ? k * (U / CAPTURE) : CONTACT * (U / CAPTURE) + t * 0.4 * U) * PX_PER_M;
    const ballX = BALL_X0 + Math.max(0, t) * V * PX_PER_M;
    const turn = Math.max(0, t) * SPIN;
    const r = R * PX_PER_M;
    const base = k * W * H * 3;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            let grey = 245;
            const [dx, dy] = [x - ballX, y - H];
            if (dx * dx + dy * dy <= r * r) {
                grey = 150;
                // The cross, turned clockwise on screen by forward spin.
                const along = Math.abs(dx * Math.cos(turn) + dy * Math.sin(turn));
                const across = Math.abs(-dx * Math.sin(turn) + dy * Math.cos(turn));
                if (along < 1.5 || across < 1.5) grey = 40;
            }
            if (x >= face - 12 && x <= face) grey = 90;
            const at = base + (y * W + x) * 3;
            frames[at] = grey;
            frames[at + 1] = grey;
            frames[at + 2] = grey;
        }
    }
}
const raw = `${dir}/compare-test.rgb`;
const out = `${dir}/compare-test.mp4`;
fs.writeFileSync(raw, frames);
cp.execFileSync(
    "ffmpeg",
    [
        "-y",
        "-loglevel",
        "error",
        ...["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", "6.25", "-i", raw],
        ...["-vf", "fps=60", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "12", out],
    ],
    { stdio: "inherit" },
);
console.log(`wrote ${out}`);
console.log(`truth: ${(1000 / PX_PER_M).toFixed(4)} mm/px (ball 92 mm = ${(2 * R * PX_PER_M).toFixed(1)} px)`);
console.log(`truth: U ${U} m/s, contact at film frame ${CONTACT}, ${FRAMES} film frames, window 200 mm`);
console.log("truth: rates capture 8000, video 25, speed 0.25 (each film frame 0.16 s of recording)");
