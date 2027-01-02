<!--
    One turn of a match (golf croquet design §3): the aim, which starts at the hoop, the set-up and the swing, as in
    practice. Only the aim is moved, and a ball to be played in within its yard.
-->
<script lang="ts">
    import { untrack, type Snippet } from "svelte";
    import { aimedAt, aimedFrom, ballOf, bearingOf, liesOf, nameOf, type Laid } from "../../lab/index";
    import {
        changeAim,
        changeStep,
        ownShot,
        type Aim,
        type OwnShot,
        type SetUpStep,
        type Stroke,
    } from "../../lab/setUp";
    import { facing, inHand, othersOn, placedAt, type Hoop } from "../../match/golf";
    import AimViews from "../AimViews.svelte";
    import Cast from "../Cast.svelte";
    import SetUpInputs from "../SetUpInputs.svelte";
    import SetUpViews from "../SetUpViews.svelte";
    import StagePart from "../StagePart.svelte";
    import You from "../You.svelte";
    import type { After, PlayedShot } from "../after";
    import { onlyLooking, type AimView, type Look } from "../aimViews";
    import { NAMES } from "../balls";
    import { bearingText, type Held } from "../courtMap";
    import type { Holding } from "../grips";
    import type { Marking } from "../markers";
    import { setUpSays } from "../say";
    import { startOn, usualShot, type Shot } from "../shots";
    import type { Stage } from "../stages";
    import type { Player } from "./players";
    import { YARDS, ballSays, begun } from "./say";

    interface Props {
        /** The balls as the turn begins, aimed at the hoop that is next. */
        laid: Laid;
        hoop: Hoop;
        /** The flags and pegs round the lawn, and the game's on its hoops. */
        markers: readonly Marking[];
        /** The lawn's speed (s). */
        lawn: number;
        player: Player;
        /** The stage open. */
        stage: Stage;
        onstage: (stage: Stage) => void;
        onhold: (holding: Holding) => void;
        /** Whether the player is kept from one match to the next. */
        known: boolean;
        onkeep: () => void;
        onshot: (shot: PlayedShot) => void;
        /** What is asked after the shot. */
        after: Snippet<[After]>;
    }
    let {
        laid: start,
        hoop,
        markers,
        lawn,
        player,
        stage,
        onstage,
        onhold,
        known,
        onkeep,
        onshot,
        after,
    }: Props = $props();

    let lie = $state.raw(untrack(() => start));
    let shot = $state.raw<Shot>(untrack(() => usualShot(start.aim)));
    const usual = (of: Shot, aim: Aim): OwnShot => ownShot(of.type, startOn(of, aim, lawn));
    const from = untrack(() => usual(shot, aimedFrom(start.aim, start.place)));
    let own = $state.raw<OwnShot>(from);
    let stroke = $state.raw<Stroke>(from);
    const laid = $derived<Laid>({ ...lie, aim: own.aim });
    const ball = $derived(ballOf(laid, 0));
    /** The yard that the ball may be moved about in, if it is played in from one. */
    const yard = $derived(inHand(laid));
    const free = $derived(yard !== null);
    /** What a drag moves: the aim, or the ball where it may be. */
    let chosen = $state<Held>("aim");
    let enlarged = $state<AimView>("line");
    let look = $state<Look | null>(null);
    const still = $derived(onlyLooking(look, enlarged));
    let step = $state<SetUpStep | null>(null);

    /** Whether the page is one column, as on a phone: the lawn then comes before what can be read later. */
    const small = window.matchMedia("(max-width: 800px)").matches;

    let high = $state(false);
    let dragging = $state(false);
    const onSlider = ({ target }: KeyboardEvent): boolean =>
        target instanceof HTMLInputElement && target.type === "range";

    function stand(aim: Aim): void {
        ({ own, stroke } = changeAim(own, stroke, aim));
    }
    function pickShot(next: Shot): void {
        shot = next;
        own = usual(next, own.aim);
        stroke = own;
        step = null;
    }
    /** The player turned, or the ball moved in its yard, as `next` has it: no other ball is. */
    function lay(next: Laid, fine = false): void {
        if (next === laid || still) {
            return;
        }
        if (look === "ahead" && !fine) {
            look = null;
        }
        const { x, y, bearing } = next.place;
        const moved = x !== laid.place.x || y !== laid.place.y;
        lie = moved ? placedAt(laid, next.place) : aimedAt(laid, bearing);
        stand(aimedFrom(lie.aim, lie.place));
    }
    function face(bearing: number): void {
        look = look === "ahead" ? null : look;
        lie = aimedAt(laid, bearing);
        stand(aimedFrom(lie.aim, lie.place));
    }
    function faceBall(other: number): void {
        const at = liesOf(laid).find((_, i) => ballOf(laid, i) === other);
        if (at !== undefined) {
            face(bearingOf(Math.atan2(at.x - laid.place.x, at.y - laid.place.y)));
        }
    }
</script>

