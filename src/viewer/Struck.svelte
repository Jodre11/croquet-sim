<!--
    A shot the player's own swing has played (shot played design §3), at full speed: side on in the top half until the
    striker's ball is rolling as it should, and from behind the balls in the rest. Then it may be seen again, slowly.
-->
<script lang="ts">
    import { onDestroy } from "svelte";
    import type { FramedPlay } from "../lab/frames";
    import type { Laid } from "../lab/index";
    import CourtMap from "./CourtMap.svelte";
    import { coloursOf, fitCanvas } from "./draw";
    import { EASE, ballsNow, following, onLawn } from "./follow";
    import { drawScene } from "./scene";
    import { drawStrike } from "./strikeScene";
    import { slowly } from "./time";

    interface Props {
        framed: FramedPlay;
        /** The balls as they lay, and the line the mallet came through on. */
        laid: Laid;
        /** The shot is over. */
        onseen: () => void;
        /** The player is to swing again. */
        onagain: () => void;
    }
    let { framed, laid, onseen, onagain }: Props = $props();
    let side: HTMLCanvasElement | undefined = $state();
    let behind: HTMLCanvasElement | undefined = $state();
    const follow = $derived(following(framed, laid.place));

    /** How long (s) the mallet waits drawn back, for the player to find it. */
    const WAITS = 0.4;
    const start = $derived((framed.frames[0]?.t ?? 0) - WAITS);
    /** The view has closed in on the last ball by then, though it stopped the moment the one before it did. */
    const end = $derived(framed.finish + EASE);
    let t = $state(-Infinity);
    let slow = $state(false);
    let playing = $state(true);
    /** Whether the stroke is still to be seen side on. */
    const close = $derived(t < framed.settled);

    function play(slowed: boolean): void {
        t = start;
        slow = slowed;
        playing = true;
        last = null;
    }

    let last: number | null = null;
    let frame = requestAnimationFrame(tick);
    function tick(now: number): void {
        frame = requestAnimationFrame(tick);
        t = Math.max(t, start);
        if (playing) {
            // A page come back to goes on from where it was.
            const wall = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
            t = Math.min(end, t + wall * (slow ? slowly(t, framed.impactStart, framed.settled) : 1));
            if (t >= end) {
                playing = false;
                onseen();
            }
        }
        last = now;
        if (behind !== undefined) {
            const { ctx, width, height } = fitCanvas(behind);
            const balls = onLawn(ballsNow(framed, t), laid.place);
            const camera = follow(t, width / Math.max(1, height));
            drawScene(ctx, width, height, camera, laid, coloursOf(behind), null, false, [], balls);
        }
        if (side !== undefined) {
            const { ctx, width, height } = fitCanvas(side);
            drawStrike(ctx, width, height, { framed, t, goal: laid.aim.goal ?? null }, coloursOf(side));
        }
    }
    onDestroy(() => cancelAnimationFrame(frame));
</script>

<div class={["struck", { close }]} data-testid="struck">
    <canvas class="behind" bind:this={behind} aria-label="The balls as they go"></canvas>
    <canvas class="side" bind:this={side} aria-label="The stroke side on"></canvas>
    <CourtMap
        {laid}
        {framed}
        {t}
        large={false}
        still
        guides={false}
        onlay={() => undefined}
        onenlarge={() => undefined}
    />
    <div class="buttons">
        {#if !playing}
            <button type="button" onclick={() => play(true)}>Watch in slow motion</button>
            <button type="button" onclick={() => play(false)}>Watch again</button>
        {/if}
        <button type="button" onclick={onagain}>Swing again</button>
    </div>
</div>

<style>
    .struck {
        position: absolute;
        inset: 0;
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--grass);
    }

    canvas {
        position: absolute;
        left: 0;
        display: block;
        width: 100%;
        transition:
            height 350ms ease,
            transform 350ms ease;
    }

    .behind {
        bottom: 0;
        height: 100%;
    }

    .side {
        top: 0;
        height: 50%;
        border-bottom: 3px solid var(--panel);
        transform: translateY(-102%);
    }

    .close .behind {
        height: 50%;
    }

    .close .side {
        transform: none;
    }

    .struck :global(canvas.court.corner) {
        inset: auto 8px 8px auto;
        width: min(150px, 30%);
        height: auto;
        aspect-ratio: 28.6 / 35;
        pointer-events: none;
    }

    .buttons {
        position: absolute;
        bottom: 12px;
        left: 12px;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        max-width: calc(100% - min(150px, 30%) - 32px);
    }

    .buttons button {
        min-height: 48px;
        padding: 4px 18px;
        border-radius: 999px;
        background: var(--panel);
        font-size: 1.05rem;
    }
</style>
