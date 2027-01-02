<!--
    The readout (side-on viewer spec §2): range achieved, ratio and its label, the angle between the balls, stroke effort, the press's impulse (primed
    push design §2.5), power, a jump's height and carry, a rush's meeting of the balls and what each does after it, a third ball, a hoop or the peg,
    what the balls did elsewhere on the court, the events and faults.
-->
<script lang="ts">
    import type { FramedPlay } from "../lab/frames";
    import { flightOf, labelOf, nameOf, type AtGoal, type Code, type CourtBall } from "../lab/index";

    interface Props {
        lawn: number;
        /** The croqueted ball off the aim (rad). */
        split: number;
        power: number | null;
        framed: FramedPlay | null;
        firmness: number | null;
        /** The balls by name, in the order a frame lists them, those not in the stroke last. */
        balls: readonly (string | undefined)[];
        /** The laws a ball is brought in by. */
        code: Code;
    }
    let { lawn, split, power, framed, firmness, balls, code }: Props = $props();
    const read = $derived(framed?.sample.byLawn[lawn] ?? null);
    const rush = $derived(framed?.rush ?? null);
    const goal = $derived(framed?.goal ?? null);
    const court = $derived(framed?.court ?? []);
    /** When the striker's ball first met a hoop or the peg (s, as the frames). */
    const struck = $derived.by(() => {
        const own = goal?.balls[0];
        const met = (court[0]?.deeds ?? []).filter((d) => d.did === "hit" || d.did === "crown").map((d) => d.at);
        return (framed?.impactEnd ?? 0) + Math.min(own?.struck ?? Infinity, own?.crown ?? Infinity, ...met);
    });
    // A ball hops off another, a wire or the peg, which is no jump; a jump over before it met one is.
    const flight = $derived.by(() => {
        const flown = framed === null || rush !== null ? null : flightOf(framed);
        return flown !== null && flown.landedBy <= struck ? flown : null;
    });
    /** The balls not in the stroke, by name: the play's own ids go by a ball's part, whichever ball has it. */
    const others = $derived(
        (framed?.others ?? []).map(({ travel }, i, { length }) => {
            const name = balls[court.length - length + i] ?? "";
            return { name: `${name.charAt(0).toUpperCase()}${name.slice(1)} ball`, travel };
        }),
    );
    /** What each ball a frame lists is called. */
    const names = $derived([
        ...["Striker's ball", rush === null ? "Croqueted ball" : "Rushed ball", "Third ball", "Fourth ball"].slice(
            0,
            Math.max(0, court.length - others.length),
        ),
        ...others.map(({ name }) => name),
    ]);
    const atGoal = ({ struck, crown, run, past }: AtGoal, left: boolean): string => {
        if (crown !== null) {
            return "flies into the top of the hoop (not played)";
        }
        const end = left ? "goes off the court" : `stops ${Math.abs(past).toFixed(2)} m ${past < 0 ? "short" : "past"}`;
        const wire = struck === null ? "clean" : "off a wire";
        if (run === null) {
            return `${struck === null ? "misses" : "hits"} the peg; ${end}`;
        }
        if (run === "began past") {
            return `starts partly through the hoop or past it; ${end}`;
        }
        return run === "ran"
            ? `runs the hoop ${wire}; ${end}`
            : run === "jaws"
              ? "stays in the jaws"
              : `does not run the hoop${struck === null ? "" : ", off a wire"}; ${end}`;
    };
    const DEEDS = {
        hit: (id: string) => (id === "peg" ? "hits the peg" : `hits a wire of ${nameOf(id)}`),
        ran: (id: string) => `runs ${nameOf(id)}`,
        finished: (id: string) => `finishes running ${nameOf(id)}`,
        back: (id: string) => `comes back out of ${nameOf(id)}, its run to be started again`,
        through: (id: string) => `comes out of ${nameOf(id)}, having lain partly through it`,
        jaws: (id: string) => `stays in the jaws of ${nameOf(id)}`,
        crown: (id: string) => `flies into the top of ${nameOf(id)} (not played)`,
    } as const;
    const FAULTS = {
        "29.1.5": "hit with the mallet's edge",
        "29.1.6": "hit more than once",
        "29.1.7": "a push into another ball",
        "29.1.8": "a crush",
        "29.1.9": "hit into what it lay touching",
        "29.1.10": "the mallet moves or shakes a ball lying by it, hitting it,",
        "29.1.11": "the mallet touches another ball",
        "29.1.13": "the croqueted ball does not move",
    } as const;
    /** What the mallet hits but the hoop or peg the stroke is at, which is told apart. */
    const hits = $derived(framed === null ? [] : framed.malletMeets.filter((id) => id !== goal?.id));
    /** What a ball did on the court but at the hoop or peg the stroke is at, which is told apart; "" for nothing. */
    const onCourt = ({ deeds, left, placed }: CourtBall): string =>
        [
            ...deeds.filter((d) => d.id !== goal?.id).map((d) => DEEDS[d.did](d.id)),
            ...(left === null ? [] : [`goes off over the ${left.side} boundary`]),
            ...(placed === null || code === "golf" ? [] : ["is brought in to the yard-line"]),
        ].join(", ");
    const further = $derived([
        { name: "Third ball", id: "third-ball", ball: framed?.third ?? null },
        { name: "Fourth ball", id: "fourth-ball", ball: framed?.fourth ?? null },
    ]);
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
    {#each further as { name, id, ball } (id)}
        {#if ball !== null}
            <dt>{name}</dt>
            <dd data-testid={id}>
                {ball.travel < 0.005 ? "not moved" : `${ball.travel.toFixed(2)} m, ${off(ball.direction)}`}
            </dd>
        {/if}
    {/each}
    {#each others.filter(({ travel }) => travel >= 0.005) as { name, travel } (name)}
        <dt>{name}</dt>
        <dd data-testid={`other-${name}`}>hit: goes {travel.toFixed(2)} m</dd>
    {/each}
    {#if goal !== null}
        {#each goal.balls as ball, i (i)}
            <dt>{names[i]}</dt>
            <dd data-testid={`at-goal-${i}`}>{atGoal(ball, court[i] !== undefined && court[i].left !== null)}</dd>
        {/each}
        {#if goal.malletMeets}
            <dt>Mallet</dt>
            <dd>hits the {goal.kind}</dd>
        {/if}
        {#if goal.marksLawn}
            <dt>Lawn</dt>
            <dd>
                marked by the mallet: so near the {goal.kind}, a fault if it could affect a later stroke (Law 29.1.14)
            </dd>
        {/if}
    {/if}
    {#if framed !== null && framed.ballReturns}
        <dt>Second hit</dt>
        <dd data-testid="ball-returns">
            the ball comes back on to the mallet, a fault (Law 29.1.6){goal?.kind === "peg"
                ? " unless it scores the peg point"
                : ""} (not played)
        </dd>
    {/if}
    {#if framed !== null && framed.faults.length > 0}
        <dt>Faults</dt>
        <dd data-testid="faults">
            {framed.faults
                .map(({ law, id, ifSeen }) => {
                    const where = id === null ? "" : ` at ${nameOf(id)}`;
                    return `${FAULTS[law]}${where} (Law ${law}${ifSeen ? ", if seen or heard" : ""})`;
                })
                .join("; ")}
        </dd>
    {/if}
    {#if framed !== null && hits.length > 0}
        <dt>Mallet on the court</dt>
        <dd data-testid="mallet-meets">
            hits {hits
                .map((id) => `${nameOf(id)}${framed.malletEarly.includes(id) ? " before the ball (not played)" : ""}`)
                .join(" and ")}
        </dd>
    {/if}
    {#each court as ball, i (i)}
        {@const told = onCourt(ball)}
        {#if told !== ""}
            <dt>{names[i]} on the court</dt>
            <dd data-testid={`on-court-${i}`}>{told}</dd>
        {/if}
    {/each}
    <dt>Range on an open lawn</dt>
    <dd data-testid="range-achieved">{fmt(read?.range, 2)} m</dd>
    <dt>Ratio</dt>
    <dd>
        {fmt(read?.ratio, 2)}
        {read !== null && Number.isFinite(read.ratio) && Math.abs(split) <= NAMED_SPLIT && framed?.third == null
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
