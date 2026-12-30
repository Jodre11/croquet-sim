<!--
    The court from above (docs/superpowers/specs/2026-12-27-court-map-design.md): in a corner of the stroke, or large.
    Large, a ball is dragged to where it is to lie, and a press anywhere else aims the stroke there, or moves the ball
    chosen; in the corner, a press makes it large. Where the lawn may be looked over (onpeek), a press on open lawn looks
    from there instead for as long as it is held, and the aim is turned by its line.
-->
<script lang="ts">
    import { onDestroy, untrack } from "svelte";
    import type { FramedPlay } from "../lab/frames";
    import { liesOf, type CourtPoint, type Laid } from "../lab/index";
    import {
        dragged,
        drawCourt,
        fitBalls,
        fitCourt,
        fromCanvas,
        heldAt,
        lawnOf,
        onAim,
        toCanvas,
        type Fit,
        type Held,
    } from "./courtMap";
    import { coloursOf, fitCanvas, frameAt } from "./draw";
    import { redraws } from "./redraws.svelte";

    interface Props {
        laid: Laid;
        /** The Run's play and the play time (s) shown; null before a Run. */
        framed: FramedPlay | null;
        t: number;
        large: boolean;
        /** Whether it is close up on the balls, and not the whole lawn. */
        close?: boolean;
        /** Whether it is only to be looked at: a drag moves nothing. */
        still?: boolean;
        /** What a drag moves, where there is a choice: else the aim, or the ball pressed. */
        chosen?: Held;
        onchoose?: (chosen: Held) => void;
        onlay: (laid: Laid) => void;
        onenlarge: () => void;
        /** The spot on the lawn that is held, to look from there, and null once it is let go. */
        onpeek?: ((spot: CourtPoint | null) => void) | undefined;
    }
    let {
        laid,
        framed,
        t,
        large,
        close = false,
        still = false,
        chosen,
        onchoose,
        onlay,
        onenlarge,
        onpeek,
    }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    let held: Held | null = $state(null);
    /** Whether open lawn is held, to look from there. */
    let peeking = false;
    /** The pointer that holds it: another finger put down meanwhile is let be. */
    let pointer = -1;
    /** How far (px) from the ball it moves a press took hold. */
    let grip = { x: 0, y: 0 };
    /** The balls as they lay then. */
    let start = untrack(() => laid);
    /** How the court lay when a press took hold: it keeps still until let go. */
    let kept = $state.raw<Fit | null>(null);
    const fit = $derived(
        kept ?? (close ? fitBalls(size.width, size.height, laid) : fitCourt(size.width, size.height, large)),
    );

    $effect(() => {
        if (canvas === undefined) {
            return;
        }
        const observer = new ResizeObserver(() => {
            const box = canvas?.getBoundingClientRect();
            size = { width: box?.width ?? 0, height: box?.height ?? 0 };
        });
        observer.observe(canvas);
        return () => observer.disconnect();
    });

    $effect(() => {
        if (canvas === undefined || size.width === 0) {
            return;
        }
        void redraws();
        const { ctx, width, height } = fitCanvas(canvas);
        drawCourt(
            ctx,
            width,
            height,
            { laid, framed, t, large, chosen: still ? undefined : chosen, fit },
            coloursOf(canvas),
        );
    });

    function press(e: PointerEvent): void {
        const moves = large && !still;
        if (e.button !== 0 || peeking || held !== null || (!moves && onpeek === undefined)) {
            return;
        }
        pointer = e.pointerId;
        canvas?.setPointerCapture(e.pointerId);
        const now = frameAt(framed?.frames ?? [], t);
        const sets = [liesOf(laid), ...(now === null ? [] : [lawnOf(now, laid.place)])];
        const on = heldAt(fit, sets, e.offsetX, e.offsetY);
        if (onpeek !== undefined && (!moves || (on === "aim" && !onAim(fit, laid.place, e.offsetX, e.offsetY)))) {
            peeking = true;
            drag(e);
            return;
        }
        held = on === "aim" && onpeek === undefined ? (chosen ?? on) : on;
        onchoose?.(held);
        kept = fit;
        start = laid;
        // A ball pressed where the play has taken it, and not where it lies, comes to the pointer.
        const lain = on === "aim" || heldAt(fit, [liesOf(laid)], e.offsetX, e.offsetY) === on;
        const lie = lain && held !== "aim" ? liesOf(laid)[held] : undefined;
        const [x, y] = lie === undefined ? [e.offsetX, e.offsetY] : toCanvas(fit, lie);
        grip = { x: e.offsetX - x, y: e.offsetY - y };
        // Its line taken hold of, the aim is as it was until dragged.
        if (held === "aim" && onpeek === undefined) {
            drag(e);
        }
    }
    function drag(e: PointerEvent): void {
        if (e.pointerId !== pointer) {
            return;
        }
        if (peeking) {
            onpeek?.(fromCanvas(fit, e.offsetX, e.offsetY));
        } else if (held !== null) {
            onlay(dragged(fit, laid, held, e.offsetX - grip.x, e.offsetY - grip.y, start));
        }
    }
    function letGo(e: PointerEvent): void {
        if (e.pointerId === pointer) {
            held = null;
            kept = null;
            endPeek();
        }
    }
    function endPeek(): void {
        if (peeking) {
            peeking = false;
            onpeek?.(null);
        }
    }
    onDestroy(endPeek);
    /** A press on the small map enlarges it once released: a finger scrolling the page over it never gets here. */
    function release(e: PointerEvent): void {
        letGo(e);
        if (!large) {
            onenlarge();
        }
    }
</script>

<canvas
    class={["court", large ? "large" : "corner", { still, peeks: onpeek !== undefined }]}
    bind:this={canvas}
    data-testid="court"
    aria-label="The court from above"
    onpointerdown={press}
    onpointermove={drag}
    onpointerup={release}
    onpointercancel={letGo}
    onlostpointercapture={letGo}
    oncontextmenu={(e) => {
        // A long touch is a look, and no call for a menu.
        if (peeking) {
            e.preventDefault();
        }
    }}
></canvas>
