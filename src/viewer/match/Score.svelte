<!--
    The score: each side's two balls, with its name and points.
-->
<script lang="ts">
    import { extrasLeft, type Game, type State } from "../../match/golf";
    import { sideSays, type Match } from "./match";

    interface Props {
        match: Match;
        score: State["score"];
        /** The game, for each player's extra strokes left. */
        game: Game;
    }
    let { match, score, game }: Props = $props();

    /** The extra strokes that `side`'s players have left, with their names where there are two; empty where they had none. */
    const extras = (side: 0 | 1): string => {
        const had = game.receives?.[side] ?? [];
        return had
            .flatMap((strokes, part) => {
                const left = extrasLeft(game, side + 2 * part);
                return strokes === 0
                    ? []
                    : [had.length > 1 ? `${match.sides[side][part]?.name ?? ""} ${left}` : `${left}`];
            })
            .join(", ");
    };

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
            {#if extras(side) !== ""}
                <span class="note" data-testid="extras-left">extra strokes: {extras(side)}</span>
            {/if}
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
