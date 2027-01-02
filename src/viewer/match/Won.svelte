<!--
    A game won (golf croquet design §5). Played again, the side that lost starts, with either of its balls (Rule 5.3.2).
-->
<script lang="ts">
    import type { State } from "../../match/golf";
    import { playerOf, sideSays, type Match } from "./match";
    import { ballSays, scoreSays } from "./say";

    interface Props {
        match: Match;
        state: State;
        /** Another game is to be played, ball `first` starting. */
        onagain: (first: number) => void;
        /** A new match is to be set up. */
        onend: () => void;
        onpractice: () => void;
    }
    let { match, state: now, onagain, onend, onpractice }: Props = $props();

    const loser = $derived(now.winner === 0 ? 1 : 0);
</script>

<section class="panel won" data-testid="won">
    {#if now.winner !== null}
        <h2>
            {sideSays(match, now.winner)}
            {match.sides[now.winner].length > 1 ? "win" : "wins"}
            {scoreSays(now.score)}
        </h2>
    {/if}
    <p>Play again? The side that lost starts, with either ball.</p>
    {#each [loser, loser + 2] as ball (ball)}
        <button type="button" class="run" onclick={() => onagain(ball)}>
            {playerOf(match, ball).name} starts with {ballSays(ball)}
        </button>
    {/each}
    <button type="button" onclick={onend}>Set up another game</button>
    <button type="button" onclick={onpractice}>Back to practice</button>
</section>

<style>
    .won {
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 520px;
        margin: 32px auto;
        padding: 20px;
        text-align: center;
    }

    h2 {
        margin: 0;
        font-size: 2rem;
    }

    p {
        margin: 0;
        font-size: 1.1rem;
    }

    button {
        min-height: 52px;
        border-radius: 999px;
        font-size: 1.1rem;
    }
</style>
