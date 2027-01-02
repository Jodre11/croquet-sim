<!--
    A shot played (shot played design §3), by the player's own swing or as its detail has it, at full speed: side on in the
    top half until the striker's ball is rolling as it should, and in the rest from over the ball, with the mallet's head,
    until it is hit, then from behind the balls. Then it may be seen again, slowly, or played on from (WhatNext).
-->
<script lang="ts">
    import { onDestroy, type Snippet } from "svelte";
    import type { After } from "./after";
    import type { FramedPlay } from "../lab/frames";
    import { playedOn, type Code, type Laid } from "../lab/index";
    import CourtMap from "./CourtMap.svelte";
    import { coloursOf, fitCanvas } from "./draw";
    import { frameBetween } from "./compare/between";
    import { EASE, ballsNow, following, headSolid, onLawn } from "./follow";
    import { drawHeadOver } from "./headScene";
    import { farFrom, joined, loudness, readyFrom } from "./knockSound";
    import type { Marking } from "./markers";
    import { drawScene } from "./scene";
    import { hush, playKnock } from "./sounds.svelte";
    import { drawStrike } from "./strikeScene";
    import type { CameThrough, Telling } from "./swung";
    import { slowly, takes } from "./time";

    interface Props {
        framed: FramedPlay;
        /** The balls as they lay, and the line the mallet came through on. */
        laid: Laid;
        /** How the mallet came through. */
        came: CameThrough;
        /** What came of it. */
        told: Telling;
        /** The laws the balls are brought in by. */
        code: Code;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        /** The shot is over. */
        onseen?: () => void;
        /** What the button that puts the balls back as they lay is called, null for no button, and what it does. */
        back: string | null;
        onback: () => void;
        /** What is asked after the shot. */
        after: Snippet<[After]>;
    }
    let { framed, laid, came, told, code, markers, onseen, back, onback, after }: Props = $props();
    let side: HTMLCanvasElement | undefined = $state();
    let behind: HTMLCanvasElement | undefined = $state();
    const follow = $derived(following(framed, laid.place, came.aimed));

    /** How long (s) the mallet waits drawn back, for the player to find it. */
    const WAITS = 0.4;
    const start = $derived((framed.frames[0]?.t ?? 0) - WAITS);
    /** The view has closed in on the last ball by then, though it stopped the moment the one before it did. */
    const end = $derived(framed.finish + EASE);
    let t = $state(-Infinity);
    let slow = $state(false);
    let playing = $state(true);
    /** Whether the player is being asked what to do next. */
    let asking = $state(false);
    /** Whether the stroke is still to be seen side on. */
    const close = $derived(t < framed.settled);

    const rate = (at: number): number => (slow ? slowly(at, framed.impactStart, framed.settled) : 1);
    const knocks = $derived(joined(framed.knocks));
    /** The next knock to be made ready. */
    let next = 0;
    /** Makes ready the knocks that are soon to be heard, each from where the view is by then. */
    function sound(aspect: number): void {
        const waits = (at: number): number => takes(t, at, rate);
        const count = readyFrom(knocks, next, t, waits);
        for (const knock of knocks.slice(next, next + count)) {
            const far = farFrom(follow(knock.t, aspect), laid.place, knock);
            playKnock(knock.kind, knock.speed, loudness(knock.speed, far), waits(knock.t));
        }
        next += count;
    }

    function play(slowed: boolean): void {
        t = start;
        next = 0;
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
            t = Math.min(end, t + wall * rate(t));
            sound(behind === undefined ? 1 : behind.clientWidth / Math.max(1, behind.clientHeight));
            if (t >= end) {
                playing = false;
                onseen?.();
            }
        }
        last = now;
        if (behind !== undefined) {
            const { ctx, width, height } = fitCanvas(behind);
            const balls = onLawn(ballsNow(framed, t), laid.place);
            const camera = follow(t, width / Math.max(1, height));
            const colours = coloursOf(behind);
            const head = frameBetween(framed.frames, t)?.head;
            const solid = headSolid(t, framed.impactEnd);
            // The aim as it was set up, to see the head come through against it, and gone with the head.
            const aim = { aim: came.aimed, solid };
            // Beneath the balls, never to hide one.
            drawScene(ctx, width, height, camera, laid, colours, null, aim, [], markers, balls, () => {
                if (head !== undefined) {
                    drawHeadOver(ctx, width, height, camera, { head, place: laid.place, came, solid }, colours);
                }
            });
        }
        if (side !== undefined) {
            const { ctx, width, height } = fitCanvas(side);
            drawStrike(ctx, width, height, { framed, t, goal: laid.aim.goal ?? null }, coloursOf(side));
        }
    }
    onDestroy(() => {
        cancelAnimationFrame(frame);
        hush();
    });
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
        {code}
        {markers}
        guides={false}
        onlay={() => undefined}
        onenlarge={() => undefined}
    />
    <div class="buttons">
        {#if !playing}
            <button type="button" onclick={() => play(true)}>Watch in slow motion</button>
            <button type="button" onclick={() => play(false)}>Watch again</button>
        {/if}
        {#if back !== null}
            <button type="button" onclick={onback}>{back}</button>
        {/if}
        {#if !playing}
            <button type="button" class="on" onclick={() => (asking = true)}>Play on</button>
        {/if}
    </div>
    {#if asking}
        {@render after({
            told,
            laid: playedOn(laid, framed, came.aimed, code),
            met: framed.hits.filter(({ balls }) => balls.includes(0)).map(({ balls: [a, b] }) => (a === 0 ? b : a)),
            onback,
            onclose: () => (asking = false),
        })}
    {/if}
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

    .buttons .on {
        background: var(--ink);
        color: var(--panel);
    }

    /* On a phone the buttons have the whole width, in two rows, and the map is over them: the ball is then clear. */
    @media (max-width: 480px) {
        .struck :global(canvas.court.corner) {
            bottom: 124px;
        }

        .buttons {
            max-width: calc(100% - 24px);
        }

        .buttons button {
            padding: 4px 14px;
        }
    }
</style>
