<!--
    The court from above (docs/superpowers/specs/2026-12-27-court-map-design.md): in a corner of the stroke, or large.
    Large, a ball is dragged to where it is to lie, and a press anywhere else aims the stroke there; in the corner, a press
    makes it large.
-->
<script lang="ts">
    import type { FramedPlay } from "../lab/frames";
    import { liesOf, type Laid } from "../lab/index";
    import { dragged, drawCourt, fitBalls, fitCourt, heldAt, lawnOf, type Fit, type Held } from "./courtMap";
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
        onlay: (laid: Laid) => void;
        onenlarge: () => void;
    }
    let { laid, framed, t, large, close = false, onlay, onenlarge }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    let held: Held | null = $state(null);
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
        drawCourt(ctx, width, height, { laid, framed, t, large, fit }, coloursOf(canvas));
    });

    function press(e: PointerEvent): void {
        if (!large) {
            return;
        }
        canvas?.setPointerCapture(e.pointerId);
        const now = frameAt(framed?.frames ?? [], t);
        const sets = [liesOf(laid), ...(now === null ? [] : [lawnOf(now, laid.place)])];
        held = heldAt(fit, sets, e.offsetX, e.offsetY);
        kept = fit;
        if (held === "aim") {
            drag(e);
        }
    }
    function drag(e: PointerEvent): void {
        if (held !== null) {
            onlay(dragged(fit, laid, held, e.offsetX, e.offsetY));
        }
    }
    function letGo(): void {
        held = null;
        kept = null;
    }
    /** A press on the small map enlarges it once released: a finger scrolling the page over it never gets here. */
    function release(): void {
        letGo();
        if (!large) {
            onenlarge();
        }
    }
</script>

<canvas
    class={["court", large ? "large" : "corner"]}
    bind:this={canvas}
    data-testid="court"
    aria-label="The court from above"
    onpointerdown={press}
    onpointermove={drag}
    onpointerup={release}
    onpointercancel={letGo}
></canvas>
