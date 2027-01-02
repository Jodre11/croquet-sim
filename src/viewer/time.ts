/** The clock a played shot is watched again by, slowly (shot played design §3). */

/** The easing's span (s) before the impact. */
const EASE = 0.02;

/** Smoothstep: 0 at 0, 1 at 1, flat at both ends. */
function smooth(u: number): number {
    const x = Math.min(1, Math.max(0, u));
    return x * x * (3 - 2 * x);
}

/** How fast a slow-motion replay goes: the swing, and from just before the ball is hit until it rolls. */
const [SWING_RATE, STRIKE_RATE] = [0.25, 0.1];
/** How long (s) before the impact it is down to that. */
const NEARLY = 0.03;

/** The rate at `t` (s) of a slow-motion replay whose ball is hit at `impactStart` and rolls from `settled`: then as it was. */
export function slowly(t: number, impactStart: number, settled: number): number {
    if (t >= settled) {
        return 1;
    }
    return STRIKE_RATE + (SWING_RATE - STRIKE_RATE) * smooth((impactStart - NEARLY - t) / EASE);
}

/** Numerical: the steps (s) a changing rate is added up in. */
const STEP = 1e-3;

/** How long (s) a shot shown at `rate` takes to go from `from` to `to` (s). */
export function takes(from: number, to: number, rate: (t: number) => number): number {
    const steps = Math.ceil((to - from) / STEP);
    let sum = 0;
    for (let i = 0; i < steps; i++) {
        sum += 1 / rate(from + ((i + 0.5) / steps) * (to - from));
    }
    return steps <= 0 ? 0 : (sum * (to - from)) / steps;
}
