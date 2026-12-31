<!--
    The player's own swing, to try (swing capture design): one hand on the lawn swings the mallet, and the other, on the
    button down the side or the space bar, lowers it to the ball. No shot is played yet.
-->
<script lang="ts">
    import { onDestroy } from "svelte";
    import { Cast, USUAL, sayHit, sayStrays, strengthOf, type Hit, type Stray, type Touch } from "./cast";
    import { drawCast, scaleOf } from "./castScene";
    import { coloursOf, fitCanvas } from "./draw";
    import type { TopHand } from "./grips";
    import Slider from "./Slider.svelte";

    interface Props {
        /** The hand that swings: the other's side of the screen has the button. */
        topHand: TopHand;
    }
    let { topHand }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let hit = $state.raw<Hit | null>(null);
    let lowered = $state(false);
    let tuning = $state.raw(USUAL);
    // Worked out before there is a swing: the first hit would otherwise wait for it, and lose the hand meanwhile.
    strengthOf({ speed: 0, reach: 0 });
    const cast = new Cast(scaleOf(600));
    const said = $derived(hit === null ? [] : sayHit(hit));

    /** How the hand itself came through of late, a mouse and a finger apart: what the tuning is set by. */
    let strays = $state.raw<Readonly<Record<"Mouse" | "Finger", readonly Stray[]>>>({ Mouse: [], Finger: [] });
    let kind: keyof typeof strays = "Mouse";
    let told: Stray | null = null;
    let scale = $state(scaleOf(600));

    /** The pointers on the mallet and on the button: any other finger is let be. */
    let swinging = -1;
    let leaning = -1;

    const touchOf = (e: PointerEvent): Touch => ({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    function press(e: PointerEvent): void {
        if (swinging !== -1 || e.button !== 0) {
            return;
        }
        swinging = e.pointerId;
        kind = e.pointerType === "mouse" ? "Mouse" : "Finger";
        canvas?.setPointerCapture(e.pointerId);
        cast.press(touchOf(e));
    }
    function swing(e: PointerEvent): void {
        if (e.pointerId !== swinging) {
            return;
        }
        // A fast swing is over in a few frames: the browser has the places between them.
        const between = e.getCoalescedEvents?.() ?? [];
        for (const each of between.length > 0 ? between : [e]) {
            cast.move(touchOf(each));
        }
    }
    function release(e: PointerEvent): void {
        if (e.pointerId === swinging) {
            swinging = -1;
            cast.release({ at: e.timeStamp });
        }
    }
    function lower(on: boolean, at: number): void {
        lowered = on;
        cast.lower(on, at);
    }
    function lean(e: PointerEvent): void {
        if (leaning === -1 && e.button === 0) {
            leaning = e.pointerId;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            lower(true, e.timeStamp);
        }
    }
    function straighten(e: PointerEvent): void {
        if (e.pointerId === leaning) {
            leaning = -1;
            lower(false, e.timeStamp);
        }
    }
    function key(e: KeyboardEvent): void {
        if (e.code === "Space") {
            e.preventDefault();
            if (!e.repeat) {
                lower(e.type === "keydown", e.timeStamp);
            }
        }
    }

    function tune(next: Partial<typeof tuning>): void {
        tuning = { ...tuning, ...next };
        cast.tuning = tuning;
    }

    let frame = requestAnimationFrame(tick);
    function tick(now: number): void {
        frame = requestAnimationFrame(tick);
        cast.advance(now);
        hit = cast.hit;
        if (cast.stray !== null && cast.stray !== told) {
            told = cast.stray;
            strays = { ...strays, [kind]: [...strays[kind].slice(-19), told] };
        }
        if (canvas !== undefined) {
            const { ctx, width, height } = fitCanvas(canvas);
            scale = scaleOf(height);
            cast.scale = scale;
            const { turn, passes } = cast;
            const area = cast.area === null ? null : cast.area - canvas.getBoundingClientRect().top;
            const view = { turn, passes, area, lowered: cast.lowered(), high: cast.high() };
            drawCast(ctx, width, height, view, coloursOf(canvas));
        }
    }
    onDestroy(() => cancelAnimationFrame(frame));
</script>

<svelte:window onkeydown={key} onkeyup={key} onblur={(e) => lower(false, e.timeStamp)} />

<div class={["cast", { mirrored: topHand === "right" }]}>
    <canvas
        bind:this={canvas}
        aria-label="The ball and your mallet"
        onpointerdown={press}
        onpointermove={swing}
        onpointerup={release}
        onpointercancel={release}
        oncontextmenu={(e) => e.preventDefault()}
    ></canvas>
    <button
        type="button"
        class={{ on: lowered }}
        aria-pressed={lowered}
        onpointerdown={lean}
        onpointerup={straighten}
        onpointercancel={straighten}
        oncontextmenu={(e) => e.preventDefault()}
    >
        <strong>Lower</strong>
        <span>Hold to reach the ball</span>
        <span class="note">or hold the space bar</span>
    </button>
</div>
<div class="panel said" role="status">
    {#if said.length === 0}
        <p>Press on the lawn and hold, then swing the mallet back and forth. It passes over the ball.</p>
        <p>To hit the ball, hold “Lower” as well, draw back, and swing through or let go.</p>
    {:else}
        <p><strong>{said[0]}</strong> {said.slice(1).join(" ")}</p>
    {/if}
</div>
<details class="panel inputs">
    <summary>How forgiving it is</summary>
    {#each ["Mouse", "Finger"] as const as each (each)}
        {#if strays[each].length > 0}
            <p>{each}, {sayStrays(strays[each], tuning.wander, scale)}</p>
        {/if}
    {/each}
    <Slider
        name="How much of your wander off line counts"
        value={tuning.wander}
        least={0.05}
        most={1}
        usual={USUAL.wander}
        shown={(v) => `${Math.round(100 * v)}%`}
        onmove={(wander) => tune({ wander })}
    />
    <Slider
        name="Time to lower the mallet"
        value={tuning.lowering}
        least={50}
        most={600}
        usual={USUAL.lowering}
        shown={(v) => `${(v / 1000).toFixed(2)} s`}
        onmove={(lowering) => tune({ lowering })}
    />
    <Slider
        name="Time to come back up"
        value={tuning.lifting}
        least={50}
        most={1000}
        usual={USUAL.lifting}
        shown={(v) => `${(v / 1000).toFixed(2)} s`}
        onmove={(lifting) => tune({ lifting })}
    />
</details>

<style>
    .cast {
        display: grid;
        grid-template-columns: 1fr minmax(120px, 24%);
        gap: 8px;
        grid-template-rows: minmax(0, 1fr);
        height: max(420px, calc(100dvh - 170px));
        margin: 12px 0;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
    }

    .cast.mirrored {
        direction: rtl;
        grid-template-columns: 1fr minmax(120px, 24%);
    }

    .cast > * {
        direction: ltr;
        touch-action: none;
    }

    canvas {
        width: 100%;
        height: 100%;
        min-width: 0;
        border: 1px solid var(--line);
        border-radius: 8px;
        box-sizing: border-box;
        cursor: grab;
    }

    canvas:active {
        cursor: grabbing;
    }

    button {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-size: 1.1rem;
    }

    button strong {
        font-size: 1.8rem;
    }

    button.on {
        background: var(--ink);
        color: var(--panel);
    }

    button.on .note {
        color: inherit;
    }

    .said {
        font-size: 1.15rem;
        min-height: 3.2em;
        margin-bottom: 12px;
    }

    .said p {
        margin: 2px 0;
    }
</style>
