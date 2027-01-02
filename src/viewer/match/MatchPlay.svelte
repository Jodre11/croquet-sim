<!--
    A match being played (golf croquet design §3): the bar, always there, the turn beneath it, and what came of each.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import {
        answered,
        asks,
        counts,
        mayGoOn,
        stateOf,
        turnDeclared,
        turnMissed,
        turnOf,
        withExtra,
        withSent,
        withTurn,
        withoutExtra,
        withoutLast,
        type Answer,
        type Game,
    } from "../../match/golf";
    import type { After, PlayedShot } from "../after";
    import AfterTurn from "./AfterTurn.svelte";
    import MatchBar from "./MatchBar.svelte";
    import MatchTurn from "./MatchTurn.svelte";
    import Won from "./Won.svelte";
    import { marksOf } from "./marks";
    import { playerOf, withHolding, type Match } from "./match";
    import { named, type Player } from "./players";
    import type { Holding } from "../grips";
    import type { Stage } from "../stages";
    import { NOTHING_SAID } from "../swung";

    interface Props {
        match: Match;
        /** The players kept on this device. */
        players: readonly Player[];
        onkeep: (player: Player) => void;
        onmatch: (match: Match) => void;
        onpractice: () => void;
        /** The match is over with, and another may be set up. */
        onend: () => void;
    }
    let { match, players, onkeep, onmatch, onpractice, onend }: Props = $props();

    /** Whether the other side has still to choose what becomes of the balls after the last turn's fault. */
    const waits = ({ turns }: Game): boolean => {
        const last = turns.at(-1);
        return last !== undefined && last.answer === null && asks(last);
    };
    /**
     * The game as the turn on the screen began: the match has the turn as soon as it is played, lest it be played again by
     * closing the app, and the screen goes on from it once it has been seen. Opened on a fault not answered yet, that is
     * asked first.
     */
    let shown = $state.raw(untrack(() => (waits(match.game) ? withoutLast(match.game) : match.game)));
    const opened = untrack(() => (waits(match.game) ? match.game.turns.length : null));
    const now = $derived(stateOf(shown));
    const played = $derived(match.game.turns.length > shown.turns.length);
    const last = $derived(played ? (match.game.turns.at(-1) ?? null) : null);
    const player = $derived(playerOf(match, now.ball));
    /** The player as kept on this device. */
    const saved = $derived(named(players, player.name));
    function hold(holding: Holding): void {
        if (saved !== undefined) {
            onkeep({ ...saved, holding });
        }
        onmatch(withHolding(match, now.ball, holding));
    }

    let stage = $state<Stage>("aim");
    function openStage(next: Stage): void {
        stage = next;
        window.scrollTo(0, 0);
    }

    const change = (game: Game): void => onmatch({ ...match, game });
    function goTo(game: Game): void {
        shown = game;
        change(game);
        openStage("aim");
    }
    function shot({ framed, laid, aimed, told }: PlayedShot): void {
        if (framed === null) {
            change(withTurn(shown, turnMissed(laid)));
        } else if (counts(framed)) {
            change(withTurn(shown, turnOf(laid, framed, aimed, told.fault)));
        }
    }
    const answer = (chosen: Answer): void => change(answered(match.game, chosen));
</script>

<MatchBar
    {match}
    state={now}
    {played}
    onstage={stage === "swing" && !played ? openStage : null}
    back={match.game.turns.length === 0 ? null : () => goTo(withoutLast(match.game))}
    call={waits(match.game) ? null : match.game}
    onsend={(ball, to) => goTo(withSent(match.game, ball, to))}
    game={shown}
    onextra={!played && mayGoOn(shown) ? () => goTo(withExtra(shown)) : null}
    onpass={() => goTo(now.extra ? withoutExtra(shown) : withTurn(shown, turnDeclared(now.laid)))}
    {onpractice}
    {onend}
/>
{#if now.winner !== null}
    <Won {match} state={now} onagain={(first) => goTo({ ...shown, first, turns: [] })} {onend} {onpractice} />
{:else if played && opened === match.game.turns.length}
    <div class="watched">
        {@render after({ told: NOTHING_SAID, laid: now.laid, met: [], onback: () => undefined, onclose: null })}
    </div>
{:else}
    {#key shown}
        <MatchTurn
            laid={now.laid}
            hoop={now.hoop}
            markers={marksOf(now)}
            lawn={match.lawn}
            {player}
            {stage}
            onstage={openStage}
            onhold={hold}
            known={saved !== undefined}
            onkeep={() => onkeep(player)}
            onshot={shot}
            {after}
        />
    {/key}
{/if}

{#snippet after({ told, onback, onclose }: After)}
    <AfterTurn
        {match}
        before={now}
        turn={last}
        {told}
        onanswer={answer}
        onnext={() => goTo(match.game)}
        onextra={() => goTo(withExtra(match.game))}
        {onback}
        {onclose}
    />
{/snippet}
