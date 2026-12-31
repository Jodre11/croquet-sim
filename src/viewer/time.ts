/**
 * The time bar's clock (side-on viewer spec §2, decision 4): the automatic slow-down around contact, the builder's form
 * (spec §7's assumption): the playback rate eases from 1 down to SLOW_RATE over EASE either side of the impact, a long
 * impact (a roll's push) slowed only so far that it plays in IMPACT_WALL; and the balls' roll-out plays in real time. A
 * rush's meeting of the balls is slowed as the impact is, and their hops after it play at the swing's speed.
 */

/** The playback rate inside the impact. */
export const SLOW_RATE = 1 / 50;

/**
 * The wall-clock (s) at ×1 an impact longer than IMPACT_WALL·SLOW_RATE takes: a roll's 90 ms push at SLOW_RATE would
 * hold the picture still for 4.5 s at ×1, 18 s at ×0.25.
 */
export const IMPACT_WALL = 0.5;

/** The easing's span (s) either side of the impact. */
export const EASE = 0.02;

/** How long (s) before and after a rush's balls meet the play keeps to the chosen speed: past their hops. */
export const RUSH_SPAN = { before: 0.05, after: 0.15 } as const;

/** Smoothstep: 0 at 0, 1 at 1, flat at both ends. */
function smooth(u: number): number {
    const x = Math.min(1, Math.max(0, u));
    return x * x * (3 - 2 * x);
}

/**
 * The playback rate at play time `t` (s) for an impact from `impactStart` to `impactEnd` (s): inside it SLOW_RATE, or
 * for a long impact the rate that plays it in IMPACT_WALL; 1 further than EASE outside it, eased continuously between.
 */
export function playbackRate(t: number, impactStart: number, impactEnd: number): number {
    // No impact (a planned swing before its Run has none): full rate, never ∞ − ∞.
    if (!Number.isFinite(impactStart) || !Number.isFinite(impactEnd)) {
        return 1;
    }
    const inside = Math.min(1, Math.max(SLOW_RATE, (impactEnd - impactStart) / IMPACT_WALL));
    const distance = t < impactStart ? impactStart - t : t > impactEnd ? t - impactEnd : 0;
    return inside + (1 - inside) * smooth(distance / EASE);
}

/**
 * The play time after `wall` seconds of wall-clock from `t`, at `speed`, slowed around the impact where `slow` is set;
 * from `rollFrom` (the mallet's finish) on, in real time whatever the speed, the balls rolling for seconds, save about
 * `met`, when a rush's balls meet; held at `end`.
 */
export function advance(
    t: number,
    wall: number,
    speed: number,
    slow: boolean,
    impact: { readonly start: number; readonly end: number },
    end: number,
    rollFrom = Infinity,
    met = Infinity,
): number {
    const near = met - RUSH_SPAN.before;
    if (t >= rollFrom && (t < near || t > met + RUSH_SPAN.after)) {
        // A frame's step stops where the rush starts, never over it.
        return Math.min(end, t + wall, t < near ? near : Infinity);
    }
    const rate = slow ? Math.min(playbackRate(t, impact.start, impact.end), playbackRate(t, met, met)) : 1;
    return Math.min(end, t + wall * speed * rate);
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
