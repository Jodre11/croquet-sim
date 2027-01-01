<!--
    The inputs in the player's order (set-up chain design §2): the aim; the set-up, each step setting the usual value and
    the span of those after it, and moving one resetting them; then the swing, in the order it happens. Each is a stage,
    one open at a time and the others down to a line (three stages design). Before them, and no part of the shot, are the
    simulator's presets.
-->
<script lang="ts">
    import { tick, type Snippet } from "svelte";
    import {
        BOMBARD_LEAST,
        BOMBARD_MOST,
        BOMBARD_TURN,
        CUT_MOST,
        EAST_SPAN,
        GOAL_LEAST,
        GOAL_MOST,
        NEAR_LEAST,
        NORTH_SPAN,
        OFF_MOST,
        RUSH_LEAST,
        SPLIT_MOST,
        TURN_MOST,
        aimedAt,
        ballOf,
        broughtOn,
        fourthTurned,
        isCannon,
        joinedIn,
        lineOf,
        nearGap,
        nearWireGap,
        openWorld,
        targetAt,
        thirdTurned,
        turnFor,
        turnedTo,
        type Goal,
        type Laid,
        type ThirdBall,
    } from "../lab/index";
    import {
        SET_UP_STEPS,
        SWING_SPANS,
        stepSpan,
        usualSwing,
        type Aim,
        type OwnShot,
        type SetUpStep,
        type Stroke,
        type SwingSetting,
    } from "../lab/setUp";
    import Slider from "./Slider.svelte";
    import { BALLS, NAMES, ballsOf, withBalls, type Balls } from "./balls";
    import { bearingText } from "./courtMap";
    import { GRIPS, TOP_HANDS, type Grip, type Holding, type TopHand } from "./grips";
    import { LAWNS } from "./keptLawn";
    import { SET_FOR, type SetFor } from "./markers";
    import { STEPS, degrees, mm, sided } from "./say";
    import { POSITIONS, shotOf, shotsOn, type Shot } from "./shots";
    import { STAGES, nextStage, type Stage } from "./stages";

    interface Props {
        /** The stage open. */
        stage: Stage;
        /** The lawn laid out, by its shot's id; null once the player has changed it. */
        position: string | null;
        /** The shot the set-up and swing were started from. */
        shot: Shot;
        own: OwnShot;
        stroke: Stroke;
        lawn: number;
        /** The games the lawn is marked for. */
        setFor: SetFor;
        /** How the player holds the mallet, whatever the shot. */
        holding: Holding;
        laid: Laid;
        /** Whether the balls and the aim are only to be looked at. */
        still: boolean;
        onposition: (position: Shot) => void;
        onshot: (shot: Shot) => void;
        onaim: (aim: Aim) => void;
        /** Another way to stand to the same balls. */
        onstand: (aim: Aim) => void;
        onlay: (laid: Laid) => void;
        onstep: (step: SetUpStep, value: number) => void;
        onswing: (setting: SwingSetting, value: number) => void;
        onlawn: (lawn: number) => void;
        onsetfor: (setFor: SetFor) => void;
        onhold: (holding: Holding) => void;
        onstage: (stage: Stage) => void;
        /** Plays the shot from its start; null where there is none to play. */
        onplay: (() => void) | null;
    }
    let {
        stage,
        position,
        shot,
        own,
        stroke,
        lawn,
        setFor,
        holding,
        laid,
        still,
        onposition,
        onshot,
        onaim,
        onstand,
        onlay,
        onstep,
        onswing,
        onlawn,
        onsetfor,
        onhold,
        onstage,
        onplay,
    }: Props = $props();

    const RADIUS = openWorld(10).ball.radius;
    /** The widest gap (m) between a cannon's third ball and the striker's that is worth reading out. */
    const GAP_SHOWN = 0.03;
    /** The furthest (m) a ball to rush is offered. */
    const RUSH_MOST = 10;
    const GOALS = { hoop: "Hoop", peg: "Peg" } as const;
    /** The bearings (rad) offered: once round, north to north. */
    const ROUND = 2 * Math.PI;

    const ms = (value: number): string => `${(value * 1000).toFixed(0)} ms`;
    const share = (value: number): string => `${(value * 100).toFixed(0)}%`;

    /** A third ball's turn off the line of the first two, and a cannon's gap to the striker's ball where it is small. */
    const turned = (third: ThirdBall, split: number, turn: number): string => {
        const near = nearGap({ ...third, turn }, split, RADIUS);
        const side = sided(turn, degrees, "left", "right", "in line");
        return isCannon(third) && near < GAP_SHOWN ? `${side}, ${mm(near)} from the striker's` : side;
    };

    /** How far a hoop or the peg stands off the line, and a hoop's room at the nearer wire. */
    const placed = (goal: Goal): string => {
        const side = sided(goal.across, mm, "left", "right", "on the line");
        if (goal.kind === "peg") {
            return side;
        }
        const gap = nearWireGap(goal, RADIUS);
        return `${side}, ball ${gap < 0 ? `${mm(-gap)} onto` : `${mm(gap)} clear of`} the near wire`;
    };
    const goalAs = (choice: string): Goal | undefined =>
        choice === "hoop" || choice === "peg"
            ? { kind: choice, ahead: own.aim.goal?.ahead ?? 2, across: 0, turn: 0 }
            : undefined;

    interface Shown {
        readonly key: SwingSetting;
        readonly name: string;
        readonly shown: (value: number) => string;
    }
    const onTime = (value: number): string => sided(value, ms, "late", "early", "on time");
    const SWING: readonly { readonly title: string; readonly settings: readonly Shown[] }[] = [
        {
            title: "Grip",
            settings: [
                { key: "gripTension", name: "Top hand's grip", shown: share },
                { key: "bottomGrip", name: "Bottom hand's grip", shown: share },
                { key: "firmness", name: "Lean held at the strike", shown: share },
            ],
        },
        {
            title: "Back and down",
            settings: [
                { key: "power", name: "Strength", shown: (v) => v.toFixed(3) },
                { key: "carry", name: "Carried by the hands", shown: share },
                { key: "handArc", name: "Hands' arc", shown: (v) => `${(v * 100).toFixed(0)} cm radius` },
                { key: "leanHeld", name: "Lean held on the way down", shown: share },
            ],
        },
        {
            title: "Through the ball",
            settings: [
                { key: "drive", name: "Push or brake", shown: (v) => sided(v, share, "push", "brake", "neither") },
                { key: "handReach", name: "Push length", shown: (v) => `${(v * 1000).toFixed(0)} mm` },
                { key: "window", name: "Push lasts", shown: ms },
                { key: "onset", name: "Push starts", shown: onTime },
                { key: "jab", name: "Jab", shown: mm },
            ],
        },
        {
            title: "Finish",
            settings: [
                { key: "followThrough", name: "Follow-through", shown: ms },
                { key: "stopping", name: "Mallet stopped", shown: (v) => (v < 0.05 ? "no" : `in ${ms(1 / v)}`) },
            ],
        },
    ];
    const FINE: readonly Shown[] = [
        { key: "speedGain", name: "Swing's share of the push or brake", shown: share },
        { key: "handGain", name: "Hands' share of the push", shown: share },
        { key: "holdOn", name: "Hold after the push", shown: ms },
        { key: "dip", name: "Jab starts", shown: onTime },
        { key: "dipTime", name: "Jab lasts", shown: ms },
    ];

    const metres = (value: number): string => `${value.toFixed(2)} m`;
    const balls = $derived(ballsOf(own.aim));
    const place = $derived(laid.place);
    /** The balls by name, in the order of their parts in the stroke. */
    const named = $derived(NAMES.map((_, i) => NAMES[ballOf(laid, i)]));
    const target = $derived(targetAt(place));
    /** What the hoop or peg ahead is called. */
    const ahead = $derived(target === null || target.goal.kind === "peg" ? "Peg" : `Hoop ${target.id}`);
    const usual = $derived(usualSwing(own, stroke.setUp));

    /** Each stage in a line, for when it is closed. */
    const summary: Record<Stage, string> = $derived({
        aim: `aimed ${bearingText(place.bearing)}`,
        setUp: `${shot.name}, hands ${[stroke.setUp.top, stroke.setUp.bottom].map((v) => (v * 100).toFixed(1)).join(" and ")} cm up, ${STEPS.lean.shown(stroke.setUp.lean)}`,
        swing: `strength ${stroke.swing.power.toFixed(3)}`,
    });
    /** Whether the presets are open: while the lawn is laid out, and not once the player is past the aim. */
    let presets = $state(true);
    $effect(() => {
        if (stage !== "aim") {
            presets = false;
        }
    });
    const headers: Partial<Record<Stage, HTMLButtonElement>> = $state({});
    /** Opens the next stage, whose header takes the focus from the button pressed, now gone. */
    async function go(next: Stage): Promise<void> {
        onstage(next);
        await tick();
        headers[next]?.focus();
    }