<svelte:window
    onpointerdown={(e) => {
        dragging = true;
        if (e.isPrimary) {
            high = e.clientY < window.innerHeight / 2;
        }
    }}
    onpointerup={() => (dragging = false)}
    onpointercancel={() => (dragging = false)}
    onkeydown={(e) => (dragging ||= onSlider(e))}
    onkeyup={() => (dragging = false)}
    onblur={() => (dragging = false)}
/>

{#if stage === "swing"}
    <Cast topHand={player.holding.topHand} {lawn} {markers} code="golf" {own} {stroke} {laid} {after} {onshot} />
{:else}
    <div class={["layout", "turn", { aiming: stage === "aim" }]}>
        <aside>
            <You name={player.name} holding={player.holding} {onhold} {known} {onkeep} />
            <StagePart key="aim" number={1} {stage} summary={`aimed ${bearingText(laid.place.bearing)}`} {onstage}>
                <details open={!small}>
                    <summary>How to aim</summary>
                    <p class="note">
                        You are facing {nameOf(hoop.id)}. Touch a name under “Aim at” to face something else, or drag
                        the grass to turn. To line up finely, press “A little left” or “A little right”, and hold to go
                        on.
                    </p>
                    {#if yard !== null}
                        <p class="note">
                            {begun(ballSays(ball))} is played from {YARDS[yard]}. To start from elsewhere within a yard
                            of it, touch “Move {ballSays(ball)}” and drag the ball.
                        </p>
                    {/if}
                    <p class="note">
                        For a quick look round, press on the grass on the lawn map, and hold. Let go to come back.
                    </p>
                </details>
            </StagePart>
            <StagePart key="setUp" number={2} {stage} summary={`${shot.name}, ${setUpSays(stroke)}`} {onstage}>
                <SetUpInputs
                    {shot}
                    {own}
                    {stroke}
                    onshot={pickShot}
                    onstand={stand}
                    onstep={(next, value) => (stroke = changeStep(own, stroke, next, value))}
                />
            </StagePart>
            <StagePart key="swing" number={3} {stage} summary="" {onstage} />
        </aside>
        <section
            class="stage"
            style:--striker="var(--{ballSays(ball)})"
            style:--croqueted="var(--{ballSays(ballOf(laid, 1))})"
            style:--third="var(--{ballSays(ballOf(laid, 2))})"
            style:--fourth="var(--{ballSays(ballOf(laid, 3))})"
        >
            {#if stage === "aim"}
                <AimViews
                    {laid}
                    {markers}
                    bind:enlarged
                    bind:look
                    {still}
                    {chosen}
                    what={chosen === "aim" ? "the aim" : ballSays(ball)}
                    onchoose={(next) => (chosen = next === 0 && free ? 0 : "aim")}
                    free={free ? [0] : []}
                    onlay={lay}
                    {high}
                    {chooser}
                />
            {:else}
                <SetUpViews
                    {own}
                    {stroke}
                    {laid}
                    {markers}
                    holding={player.holding}
                    bind:step
                    {dragging}
                    {high}
                    onstep={(next, value) => (stroke = changeStep(own, stroke, next, value))}
                    onusual={() => {
                        ({ own, stroke } = changeAim(own, own, own.aim));
                        step = null;
                    }}
                    {onhold}
                />
            {/if}
        </section>
    </div>
{/if}

{#snippet chooser()}
    <div class="chooser aim-at" role="group" aria-label="Aim at">
        <span>Aim at:</span>
        <button type="button" class="at" onclick={() => face(facing(laid.place, hoop))}>{begun(nameOf(hoop.id))}</button
        >
        {#each othersOn(laid) as other (other)}
            <button
                type="button"
                class="ball {NAMES[other]}"
                aria-label={`Aim at ${ballSays(other)}`}
                title={`Aim at ${ballSays(other)}`}
                onclick={() => faceBall(other)}
            ></button>
        {/each}
        {#if free}
            <button
                type="button"
                aria-pressed={chosen !== "aim"}
                onclick={() => (chosen = chosen === "aim" ? 0 : "aim")}
            >
                Move {ballSays(ball)}
            </button>
        {/if}
    </div>
{/snippet}

<style>
    summary {
        min-height: 44px;
        line-height: 44px;
        cursor: pointer;
    }

    /* In one column the lawn follows the way on to the set-up, and the rest comes after it. */
    @media (max-width: 800px) {
        .aiming aside {
            display: contents;
        }

        .aiming aside > :global(*) {
            order: 2;
        }

        .aiming aside > :global([data-testid="stage-aim"]) {
            order: 0;
        }

        .aiming .stage {
            order: 1;
        }
    }

    /* On a phone the ball in the corner has a row too many: it wraps, with its label still first. */
    .chooser.aim-at {
        flex-wrap: wrap;
        justify-content: center;
        border-radius: 24px;
    }

    .chooser.aim-at > span {
        order: 0;
        width: auto;
    }
</style>
