<!--
    A quick look at the balls and the hoops from where a player would stand, with no guides (the user, 2026-12-30): shown
    while the map is held.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import { Spring } from "svelte/motion";
    import { turnOf, type Laid } from "../lab/index";
    import { coloursOf, fitCanvas } from "./draw";
    import type { Marking } from "./markers";
    import { redraws } from "./redraws.svelte";
    import { drawScene, type Camera } from "./scene";

    interface Props {
        name: string;
        laid: Laid;
        camera: Camera;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
    }
    let { name, laid, camera, markers }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });

    /** The view, gliding after the hand: walking past one ball to another, it turns the shorter way, and not at once. */
    const shown = new Spring(
        untrack(() => camera),
        { stiffness: 0.2, damping: 1, precision: 1e-4 },
    );
    $effect(() => {
        const to = camera;
        const { bearing } = untrack(() => shown.target);
        shown.target = { ...to, bearing: bearing + turnOf(to.bearing - bearing) };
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
        void redraws();
        const { ctx, width, height } = fitCanvas(canvas);
        drawScene(ctx, width, height, shown.current, laid, coloursOf(canvas), null, false, [], markers);
    });
</script>

<canvas bind:this={canvas} class="scene" aria-label={name}></canvas>
