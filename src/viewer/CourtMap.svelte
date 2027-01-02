<!--
    The court from above (docs/superpowers/specs/2026-12-27-court-map-design.md): in a corner of the stroke, or large.
    Large, a ball is dragged to where it is to lie, and a press anywhere else aims the stroke there, or moves the ball
    chosen; in the corner, a press makes it large. Where the lawn may be looked over (onpeek), a press on open lawn looks
    from there instead for as long as it is held, and the aim is turned by its line. A double tap off the balls chooses
    the aim.
-->
<script lang="ts">
    import { onDestroy, untrack } from "svelte";
    import type { FramedPlay } from "../lab/frames";
    import { liesOf, type Code, type CourtPoint, type Laid } from "../lab/index";
    import type { Arc } from "./arcs";
    import {
        dragged,
        drawCourt,
        fitBalls,
        fitCourt,
        fromCanvas,
        heldAt,
        lawnOf,
        pointerOf,
        pressAt,
        toCanvas,
        type Fit,
        type Held,
        type Press,
    } from "./courtMap";
    import { coloursOf, fitCanvas, frameAt } from "./draw";
    import type { Marking } from "./markers";
    import { redraws } from "./redraws.svelte";
    import { TAP, Taps } from "./taps";

    interface Props {
        laid: Laid;
        /** The Run's play and the play time (s) shown; null before a Run. */
        framed: FramedPlay | null;
        t: number;
        large: boolean;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        /** The laws that bring in a ball gone off. */
        code?: Code;
        /** Whether it is close up on the balls, and not the whole lawn. */
        close?: boolean;
        /** Whether it is only to be looked at: a drag moves nothing. */
        still?: boolean;
        /** The balls a drag may move; absent, all of them. */
        free?: readonly number[] | undefined;
        /** How far the ball goes at each strength. */
        arcs?: readonly Arc[];
        /** Whether the aim is drawn. */
        guides?: boolean | "aim";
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
        markers,
        code = "association",
        close = false,
        still = false,
        free,
        arcs = [],
        guides = true,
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
    let peeking = $state(false);
    /** Open lawn pressed that is not yet held so long, and how long (ms) that is: a tap is no look. */
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const LOOK = 150;
    let looked: CourtPoint = { x: 0, y: 0 };
    const taps = new Taps();
    /** Where on the canvas the pointer is, while it is over it. */
    let over = $state.raw<{ readonly x: number; readonly y: number } | null>(null);
    /** The pointer that holds it: another finger put down meanwhile is let be. */
    let pointer = -1;
    /** How far (px) from the ball it moves a press took hold. */
    let grip = { x: 0, y: 0 };
    /** Where a ball was pressed, until it is dragged from there. */
    let tapped: readonly [number, number] | null = null;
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
            { laid, framed, t, large, chosen: still ? undefined : chosen, fit, arcs, guides, code, markers },
            coloursOf(canvas),
        );
    });

    /** The balls to be had: where they lie, and where the play has taken them. */
    const sets = $derived.by(() => {
        const now = frameAt(framed?.frames ?? [], t);
        return [liesOf(laid), ...(now === null ? [] : [lawnOf(now, laid.place)])];
    });
    const doesAt = (x: number, y: number): Press =>
        pressAt(fit, laid.place, sets, x, y, { moves: large && !still, looks: onpeek !== undefined, chosen, free });
    const does = $derived(peeking ? "look" : (held ?? (over === null ? null : doesAt(over.x, over.y))));

    function press(e: PointerEvent): void {
        // Not yet drawn, it has no size to read a drag by.
        if (size.height === 0) {
            return;
        }
        const takes = doesAt(e.offsetX, e.offsetY);
        if (e.button !== 0 || peeking || waiting !== undefined || held !== null || takes === null) {
            return;
        }
        pointer = e.pointerId;
        canvas?.setPointerCapture(e.pointerId);
        const on = heldAt(fit, sets, e.offsetX, e.offsetY);
        taps.press({ x: e.offsetX, y: e.offsetY, at: e.timeStamp }, large && !still && on === "aim");
        if (takes === "look") {
            looked = fromCanvas(fit, e.offsetX, e.offsetY);
            waiting = setTimeout(() => {
                waiting = undefined;
                peeking = true;
                onpeek?.(looked);
            }, LOOK);
            return;
        }
        held = takes;
        onchoose?.(held);
        kept = fit;
        start = laid;
        // A ball pressed where the play has taken it, and not where it lies, comes to the pointer.
        const lain = on === "aim" || heldAt(fit, [liesOf(laid)], e.offsetX, e.offsetY) === on;
        const lie = lain && held !== "aim" ? liesOf(laid)[held] : undefined;
        const [x, y] = lie === undefined ? [e.offsetX, e.offsetY] : toCanvas(fit, lie);
        grip = { x: e.offsetX - x, y: e.offsetY - y };
        tapped = held === "aim" || !lain ? null : [e.offsetX, e.offsetY];
        // Its line taken hold of, the aim is as it was until dragged.
        if (held === "aim" && onpeek === undefined) {
            drag(e);
        }
    }
    function drag(e: PointerEvent): void {
        if (e.pointerId !== pointer) {
            return;
        }
        if (waiting !== undefined) {
            looked = fromCanvas(fit, e.offsetX, e.offsetY);
        } else if (peeking) {
            onpeek?.(fromCanvas(fit, e.offsetX, e.offsetY));
        } else if (held !== null) {
            if (tapped !== null && Math.hypot(e.offsetX - tapped[0], e.offsetY - tapped[1]) < TAP) {
                return;
            }
            tapped = null;
            onlay(dragged(fit, laid, held, e.offsetX - grip.x, e.offsetY - grip.y, start));
        }
    }
    function move(e: PointerEvent): void {
        over = { x: e.offsetX, y: e.offsetY };
        drag(e);
    }
    function letGo(e: PointerEvent): void {
        if (e.pointerId === pointer) {
            held = null;
            kept = null;
            endPeek();
        }
    }
    function endPeek(): void {
        clearTimeout(waiting);
        waiting = undefined;
        if (peeking) {
            peeking = false;
            onpeek?.(null);
        }
    }
    onDestroy(endPeek);
    /** A press on the small map enlarges it once released: a finger scrolling the page over it never gets here. */
    function release(e: PointerEvent): void {
        if (e.pointerId === pointer && taps.release({ x: e.offsetX, y: e.offsetY, at: e.timeStamp })) {
            onchoose?.("aim");
        }
        letGo(e);
        if (!large) {
            onenlarge();
        }
    }
</script>

<canvas
    class={["court", large ? "large" : "corner", { still, peeks: onpeek !== undefined }]}
    bind:this={canvas}
    style:cursor={pointerOf(does, held !== null, onpeek !== undefined, laid.place.bearing)}
    data-testid="court"
    aria-label="The court from above"
    onpointerdown={press}
    onpointermove={move}
    onpointerleave={() => (over = null)}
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
