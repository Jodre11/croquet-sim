<!-- How far a rush's balls lift off the turf as they meet and after, drawn much taller than to scale. -->
<script lang="ts">
    import type { FramedPlay, PlayedRush } from "../lab/frames";
    import { coloursOf, drawLift, fitCanvas } from "./draw";
    import { redraws } from "./redraws.svelte";

    interface Props {
        framed: FramedPlay;
        rush: PlayedRush;
        t: number;
    }
    let { framed, rush, t }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();

    $effect(() => {
        if (canvas === undefined) {
            return;
        }
        void redraws();
        const { ctx, width, height } = fitCanvas(canvas);
        drawLift(ctx, width, height, { framed, rush, t }, coloursOf(canvas));
    });
</script>

<canvas class="lift" bind:this={canvas} data-testid="lift" aria-label="How far the balls lift off the turf"></canvas>
