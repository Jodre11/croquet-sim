<!--
    The top-down inset (side-on viewer spec §2, decision 7): the split and the balls' directions; after a Run, the lawn
    to scale with the balls' paths to rest.
-->
<script lang="ts">
    import type { Departure, FramedPlay } from "../lab/frames";
    import type { Goal, RushTarget, ThirdBall } from "../lab/index";
    import { coloursOf, drawTopDown, fitCanvas } from "./draw";
    import { redraws } from "./redraws.svelte";

    interface Props {
        split: number;
        departures: readonly Departure[] | null;
        /** The Run's play and the play time (s) shown; null before a Run. */
        framed: FramedPlay | null;
        t: number;
        /** The ball to rush, null where the stroke has none. */
        rush?: RushTarget | null;
        /** The third ball, null where the stroke has none. */
        third?: ThirdBall | null;
        /** The hoop or peg ahead, null where there is none. */
        goal?: Goal | null;
    }
    let { split, departures, framed, t, rush = null, third = null, goal = null }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();

    $effect(() => {
        if (canvas === undefined) {
            return;
        }
        void redraws();
        const { ctx, width, height } = fitCanvas(canvas);
        drawTopDown(ctx, width, height, { split, departures, framed, t, rush, third, goal }, coloursOf(canvas));
    });
</script>

<canvas class="top-down" bind:this={canvas} aria-label="The balls from above"></canvas>
