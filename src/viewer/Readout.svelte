<!--
    The readout (side-on viewer spec §2): range achieved, ratio and its label, the angle between the balls, stroke effort, the press's impulse (primed
    push design §2.5), power, a jump's height and carry, a rush's meeting of the balls and what each does after it, a third ball, a hoop or the peg,
    the events and faults.
-->
<script lang="ts">
    import type { FramedPlay } from "../lab/frames";
    import { flightOf, labelOf, type AtGoal } from "../lab/index";

    interface Props {
        lawn: number;
        /** The croqueted ball off the aim (rad). */
        split: number;
        power: number | null;
        framed: FramedPlay | null;
        firmness: number | null;
    }
    let { lawn, split, power, framed, firmness }: Props = $props();
    const read = $derived(framed?.sample.byLawn[lawn] ?? null);
    const rush = $derived(framed?.rush ?? null);
    const goal = $derived(framed?.goal ?? null);
    const goalStruck = $derived(goal !== null && goal.at < Infinity);
    // A ball hops off another, a wire or the peg, which is no jump.
    const flight = $derived(framed === null || rush !== null || goalStruck ? null : flightOf(framed));
    /** What each ball a frame lists is called. */
    const names = $derived(["Striker's ball", rush === null ? "Croqueted ball" : "Rushed ball", "Third ball"]);
    const atGoal = ({ struck, crown, run, past }: AtGoal): string => {
        if (crown !== null) {
            return "flies into the top of the hoop (not played)";
        }
        const rest = `${Math.abs(past).toFixed(2)} m ${past < 0 ? "short" : "past"}`;
        const wire = struck === null ? "clean" : "off a wire";
        if (run === null) {
            return `${struck === null ? "misses" : "hits"} the peg; stops ${rest}`;
        }
        if (run === "began past") {
            return `starts past the hoop; stops ${rest}`;
        }
        return run === "ran"
            ? `runs the hoop ${wire}; stops ${rest}`
            : run === "jaws"
              ? "stays in the jaws"
              : `does not run the hoop${struck === null ? "" : ", off a wire"}; stops ${rest}`;
    };
    const third = $derived(framed?.third ?? null);
    /** `direction` (rad, left positive) off the aim. */
    const off = (direction: number): string => {
        const degrees = Math.abs((direction * 180) / Math.PI).toFixed(0);
        return degrees === "0" ? "along the aim" : `${degrees}° ${direction > 0 ? "left" : "right"} of the aim`;
    };
    const mm = (x: number): string => `${(x * 1000).toFixed(1)} mm`;
    /** The widest split (rad) a stroke is still named by its ratio at: the names are the straight strokes'. */
    const NAMED_SPLIT = (10 * Math.PI) / 180;
    const fmt = (x: number | null | undefined, digits: number): string =>
        x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toFixed(digits);
</script>

<dl class="panel readout" data-testid="readout">
    {#if rush !== null}
        <dt>Rushed ball</dt>
        <dd data-testid="rushed-ball">
            {rush.travels[1].toFixed(2)} m, {Math.abs((rush.direction * 180) / Math.PI).toFixed(0)}° off the aim; hops {mm(
                rush.rises[1],
            )}
        </dd>
        <dt>Striker's ball after it</dt>
        <dd data-testid="striker-after">{rush.travels[0].toFixed(2)} m; hops {mm(rush.rises[0])}</dd>
        <dt>As they met</dt>
        <dd data-testid="as-they-met">
            {rush.speed.toFixed(1)} m/s, {(rush.roll * 100).toFixed(0)}% of rolling; {Math.abs(rush.height) < 5e-5
                ? "at"
                : `${mm(Math.abs(rush.height))} ${rush.height > 0 ? "above" : "below"}`} the other ball's centre
        </dd>
        {#if rush.malletMeets}
            <dt>Mallet</dt>
            <dd>follows through into the striker's ball again (not played)</dd>
        {/if}
    {/if}
    {#if third !== null}
        <dt>Third ball</dt>
        <dd data-testid="third-ball">
            {third.travel < 0.005 ? "not moved" : `${third.travel.toFixed(2)} m, ${off(third.direction)}`}
        </dd>
    {/if}
    {#if goal !== null}
        {#each goal.balls as ball, i (i)}
            <dt>{names[i]}</dt>
            <dd data-testid={`at-goal-${i}`}>{atGoal(ball)}</dd>
        {/each}
        {#if goal.malletMeets}
            <dt>Mallet</dt>
            <dd>follows through into the {goal.kind} (not played)</dd>
        {/if}
        {#if goal.marksLawn}
            <dt>Lawn</dt>
            <dd>
                marked by the mallet: so near the {goal.kind}, a fault if it could affect a later stroke (Law 29.1.14)
            </dd>
        {/if}
        {#if goal.ballReturns}
            <dt>Second hit</dt>
            <dd>
                the ball comes back off the {goal.kind} onto the mallet, a fault{goal.kind === "peg"
                    ? " unless it scores the peg point"
                    : ""} (not played)
            </dd>
        {/if}
    {/if}
    <dt>{rush === null && goal === null ? "Range achieved" : "Range on an open lawn"}</dt>
    <dd data-testid="range-achieved">{fmt(read?.range, 2)} m</dd>
    <dt>Ratio</dt>
    <dd>
        {fmt(read?.ratio, 2)}
        {read !== null && Number.isFinite(read.ratio) && split <= NAMED_SPLIT && third === null
            ? `(${labelOf(read.ratio)})`
            : ""}
    </dd>
    <dt>Angle between the balls</dt>
    <dd>{fmt(read === null ? null : (read.splitAtRest * 180) / Math.PI, 0)}°</dd>
    {#if flight !== null}
        <dt>Jump</dt>
        <dd data-testid="jump">
            {(flight.rise * 100).toFixed(0)} cm high, {flight.peakAt.toFixed(1)} m on; lands {flight.landsAt.toFixed(1)} m
            on
        </dd>
        <dt>Clears a ball</dt>
        <dd>
            {flight.clears === null
                ? "no"
                : `${flight.clears.from.toFixed(1)} to ${flight.clears.to.toFixed(1)} m ahead`}
        </dd>
    {/if}
    <dt>Power</dt>
    <dd>{fmt(power, 3)}</dd>
    <dt>Stroke effort</dt>
    <dd>{fmt(framed?.sample.strokeEffort, 1)} %</dd>
    <dt>Push impulse</dt>
    <dd>{fmt(framed?.sample.pushImpulse, 3)} N·s</dd>
    <dt>Grip played</dt>
    <dd>{fmt(firmness, 4)}</dd>
    <dt>Class</dt>
    <dd>
        {framed === null ? "—" : (framed.sample.klass ?? "admissible")}{framed?.sample.reason
            ? `: ${framed.sample.reason}`
            : ""}
    </dd>
    <dt>Events</dt>
    <dd>{framed === null ? "—" : [...new Set(framed.events.map((e) => e.kind))].join(", ") || "none"}</dd>
    {#if framed !== null && framed.rejected !== null}
        <dt>Rejected</dt>
        <dd>{framed.rejected}</dd>
    {/if}
</dl>
