<!--
    The aim's views (three stages design §3): along the line, across joined balls, and the lawn from above, one of them
    large, which only the player changes. Practice and a match both have them, each with its own row of buttons over the
    large one.
-->
<script lang="ts">
    import type { Snippet } from "svelte";
    import { turnedBySome, turns, type CourtPoint, type Laid } from "../lab/index";
    import CourtMap from "./CourtMap.svelte";
    import FineTurn from "./FineTurn.svelte";
    import Peek from "./Peek.svelte";
    import SceneView from "./SceneView.svelte";
    import { AIM_VIEWS, LOOKS, type AimView, type Look } from "./aimViews";
    import type { Held } from "./courtMap";
    import type { Marking } from "./markers";
    import {
        aimCamera,
        arrowheadCamera,
        lookingAhead,
        lookingDown,
        lookingFrom,
        standingBack,
        type Camera,
    } from "./scene";

    interface Props {
        laid: Laid;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        /** The view shown large. */
        enlarged: AimView;
        /** How else the large view is had than from close behind the balls; null for that. */
        look: Look | null;
        /** Whether the balls and the aim are only looked at. */
        still: boolean;
        /** Whether the view across joined balls is among them. */
        pair?: boolean;
        /** What a drag moves, and what that is called. */
        chosen: Held;
        what: string;
        onchoose: (chosen: Held) => void;
        /** The balls a drag may move; absent, all of them. */
        free?: readonly number[] | undefined;
        /** The balls, or the aim, moved; `fine` by a small turn. */
        onlay: (laid: Laid, fine: boolean) => void;
        /** Whether the last press on the page was in its upper half: a quick look keeps clear of the finger. */
        high: boolean;
        /** The buttons over the large view. */
        chooser: Snippet;
    }
    let {
        laid,
        markers,
        enlarged = $bindable(),
        look = $bindable(),
        still,
        pair = false,
        chosen,
        what,
        onchoose,
        free,
        onlay,
        high,
        chooser,
    }: Props = $props();

    const notch = $derived(arrowheadCamera(laid));
    const mainView = $derived(enlarged === "arrowhead" && !pair ? "line" : enlarged);
    /** Whether the lawn is close up on the balls. */
    let close = $state(false);
    /** Where on the map the player looks from, while it is held. */
    let spot = $state.raw<CourtPoint | null>(null);
    /** What is up the view from above: where the view was looking, kept, so that the balls lie still as the aim turns. */
    let upward = $state(0);
    const seenIn = (key: AimView, camera: Camera): Camera =>
        key !== mainView || look === null
            ? camera
            : look === "down"
              ? lookingDown(laid, upward)
              : (look === "back" ? standingBack : lookingAhead)(camera);
    function lookBy(next: Look | null): void {
        look = next;
        upward = (mainView === "arrowhead" ? notch : null)?.bearing ?? laid.place.bearing;
    }
    function enlarge(next: AimView): void {
        enlarged = next;
        lookBy(look);
    }
    /** Whether the aim line and the arrowhead lie side by side, one of them large, to be swapped by the arrow between. */
    const swappable = $derived(pair && mainView !== "lawn");
</script>

<div class={["views", { pair }]}>
    {@render aimView("line", aimLine)}
    {#if pair}
        {@render aimView("arrowhead", arrowhead)}
    {/if}
    {@render aimView("lawn", lawnMap)}
    {#if swappable}
        <button
            type="button"
            class="swap"
            data-testid="swap-aim"
            aria-label="Swap the aim line and the arrowhead"
            title="Swap the aim line and the arrowhead"
            onclick={() => enlarge(mainView === "line" ? "arrowhead" : "line")}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12H21M8 7L3 12L8 17M16 7L21 12L16 17" />
            </svg>
        </button>
    {/if}
    {#if spot !== null}
        <figure class={["peek", { aside: mainView === "lawn", low: high }]} data-testid="peek">
            <Peek name="From where you are pressing" {laid} camera={lookingFrom(laid, spot)} {markers} />
        </figure>
    {/if}
</div>

{#snippet aimLine()}
    <SceneView
        name={AIM_VIEWS.line}
        {laid}
        camera={seenIn("line", aimCamera(laid))}
        {markers}
        down
        {still}
        {free}
        {chosen}
        {onchoose}
        onlay={(next) => onlay(next, false)}
    />
{/snippet}

{#snippet arrowhead()}
    {#if notch !== null}
        <SceneView
            name={AIM_VIEWS.arrowhead}
            {laid}
            camera={seenIn("arrowhead", notch)}
            {markers}
            {still}
            {free}
            {chosen}
            {onchoose}
            onlay={(next) => onlay(next, false)}
        />
    {/if}
{/snippet}

{#snippet lawnMap()}
    <CourtMap
        {laid}
        framed={null}
        t={0}
        large
        {markers}
        {close}
        {still}
        {free}
        {chosen}
        {onchoose}
        onlay={(next) => onlay(next, false)}
        onenlarge={() => undefined}
        onpeek={close ? undefined : (at) => (spot = at)}
    />
{/snippet}

{#snippet aimView(key: AimView, body: Snippet)}
    <figure class={{ main: key === mainView }}>
        {@render body()}
        <div class="tools">
            {#if key === mainView}
                {#if still}
                    <p class="chooser" data-testid="looking">Press “Stand back” again to aim</p>
                {:else}
                    {@render chooser()}
                {/if}
                <FineTurn
                    {what}
                    disabled={still || !turns(laid, chosen)}
                    onturn={(by) => onlay(turnedBySome(laid, chosen, by), true)}
                >
                    {#if key !== "lawn"}
                        {#each Object.entries(LOOKS) as [way, { says, tells }] (way)}
                            <button
                                type="button"
                                aria-pressed={look === way}
                                data-testid="look-{way}"
                                title={look === way ? "See the balls from close behind again" : tells}
                                onclick={() => lookBy(look === way ? null : (way as Look))}
                            >
                                {says}
                            </button>
                        {/each}
                    {/if}
                </FineTurn>
            {/if}
            {#if key === "lawn"}
                <button
                    type="button"
                    onclick={() => {
                        close = !close;
                        // Another finger may be holding the map, which is then no longer looked from.
                        spot = null;
                    }}
                >
                    {close ? "Whole lawn" : "Zoom in"}
                </button>
            {/if}
            {#if key !== mainView && (key === "lawn" || !swappable)}
                <button type="button" aria-label={`Enlarge: ${AIM_VIEWS[key]}`} onclick={() => enlarge(key)}>
                    Enlarge
                </button>
            {/if}
        </div>
        <figcaption>{key === mainView && look === "down" ? "From above" : AIM_VIEWS[key]}</figcaption>
    </figure>
{/snippet}
