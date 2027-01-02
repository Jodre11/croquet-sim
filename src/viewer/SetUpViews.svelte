<!--
    The set-up's views (set-up stage design): the mallet at the ball, whose parts are dragged, the face and the ball close
    up, the feet from above where they matter, and the lawn. Practice and a match both have them.
-->
<script lang="ts">
    import { type CourtPoint, type Laid } from "../lab/index";
    import {
        looksDown,
        stanceOf,
        standardFeet,
        stepSpan,
        type OwnShot,
        type SetUpStep,
        type Stroke,
    } from "../lab/setUp";
    import CourtMap from "./CourtMap.svelte";
    import Peek from "./Peek.svelte";
    import StanceCanvas from "./StanceCanvas.svelte";
    import type { Holding } from "./grips";
    import { HEAD, RADIUS, startBalls } from "./mallet";
    import type { Marking } from "./markers";
    import { STEPS, feetSay } from "./say";
    import { lookingFrom } from "./scene";
    import type { Seen, StanceView } from "./stance";

    interface Props {
        own: OwnShot;
        stroke: Stroke;
        laid: Laid;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        holding: Holding;
        /** The step last taken hold of. */
        step: SetUpStep | null;
        /** Whether something is being dragged: the views are not laid out afresh until it is let go. */
        dragging: boolean;
        /** Whether the last press on the page was in its upper half: a quick look keeps clear of the finger. */
        high: boolean;
        onstep: (step: SetUpStep, value: number) => void;
        /** The shot's usual set-up again. */
        onusual: () => void;
        onhold: (holding: Holding) => void;
    }
    let {
        own,
        stroke,
        laid,
        markers,
        holding,
        step = $bindable(),
        dragging,
        high,
        onstep,
        onusual,
        onhold,
    }: Props = $props();

    /** Where on the map the player looks from, while it is held. */
    let spot = $state.raw<CourtPoint | null>(null);
    /** Whether the feet from above are among the views. */
    let below = $state(false);
    $effect.pre(() => {
        const next = looksDown(own, stroke);
        if (!dragging) {
            below = next;
        }
    });
    /** The set-up's mallet at the ball, with the shot's usual one where the player has moved it. */
    const view: StanceView = $derived({
        stance: stanceOf(own, stroke),
        usual: stroke.setUp === own.setUp ? null : stanceOf(own, own),
        standardFeet: standardFeet(own, stroke),
        balls: startBalls(own.aim),
        radius: RADIUS,
        head: HEAD,
        goal: own.aim.goal ?? null,
        holding,
        away: own.aim.away ?? false,
        place: laid.place,
    });
</script>

<div class={["views", "pair", "set-up", { below }]}>
    {@render seenAs("close", "Face and ball")}
    {@render seenAs("side", "Mallet")}
    {#if below}
        {@render seenAs("above", "Your feet")}
    {/if}
    <figure class="lawn">
        <CourtMap
            {laid}
            framed={null}
            t={0}
            large={false}
            {markers}
            onlay={() => undefined}
            onenlarge={() => undefined}
            onpeek={(at) => (spot = at)}
        />
        <figcaption>Lawn</figcaption>
    </figure>
    {#if spot !== null}
        <figure class={["peek", { low: high }]} data-testid="peek">
            <Peek name="From where you are pressing" {laid} camera={lookingFrom(laid, spot)} {markers} />
        </figure>
    {/if}
</div>

{#snippet seenAs(seen: Seen, name: string)}
    {@const main = seen === "side"}
    {@const said = main ? (step === "up" ? null : step) : seen === "close" ? "up" : "feet"}
    <figure class={{ main, above: seen === "above", close: seen === "close" }}>
        <StanceCanvas
            {name}
            {view}
            {seen}
            values={stroke.setUp}
            usual={(of) => stepSpan(own, stroke, of).usual}
            onhold={(of) => (step = of)}
            {onstep}
        />
        <div class="tools">
            <span class="said" data-testid={`said-${seen}`}>
                {said === null
                    ? "Drag a round handle"
                    : `${STEPS[said].name}: ${STEPS[said].shown(stroke.setUp[said])}`}
                {#if said === "feet" && !(main && looksDown(own, stroke)) && feetSay(own, stroke) !== ""}
                    ({feetSay(own, stroke)})
                {/if}
            </span>
            {#if main}
                <button type="button" disabled={stroke.setUp === own.setUp} onclick={onusual}>Back to usual</button>
            {/if}
        </div>
        {#if seen === "above"}
            <div class="tools">
                <button
                    type="button"
                    data-testid="style"
                    onclick={() => onhold({ ...holding, style: holding.style === "side" ? "centre" : "side" })}
                >
                    {holding.style === "side" ? "Switch to centre" : "Switch to side"}
                </button>
            </div>
        {/if}
        <figcaption>{name}</figcaption>
    </figure>
{/snippet}