</script>

{#snippet part(key: Stage, number: number, body: Snippet)}
    {@const next = nextStage(key)}
    <section class={["panel", "inputs", { closed: stage !== key }]} data-testid={`stage-${key}`}>
        <h2 class="stage-name">
            <button
                type="button"
                aria-expanded={stage === key}
                bind:this={headers[key]}
                onclick={() => stage !== key && onstage(key)}
            >
                <strong>{number}. {STAGES[key].name}</strong>
                {#if stage !== key}
                    <span class="note">{summary[key]}</span>
                {/if}
            </button>
        </h2>
        {#if stage === key}
            {#if still && key === "aim"}
                <p class="note">
                    You are standing back, to look. Press “Stand back” again to turn the aim or move the balls.
                </p>
            {:else}
                {@render body()}
            {/if}
            {#if next !== null}
                <button type="button" class="run" onclick={() => go(next)}>Next: {STAGES[next].name}</button>
            {:else}
                <button type="button" class="run" onclick={() => onplay?.()} disabled={onplay === null}>
                    Play the shot
                </button>
            {/if}
        {/if}
    </section>
{/snippet}

<details class="panel inputs" data-testid="presets" bind:open={presets}>
    <summary>
        <strong>Presets</strong>
        {#if !presets}
            <span class="note">{BALLS[balls]}; {lawn} s lawn</span>
        {/if}
    </summary>
    <label class="input">
        <span>Lay out</span>
        <select
            value={position ?? ""}
            data-testid="position"
            onchange={(e) => onposition(shotOf(e.currentTarget.value))}
        >
            {#if position === null}
                <option value="" disabled>your own</option>
            {/if}
            {#each POSITIONS as { id, position: name } (id)}
                <option value={id}>{name}</option>
            {/each}
        </select>
    </label>
    <label class="input">
        <span>Balls</span>
        <select
            value={balls}
            disabled={still}
            data-testid="balls"
            onchange={(e) => onaim(withBalls(own.aim, e.currentTarget.value as Balls))}
        >
            {#each Object.entries(BALLS) as [key, name] (key)}
                <option value={key}>{name}</option>
            {/each}
        </select>
    </label>
    <label class="input">
        <span>Ahead</span>
        <select
            value={own.aim.goal?.kind ?? "none"}
            disabled={still}
            data-testid="goal"
            onchange={(e) => {
                const { goal: _, ...rest } = own.aim;
                const goal = goalAs(e.currentTarget.value);
                onaim(goal === undefined ? rest : { ...rest, goal });
            }}
        >
            <option value="none">Nothing on the line</option>
            {#each Object.entries(GOALS) as [key, name] (key)}
                <option value={key}>{name}</option>
            {/each}
        </select>
    </label>
    <label class="input">
        <span>Lawn speed</span>
        <select value={String(lawn)} onchange={(e) => onlawn(Number(e.currentTarget.value))}>
            {#each LAWNS as l (l)}
                <option value={String(l)}>{l} s</option>
            {/each}
        </select>
    </label>
    <label class="input">
        <span>Lawn set for</span>
        <select value={setFor} data-testid="set-for" onchange={(e) => onsetfor(e.currentTarget.value as SetFor)}>
            {#each Object.entries(SET_FOR) as [key, { name }] (key)}
                <option value={key}>{name}</option>
            {/each}
        </select>
    </label>
</details>

<details class="panel inputs" data-testid="player">
    <summary>
        <strong>You</strong>
        <span class="note">
            {GRIPS[holding.grip].name} grip, {TOP_HANDS[holding.topHand].name.toLowerCase()}
        </span>
    </summary>
    <div class="choices wide" role="group" aria-label="Your grip">
        {#each Object.entries(GRIPS) as [key, { name }] (key)}
            <button
                type="button"
                aria-pressed={holding.grip === key}
                onclick={() => onhold({ ...holding, grip: key as Grip })}
            >
                {name} grip
            </button>
        {/each}
    </div>
    <p class="note">{GRIPS[holding.grip].note}</p>
    <div class="choices" role="group" aria-label="Your top hand">
        {#each Object.entries(TOP_HANDS) as [key, { name }] (key)}
            <button
                type="button"
                aria-pressed={holding.topHand === key}
                onclick={() => onhold({ ...holding, topHand: key as TopHand })}
            >
                {name}
            </button>
        {/each}
    </div>
    <p class="note">These are kept for every shot, and change only how you are drawn.</p>
</details>

{@render part("aim", 1, aim)}
{@render part("setUp", 2, setUp)}
{@render part("swing", 3, swing)}

{#snippet setting({ key, name, shown }: Shown)}
    <Slider
        {name}
        value={stroke.swing[key]}
        {...SWING_SPANS[key]}
        usual={usual[key]}
        {shown}
        onmove={(value) => onswing(key, value)}
    />
{/snippet}

{#snippet aim()}
    <p class="note">
        Touch a ball and drag it. Bring it up to another and they join, for a croquet stroke. To turn the aim, touch
        “Aim”, or tap the grass twice, and then drag. To line up finely, press “A little left” or “A little right”, or
        the arrow keys, and hold to go on.
    </p>
    <p class="note">For a quick look round, press on the grass on the lawn map, and hold. Let go to come back.</p>
    {#if own.aim.type !== "single-ball"}
        <p class="note">
            Drag {named[0]} to turn it round {named[1]}. Drag {named[1]} to move {joinedIn(laid) > 2
                ? "them all"
                : "both"}.
        </p>
    {/if}
    {#if own.aim.third !== undefined && isCannon(own.aim.third)}
        <p class="note">
            Drag {named[2]} to turn it round {named[1]}: it is
            <strong data-testid="near-gap">{mm(nearGap(own.aim.third, own.aim.split, RADIUS))}</strong>
            from {named[0]}.
        </p>
        {#if own.aim.third.fourth !== undefined}
            <p class="note">
                {own.aim.third.fourth.on === "third"
                    ? `Drag ${named[3]} to turn it round ${named[1]} or ${named[2]}. It touches only ${named[2]}, which takes it along.`
                    : `To change ${named[2]} and ${named[3]} over, drag either round the other.`}
            </p>
        {/if}
    {/if}
    <details>
        <summary>Exact figures</summary>
        {@render exact()}
    </details>
{/snippet}

{#snippet exact()}
    {#if own.aim.type !== "single-ball"}
        <Slider
            name="Split"
            value={own.aim.split}
            least={-SPLIT_MOST}
            most={SPLIT_MOST}
            shown={(v) => sided(v, degrees, "to the right", "to the left", "none")}
            onmove={(split) => onlay(aimedAt(laid, lineOf(laid) + split))}
        />
    {/if}
    {#if own.aim.third !== undefined}
        {@const third = own.aim.third}
        {@const most = isCannon(third) ? turnFor(NEAR_LEAST, own.aim.split, RADIUS) : BOMBARD_TURN}
        {#if !isCannon(third)}
            <Slider
                name="Third ball beyond"
                value={third.apart}
                least={BOMBARD_LEAST}
                most={BOMBARD_MOST}
                shown={(v) => `${v.toFixed(2)} m`}
                onmove={(apart) => onaim({ ...own.aim, third: { ...third, apart } })}
            />
        {/if}
        <Slider
            name="Third ball off the line"
            value={third.turn}
            least={-most}
            {most}
            shown={(turn) => turned(third, own.aim.split, turn)}
            onmove={(turn) =>
                onaim({
                    ...own.aim,
                    third: isCannon(third) ? thirdTurned(third, own.aim.split, turn, RADIUS) : { ...third, turn },
                })}
        />
        {#if third.fourth !== undefined}
            <Slider
                name="Fourth ball off the line"
                value={third.fourth.turn}
                least={-Math.PI}
                most={Math.PI}
                shown={(turn) =>
                    `${sided(turn, degrees, "left", "right", "in line")}, on ${named[third.fourth?.on === "third" ? 2 : 1]}`}
                onmove={(turn) => onaim({ ...own.aim, third: fourthTurned(third, own.aim.split, turn, RADIUS) })}
            />
        {/if}
    {/if}
    {#if own.aim.rush !== undefined}
        {@const rush = own.aim.rush}
        <Slider
            name="Other ball ahead"
            value={rush.ahead}
            least={RUSH_LEAST}
            most={RUSH_MOST}
            shown={(v) => `${v.toFixed(2)} m`}
            onmove={(ahead) => onaim({ ...own.aim, rush: { ...rush, ahead } })}
        />
        <Slider
            name="Cut"
            value={rush.cut}
            least={-CUT_MOST}
            most={CUT_MOST}
            shown={(v) => sided(v, degrees, "left", "right", "none")}
            onmove={(cut) => onaim({ ...own.aim, rush: { ...rush, cut } })}
        />
    {/if}
    {#if own.aim.goal !== undefined}
        {@const goal = own.aim.goal}
        <Slider
            name={`${ahead} ahead`}
            value={goal.ahead}
            least={GOAL_LEAST}
            most={GOAL_MOST}
            shown={(v) => `${v.toFixed(2)} m`}
            onmove={(ahead) => onaim({ ...own.aim, goal: { ...goal, ahead } })}
        />
        {#if goal.kind === "hoop"}
            <Slider
                name="Hoop's angle"
                value={goal.turn}
                least={-TURN_MOST}
                most={TURN_MOST}
                shown={(v) => sided(v, degrees, "left", "right", "straight")}
                onmove={(turn) => onaim({ ...own.aim, goal: turnedTo(goal, turn, RADIUS) })}
            />
        {/if}
        <Slider
            name={`${ahead} off the line`}
            value={goal.across}
            least={-OFF_MOST}
            most={OFF_MOST}
            shown={(across) => placed({ ...goal, across })}
            onmove={(across) => onaim({ ...own.aim, goal: { ...goal, across } })}
        />
    {/if}
    <Slider
        name="From the west boundary"
        value={place.x}
        {...EAST_SPAN}
        shown={metres}
        onmove={(x) => onlay(broughtOn({ ...laid, place: { ...place, x } }))}
    />
    <Slider
        name="From the south boundary"
        value={place.y}
        {...NORTH_SPAN}
        shown={metres}
        onmove={(y) => onlay(broughtOn({ ...laid, place: { ...place, y } }))}
    />
    <Slider
        name="Aimed"
        value={place.bearing}
        least={0}
        most={ROUND}
        shown={bearingText}
        onmove={(bearing) => onlay(aimedAt(laid, bearing))}
    />
{/snippet}

{#snippet setUp()}
    <p class="note">Choose a shot. Then drag the hands, the lean or the feet on the picture, if you want to.</p>
    <div class="choices" role="group" aria-label="Shot" data-testid="shot">
        {#each shotsOn(own.aim, shot) as choice (choice.id)}
            <!-- Pressed again, the one chosen leaves the player's set-up as it is. -->
            <button
                type="button"
                aria-pressed={choice === shot}
                onclick={() => {
                    if (choice !== shot) {
                        onshot(choice);
                    }
                }}
            >
                {choice.name}
            </button>
        {/each}
    </div>
    <div class="choices wide" role="group" aria-label="How you stand">
        <button
            type="button"
            aria-pressed={own.aim.away ?? false}
            onclick={() => onstand({ ...own.aim, away: own.aim.away !== true })}
        >
            Face away from the aim
        </button>
        <button
            type="button"
            aria-pressed={own.aim.jump ?? false}
            onclick={() => onstand({ ...own.aim, jump: own.aim.jump !== true })}
        >
            Try to jump the ball
        </button>
    </div>
    <details>
        <summary>Exact figures</summary>
        <p class="note">
            Moving one sets everything after it, the swing too, back to usual. The feet leave the hands and the lean
            alone.
        </p>
        {#each SET_UP_STEPS as step (step)}
            <Slider
                name={STEPS[step].name}
                value={stroke.setUp[step]}
                {...stepSpan(own, stroke, step)}
                shown={STEPS[step].shown}
                onmove={(value) => onstep(step, value)}
            />
        {/each}
    </details>
{/snippet}

{#snippet swing()}
    {#each SWING as { title, settings } (title)}
        <h3>{title}</h3>
        {#each settings as shown (shown.key)}
            {@render setting(shown)}
        {/each}
    {/each}
    <details>
        <summary>Fine tuning</summary>
        {#each FINE as shown (shown.key)}
            {@render setting(shown)}
        {/each}
    </details>
{/snippet}
