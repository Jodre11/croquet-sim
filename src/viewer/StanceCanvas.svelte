<!--
    The mallet at the ball (set-up stage design §2), whose hands, shaft and feet are dragged; close up, its face at the
    ball, dragged up and down; or from above, the player's feet, dragged likewise.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import type { SetUpStep } from "../lab/setUp";
    import { coloursOf, fitCanvas } from "./draw";
    import { redraws } from "./redraws.svelte";
    import { draggedStep, drawStance, fitStance, stepAt, type Seen, type StanceView } from "./stance";

    interface Props {
        name: string;
        view: StanceView;
        seen?: Seen;
        /** Each step's value, and its usual one. */
        values: Readonly<Record<SetUpStep, number>>;
        usual: (step: SetUpStep) => number;
        /** A step taken hold of, and one dragged. */
        onhold: (step: SetUpStep) => void;
        onstep: (step: SetUpStep, value: number) => void;
    }
    let { name, view, seen = "side", values, usual, onhold, onstep }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    const fit = $derived(fitStance(size.width, size.height, view, seen));
    let held: SetUpStep | null = $state(null);
    /** The pointer that holds it: another finger put down meanwhile is let be. */
    let pointer = -1;
    /** Where it was pressed, the mallet and the step's value then, and whether it has gone far enough to be a drag. */
    let from: readonly [number, number] = [0, 0];
    let begun = untrack(() => view.stance);
    let value = 0;
    let moved = false;
    /** How far (px) a press goes before it is a drag: a step moved sets back those after it, so a tap must not. */
    const LEAST = 4;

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
        drawStance(ctx, width, height, fit, view, held, coloursOf(canvas));
    });

    function press(e: PointerEvent): void {
        if (held !== null && e.pointerId !== pointer) {
            return;
        }
        from = [e.offsetX, e.offsetY];
        held = stepAt(fit, view, from);
        if (held === null) {
            return;
        }
        pointer = e.pointerId;
        canvas?.setPointerCapture(e.pointerId);
        begun = view.stance;
        value = values[held];
        moved = false;
        onhold(held);
    }
    function drag(e: PointerEvent): void {
        if (held === null || e.pointerId !== pointer) {
            return;
        }
        const to = [e.offsetX, e.offsetY] as const;
        moved ||= Math.hypot(to[0] - from[0], to[1] - from[1]) >= LEAST;
        if (!moved) {
            return;
        }
        const next = draggedStep(fit, held, begun, value, usual(held), from, to);
        if (next !== values[held]) {
            onstep(held, next);
        }
    }
    function release(e: PointerEvent): void {
        if (e.pointerId === pointer) {
            held = null;
        }
    }
</script>

<canvas
    bind:this={canvas}
    class={["stance", { held: held !== null }]}
    aria-label={name}
    onpointerdown={press}
    onpointermove={drag}
    onpointerup={release}
    onpointercancel={release}
></canvas>
