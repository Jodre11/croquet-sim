<!--
    The score: each side's two balls, with its name and points.
-->
<script lang="ts">
    import type { State } from "../../match/golf";
    import { sideSays, type Match } from "./match";

    let { match, score }: { match: Match; score: State["score"] } = $props();

    const COLOURS = [
        ["blue", "black"],
        ["red", "yellow"],
    ] as const;
</script>

<div class="score" data-testid="score">
    {#each [0, 1] as const as side (side)}
        <span class="side">
            {#each COLOURS[side] as colour (colour)}
                <span class="dot" style:background="var(--{colour})"></span>
            {/each}
            <span class="name">{sideSays(match, side)}</span>
            <strong>{score[side]}</strong>
        </span>
    {/each}
</div>

<style>
    .score {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 16px;
        font-size: 1.1rem;
    }

    .side {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .name {
        margin-left: 2px;
    }

    .dot {
        width: 16px;
        height: 16px;
        border-radius: 50%;
    }

    strong {
        font-size: 1.4rem;
        font-variant-numeric: tabular-nums;
    }
</style>
