<!--
    The court from above (docs/superpowers/specs/2026-12-27-court-map-design.md): in a corner of the stroke, or large.
    Large, the striker's ball is dragged to move the whole stroke, and a press anywhere else aims it there; in the corner,
    a press makes it large. The panel's sliders do the same to a finer point, and from the keyboard.
-->
<script lang="ts">
    import type { FramedPlay, LawnPoint } from "../lab/frames";
    import { onCourt, type Place } from "../lab/index";
    import { dragged, drawCourt, fitCourt, heldAt, type Held } from "./courtMap";
    import { coloursOf, fitCanvas, frameAt } from "./draw";

    interface Props {
        place: Place;
        /** The balls in their set-up as the aim sees them, the striker's first. */
        balls: readonly LawnPoint[];
        /** The Run's play and the play time (s) shown; null before a Run. */
        framed: FramedPlay | null;
        t: number;
        large: boolean;
        onplace: (place: Place) => void;
        onenlarge: () => void;
    }
    let { place, balls, framed, t, large, onplace, onenlarge }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    let held: Held | null = null;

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
        const { ctx, width, height } = fitCanvas(canvas);
        drawCourt(ctx, width, height, { place, balls, framed, t, large }, coloursOf(canvas));
    });

    const fit = $derived(fitCourt(size.width, size.height, large));

    function press(e: PointerEvent): void {
        if (!large) {
            return;
        }
        canvas?.setPointerCapture(e.pointerId);
        const now = frameAt(framed?.frames ?? [], t)?.lawn[0];
        held = heldAt(fit, [place, ...(now === undefined ? [] : [onCourt(place, now)])], e.offsetX, e.offsetY);
        if (held === "aim") {
            drag(e);
        }
    }
    function drag(e: PointerEvent): void {
        if (held !== null) {
            onplace(dragged(fit, place, held, e.offsetX, e.offsetY));
        }
    }
    /** A press on the small map enlarges it once released: a finger scrolling the page over it never gets here. */
    function release(): void {
        held = null;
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
    onpointercancel={() => (held = null)}
></canvas>
