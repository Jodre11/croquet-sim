<!--
    What came of a turn (golf croquet design §3 and §5): what the balls did, any fault, which the other side answers, any
    point, and the way on to the next turn. A shot that does not count is swung again.
-->
<script lang="ts">
    import {
        asks,
        extrasLeft,
        mayGoOn,
        sideOf,
        stateOf,
        type Answer,
        type Side,
        type State,
        type Turn,
    } from "../../match/golf";
    import OverShot from "../OverShot.svelte";
    import Rules from "../Rules.svelte";
    import type { Telling } from "../swung";
    import Score from "./Score.svelte";
    import { playerOf, sideSays, type Match } from "./match";
    import { ballSays, extrasSay, turnCame } from "./say";

    interface Props {
        match: Match;
        /** The game before the turn. */
        before: State;
        /** The turn, the match's last; null where the shot did not count. */
        turn: Turn | null;
        told: Telling;
        onanswer: (answer: Answer) => void;
        onnext: () => void;
        /** The same player goes on to an extra stroke. */
        onextra: () => void;
        /** The shot is to be swung again. */
        onback: () => void;
        /** The shot is to be seen again; null where there is none to see. */
        onclose: (() => void) | null;
    }
    let { match, before, turn, told, onanswer, onnext, onextra, onback, onclose }: Props = $props();

    const said = $derived(told.said.filter((says) => says !== told.leads));
    const asking = $derived(turn !== null && turn.answer === null && asks(turn));
    const after = $derived(stateOf(match.game));
    const other = $derived<Side>(sideOf(before.ball) === 0 ? 1 : 0);
    const came = $derived(turn === null || asking ? [] : turnCame(match, before, turn, after));
</script>

<OverShot title={`${playerOf(match, before.ball).name}’s shot with ${ballSays(before.ball)}`} onescape={onclose}>
    {#if said.length > 0}
        <p data-testid="next-said">{said.join(" ")}</p>
    {/if}
    <Rules rules={told.rules} />
    {#if turn === null}
        <p>The app cannot play that shot any further, so it does not count.</p>
        <button type="button" class="run" onclick={onback}>Swing again</button>
    {:else if asking}
        <p>
            <strong>{sideSays(match, other)}:</strong>
            {told.fault ? "what" : "that was a fault. What"} should happen to the balls?
        </p>
        <div class="row">
            <button type="button" data-testid="left" onclick={() => onanswer("left")}>Leave the balls</button>
            <button type="button" data-testid="back" onclick={() => onanswer("back")}>Put them back</button>
        </div>
    {:else}
        {#if came.length > 0}
            <p data-testid="came">{came.join(" ")}</p>
        {/if}
        <Score {match} score={after.score} game={match.game} />
        <button type="button" class="run" data-testid="next-turn" onclick={onnext}>
            {after.winner === null
                ? `Next: ${playerOf(match, after.ball).name} plays ${ballSays(after.ball)}`
                : "See the result"}
        </button>
        {#if mayGoOn(match.game)}
            <button type="button" data-testid="extra" onclick={onextra}>
                {playerOf(match, before.ball).name} plays {ballSays(before.ball)} again ({extrasSay(
                    extrasLeft(match.game, before.ball),
                )} left)
            </button>
        {/if}
    {/if}
    {#if onclose !== null}
        <button type="button" onclick={onclose}>Back to the shot</button>
    {/if}
</OverShot>

<style>
    p {
        margin: 0;
        font-size: 1.1rem;
    }
</style>
