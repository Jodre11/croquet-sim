<!--
    A view of the balls on the court in three dimensions (three stages design §3). A ball in it is dragged to where it is
    to lie, the view keeping still until it is let go; the lawn dragged sideways turns the view, and what it looks along.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import { cubicOut } from "svelte/easing";
    import { Tween } from "svelte/motion";
    import { ballTo, liesOf, turnOf, type Laid } from "../lab/index";
    import type { Held } from "./courtMap";
    import { coloursOf, fitCanvas } from "./draw";
    import { ballAt, ballSeen, between, drawScene, heldIn, turnBy, type Camera } from "./scene";

    interface Props {
        name: string;
        laid: Laid;
        camera: Camera;
        onlay: (laid: Laid) => void;
        /** The view turned by `angle` (rad), clockwise from above. */
        onturn: (angle: number) => void;
    }
    let { name, laid, camera, onlay, onturn }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    let held: Held | null = $state(null);
    /** Where the pointer last was, and how far (px) from the middle of the ball it took hold. */
    let last = 0;
    let grip = { x: 0, y: 0 };

    /** How long (ms) the view takes to move where a drag did not take it, and the least such move (rad or m). */
    const EASE = 350;
    const JUMP = 0.1;
    const shown = new Tween(
        untrack(() => camera),
        { easing: cubicOut, interpolate: (a, b) => (u) => between(a, b, u) },
    );
    /** Whether the view was kept still for a ball, and has yet to catch up. */
    let behind = false;
    $effect(() => {
        const to = camera;
        if (typeof held === "number") {
            behind = true;
            return;
        }
        const from = untrack(() => shown.target);
        const jumps =
            Math.abs(turnOf(to.bearing - from.bearing)) > JUMP ||
            Math.hypot(to.at.x - from.at.x, to.at.y - from.at.y) > JUMP;
        void shown.set(to, { duration: behind || jumps ? EASE : 0 });
        behind = false;
    });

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
        drawScene(ctx, width, height, shown.current, laid, coloursOf(canvas));
    });

    function press(e: PointerEvent): void {
        canvas?.setPointerCapture(e.pointerId);
        const { width, height } = size;
        held = heldIn(shown.current, width, height, laid, e.offsetX, e.offsetY);
        last = e.offsetX;
        const lie = held === "aim" ? undefined : liesOf(laid)[held];
        const at = lie === undefined ? null : ballSeen(shown.current, width, height, lie);
        grip = at === null ? { x: 0, y: 0 } : { x: e.offsetX - at[0], y: e.offsetY - at[1] };
    }
    function drag(e: PointerEvent): void {
        if (held === "aim") {
            onturn(turnBy(e.offsetX - last, size.height));
            last = e.offsetX;
        } else if (held !== null) {
            const to = ballAt(shown.current, size.width, size.height, e.offsetX - grip.x, e.offsetY - grip.y);
            if (to !== null) {
                onlay(ballTo(laid, held, to));
            }
        }
    }
    const release = (): void => {
        held = null;
    };
</script>

<figure class="scene">
    <canvas
        bind:this={canvas}
        class={{ held: held !== null }}
        aria-label={name}
        onpointerdown={press}
        onpointermove={drag}
        onpointerup={release}
        onpointercancel={release}
    ></canvas>
    <figcaption>{name}</figcaption>
</figure>
